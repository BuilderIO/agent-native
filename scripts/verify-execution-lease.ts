#!/usr/bin/env tsx
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import ts from "typescript";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const MODEL_DIR = path.join(REPO_ROOT, "verification", "execution-lease");
const MANIFEST_PATH = path.join(MODEL_DIR, "manifest.json");
const TOOLS_DIR = path.join(REPO_ROOT, ".tmp", "tla");

/** A named function, or the text from one exact anchor through the next. */
type CoveredCode = { file: string; sha256: string } & (
  | { name: string }
  | { from: string; to: string }
);

interface Manifest {
  spec: string;
  tlaTools: { version: string; url: string; sha256: string };
  /** Configs of the current code; each must pass. */
  checks: { config: string }[];
  /** Deliberately broken variants; each must still violate `invariant`. */
  mutations: { config: string; invariant: string; breaks: string }[];
  /** Known bugs in the current code; each must keep violating `invariant`. */
  findings: { config: string; invariant: string; finding: string }[];
  coverage: { syncCommit: string; code: CoveredCode[] };
}

class CouldNotRun extends Error {}

function readManifest(): Manifest {
  if (!existsSync(MANIFEST_PATH)) {
    throw new CouldNotRun(`missing ${path.relative(REPO_ROOT, MANIFEST_PATH)}`);
  }
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as Manifest;
}

function findJava(): string {
  // Homebrew's openjdk is keg-only, so it is usually not on PATH.
  const candidates = [
    "java",
    ...["/opt/homebrew/opt", "/usr/local/opt"].flatMap((root) =>
      existsSync(root)
        ? readdirSync(root)
            .filter((name) => name.startsWith("openjdk"))
            .map((name) => path.join(root, name, "bin", "java"))
        : [],
    ),
  ];
  for (const candidate of candidates) {
    // macOS ships a /usr/bin/java stub that exits non-zero without a JDK.
    const probe = spawnSync(candidate, ["-version"], { encoding: "utf8" });
    if (probe.status === 0) return candidate;
  }
  throw new CouldNotRun(
    "no Java runtime found (TLC needs Java 11+). Install one, e.g. `brew install openjdk@21`, or put java on PATH.",
  );
}

const TLA_DOWNLOAD_MAX_ATTEMPTS = 4;
const TLA_DOWNLOAD_TIMEOUT_MS = 45_000;
const TLA_RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

async function downloadTlaToolsBytes(url: string): Promise<Buffer> {
  let lastError = "unknown download error";
  for (let attempt = 1; attempt <= TLA_DOWNLOAD_MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(TLA_DOWNLOAD_TIMEOUT_MS),
      });
      if (response.ok) {
        return Buffer.from(await response.arrayBuffer());
      }
      lastError = `HTTP ${response.status}`;
      if (
        !TLA_RETRYABLE_STATUSES.has(response.status) ||
        attempt === TLA_DOWNLOAD_MAX_ATTEMPTS
      ) {
        throw new CouldNotRun(`downloading ${url} failed: ${lastError}`);
      }
    } catch (error) {
      if (error instanceof CouldNotRun) throw error;
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt === TLA_DOWNLOAD_MAX_ATTEMPTS) {
        throw new CouldNotRun(
          `downloading ${url} failed after ${TLA_DOWNLOAD_MAX_ATTEMPTS} attempts: ${lastError}`,
        );
      }
    }
    const backoffMs = 2_000 * 2 ** (attempt - 1);
    console.warn(
      `verify-execution-lease: attempt ${attempt}/${TLA_DOWNLOAD_MAX_ATTEMPTS} failed (${lastError}); retrying in ${backoffMs}ms`,
    );
    await new Promise((resolve) => setTimeout(resolve, backoffMs));
  }
  throw new CouldNotRun(`downloading ${url} failed: ${lastError}`);
}

async function ensureTlaTools(tools: Manifest["tlaTools"]): Promise<string> {
  const jar = path.join(TOOLS_DIR, `tla2tools-${tools.version}.jar`);
  if (!existsSync(jar)) {
    mkdirSync(TOOLS_DIR, { recursive: true });
    const bytes = await downloadTlaToolsBytes(tools.url);
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== tools.sha256) {
      throw new CouldNotRun(
        `downloaded ${tools.url} has sha256 ${digest}, expected ${tools.sha256}`,
      );
    }
    const tmpJar = `${jar}.tmp-${process.pid}-${Date.now()}`;
    try {
      writeFileSync(tmpJar, bytes);
      renameSync(tmpJar, jar);
    } catch (error) {
      rmSync(tmpJar, { force: true });
      throw error;
    }
    return jar;
  }
  const digest = createHash("sha256").update(readFileSync(jar)).digest("hex");
  if (digest !== tools.sha256) {
    throw new CouldNotRun(
      `${path.relative(REPO_ROOT, jar)} has sha256 ${digest}, expected ${tools.sha256}; delete it and rerun`,
    );
  }
  return jar;
}

type CheckOutcome =
  | { kind: "pass"; summary: string }
  | { kind: "violation"; invariant: string; summary: string; trace: string };

type CheckerCommand = { command: string; args: string[] };

async function tlcCommand(
  tools: Manifest["tlaTools"],
): Promise<CheckerCommand> {
  const java = findJava();
  const jar = await ensureTlaTools(tools);
  return {
    command: java,
    args: [
      "-Xmx2g",
      "-XX:+UseParallelGC",
      "-cp",
      jar,
      "tlc2.TLC",
      "-workers",
      "2",
      "-cleanup",
      "-metadir",
      path.join(REPO_ROOT, ".tmp", "tlc-states"),
    ],
  };
}

function everystateCommand(): CheckerCommand {
  return {
    command: process.execPath,
    args: [
      fileURLToPath(
        new URL("../bin/everystate.mjs", import.meta.resolve("everystate")),
      ),
      "-workers",
      "auto",
    ],
  };
}

function parseWasmOutcome(
  output: string,
  status: number | null,
  seconds: string,
): CheckOutcome | undefined {
  const result: unknown = JSON.parse(output);
  if (
    typeof result !== "object" ||
    result === null ||
    !("status" in result) ||
    !("distinct" in result) ||
    typeof result.distinct !== "number"
  ) {
    return undefined;
  }
  const summary = `${result.distinct} distinct states, ${seconds}s`;
  if (status === 0 && result.status === "ok") {
    return { kind: "pass", summary };
  }
  if (
    status === 12 &&
    (result.status === "invariant" || result.status === "invariant-init") &&
    "name" in result &&
    typeof result.name === "string"
  ) {
    return {
      kind: "violation",
      invariant: result.name,
      summary: `${result.name} violated (${summary})`,
      trace: output,
    };
  }
  return undefined;
}

function runCheck(
  engine: "everystate" | "tlc",
  { command, args }: CheckerCommand,
  spec: string,
  config: string,
): CheckOutcome {
  const started = Date.now();
  const result = spawnSync(
    command,
    [
      ...args,
      "-config",
      path.join(MODEL_DIR, config),
      path.join(MODEL_DIR, spec),
    ],
    { cwd: MODEL_DIR, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.error) {
    throw new CouldNotRun(
      `${engine} failed to run ${config}: ${result.error.message}`,
    );
  }
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (
    engine === "everystate" &&
    (result.status === 0 || result.status === 12) &&
    result.stderr.includes("using the WebAssembly build")
  ) {
    const outcome = parseWasmOutcome(result.stdout, result.status, seconds);
    if (outcome) return outcome;
  }
  const states =
    [...output.matchAll(/([\d,]+) distinct states found/g)].at(-1)?.[1] ?? "?";
  const summary = `${states} distinct states, ${seconds}s`;
  if (
    result.status === 0 &&
    output.includes("Model checking completed. No error has been found.")
  ) {
    return { kind: "pass", summary };
  }
  const invariant = output.match(/^Error: Invariant (\w+) is violated\b/m)?.[1];
  if (result.status === 12 && invariant) {
    const traceStart = output.indexOf("Error: The behavior up to this point");
    return {
      kind: "violation",
      invariant,
      summary: `${invariant} violated (${summary})`,
      trace: traceStart >= 0 ? output.slice(traceStart) : output,
    };
  }
  throw new CouldNotRun(
    `${engine} did not finish ${config} (${result.signal ?? `exit ${result.status}`}):\n${output.slice(-4000)}`,
  );
}

function functionNodes(source: ts.SourceFile, name: string): ts.Node[] {
  const matches: ts.Node[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) &&
      node.name?.getText(source) === name
    ) {
      matches.push(node);
    } else if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(source) === name &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer))
    ) {
      matches.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return matches;
}

function describeCovered(entry: CoveredCode): string {
  return "name" in entry ? entry.name : `region from "${entry.from}"`;
}

function coveredText(entry: CoveredCode): string {
  const absolute = path.join(REPO_ROOT, entry.file);
  if (!existsSync(absolute)) {
    throw new CouldNotRun(`covered file ${entry.file} no longer exists`);
  }
  const text = readFileSync(absolute, "utf8");
  if (!("name" in entry)) {
    const start = text.indexOf(entry.from);
    const end = start < 0 ? -1 : text.indexOf(entry.to, start);
    if (start < 0 || end < 0 || text.indexOf(entry.from, start + 1) >= 0) {
      throw new CouldNotRun(
        `covered ${describeCovered(entry)} in ${entry.file} is missing or not unique; update its anchors`,
      );
    }
    return text.slice(start, end + entry.to.length);
  }
  const source = ts.createSourceFile(
    entry.file,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  const matches = functionNodes(source, entry.name);
  if (matches.length !== 1) {
    throw new CouldNotRun(
      `covered function ${entry.name} in ${entry.file} matched ${matches.length} declarations; the coverage record must name exactly one`,
    );
  }
  return matches[0]!.getText(source);
}

function hashCovered(entry: CoveredCode): string {
  return createHash("sha256").update(coveredText(entry)).digest("hex");
}

function updateCoverage(manifest: Manifest): void {
  const head = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  }).trim();
  manifest.coverage.syncCommit = head;
  manifest.coverage.code = manifest.coverage.code.map((entry) => ({
    ...entry,
    sha256: hashCovered(entry),
  }));
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `Recorded ${manifest.coverage.code.length} covered code entries at ${head.slice(0, 12)}.`,
  );
}

function expectViolation(
  outcome: CheckOutcome,
  expected: { config: string; invariant: string },
): string | null {
  if (
    outcome.kind === "violation" &&
    outcome.invariant === expected.invariant
  ) {
    return null;
  }
  const got =
    outcome.kind === "violation" ? `${outcome.invariant} instead` : "a pass";
  return `${expected.config} should violate ${expected.invariant} but gave ${got}`;
}

async function main(): Promise<number> {
  const { values: args } = parseArgs({
    options: {
      engine: { type: "string", default: "everystate" },
      quick: { type: "boolean" },
      "update-coverage": { type: "boolean" },
    },
  });
  const engine = args.engine;
  if (engine !== "everystate" && engine !== "tlc") {
    throw new CouldNotRun(
      `unknown engine "${engine}"; expected everystate or tlc`,
    );
  }
  const manifest = readManifest();
  if (args["update-coverage"]) {
    updateCoverage(manifest);
    return 0;
  }

  const problems: string[] = [];
  const drifted = manifest.coverage.code.filter(
    (entry) => hashCovered(entry) !== entry.sha256,
  );
  for (const entry of drifted) {
    problems.push(
      `covered code changed since ${manifest.coverage.syncCommit.slice(0, 12)}: ${entry.file} ${describeCovered(entry)}`,
    );
  }

  const checker =
    engine === "tlc"
      ? await tlcCommand(manifest.tlaTools)
      : everystateCommand();
  const run = (config: string) =>
    runCheck(engine, checker, manifest.spec, config);
  for (const check of manifest.checks) {
    const outcome = run(check.config);
    console.log(`${check.config}: ${outcome.kind} (${outcome.summary})`);
    if (outcome.kind === "violation") {
      problems.push(`${check.config}: ${outcome.summary}`);
      console.log(outcome.trace);
    }
  }
  if (!args.quick) {
    for (const mutation of manifest.mutations) {
      const outcome = run(mutation.config);
      console.log(`${mutation.config}: ${outcome.kind} (${outcome.summary})`);
      const problem = expectViolation(outcome, mutation);
      if (problem) {
        problems.push(
          `${problem}, so the check may no longer catch: ${mutation.breaks}`,
        );
      }
    }
    for (const finding of manifest.findings) {
      const outcome = run(finding.config);
      console.log(`${finding.config}: ${outcome.kind} (${outcome.summary})`);
      const problem = expectViolation(outcome, finding);
      if (problem) {
        problems.push(
          `${problem} (${finding.finding}); if the code was fixed, move it to checks and update NOTES.md`,
        );
      }
    }
  }

  if (problems.length === 0) {
    console.log("verify-execution-lease: passed.");
    return 0;
  }
  console.error(`verify-execution-lease: ${problems.length} problem(s).`);
  for (const problem of problems) console.error(`  ${problem}`);
  if (drifted.length > 0) {
    console.error(
      "\nRe-read the drifted code against verification/execution-lease, update the model if the protocol changed, then run with --update-coverage.",
    );
  }
  return 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    const detail =
      error instanceof CouldNotRun
        ? error.message
        : error instanceof Error
          ? (error.stack ?? error.message)
          : String(error);
    console.error(`verify-execution-lease: could not run: ${detail}`);
    process.exit(2);
  },
);
