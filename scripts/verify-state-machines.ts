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

import ts from "typescript";

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const VERIFICATION_DIR = path.join(REPO_ROOT, "verification");
const TOOLS_DIR = path.join(REPO_ROOT, ".tmp", "tla");
const TOOLS_PIN_PATH = path.join(
  VERIFICATION_DIR,
  "execution-lease",
  "manifest.json",
);

export const MODEL_NAMES = [
  "collab-merge",
  "provider-write-queue",
  "merge-gate",
] as const;

export type CoveredCode = { file: string; sha256: string } & (
  | { name: string }
  | { from: string; to: string }
);

export interface ModelManifest {
  spec: string;
  checks: { config: string; tier: "quick" | "full" }[];
  mutations: { config: string; invariant: string; breaks: string }[];
  findings: { config: string; invariant: string; finding: string }[];
  coverage: { syncCommit: string; code: CoveredCode[] };
}

export type TlcOutcome =
  | { kind: "pass"; summary: string }
  | { kind: "violation"; invariant: string; summary: string; trace: string };

export class CouldNotRun extends Error {}

export function modelDir(model: string): string {
  return path.join(VERIFICATION_DIR, model);
}

export function readModelManifest(model: string): ModelManifest {
  const file = path.join(modelDir(model), "manifest.json");
  if (!existsSync(file)) {
    throw new CouldNotRun(`missing ${path.relative(REPO_ROOT, file)}`);
  }
  return JSON.parse(readFileSync(file, "utf8")) as ModelManifest;
}

function readToolsPin(): { version: string; url: string; sha256: string } {
  if (!existsSync(TOOLS_PIN_PATH)) {
    throw new CouldNotRun(
      `missing ${path.relative(REPO_ROOT, TOOLS_PIN_PATH)}`,
    );
  }
  const parsed = JSON.parse(readFileSync(TOOLS_PIN_PATH, "utf8")) as {
    tlaTools?: { version: string; url: string; sha256: string };
  };
  if (!parsed.tlaTools) {
    throw new CouldNotRun("execution-lease manifest has no tlaTools pin");
  }
  return parsed.tlaTools;
}

function findJava(): string {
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
    const probe = spawnSync(candidate, ["-version"], { encoding: "utf8" });
    if (probe.status === 0) return candidate;
  }
  throw new CouldNotRun(
    "no Java runtime found (TLC needs Java 11+). Install one, e.g. `brew install openjdk@21`, or put java on PATH.",
  );
}

function sha256Of(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

async function downloadBytes(url: string): Promise<Buffer> {
  let lastError = "unknown download error";
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(45_000),
      });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      lastError = `HTTP ${response.status}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (attempt < 4) {
      await new Promise((resolve) => setTimeout(resolve, 2_000 * 2 ** attempt));
    }
  }
  throw new CouldNotRun(`downloading ${url} failed: ${lastError}`);
}

async function ensureTlaTools(): Promise<string> {
  const tools = readToolsPin();
  const jar = path.join(TOOLS_DIR, `tla2tools-${tools.version}.jar`);
  if (!existsSync(jar)) {
    mkdirSync(TOOLS_DIR, { recursive: true });
    const bytes = await downloadBytes(tools.url);
    const digest = sha256Of(bytes);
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
  const digest = sha256Of(readFileSync(jar));
  if (digest !== tools.sha256) {
    throw new CouldNotRun(
      `${path.relative(REPO_ROOT, jar)} has sha256 ${digest}, expected ${tools.sha256}; delete it and rerun`,
    );
  }
  return jar;
}

export function parseTlcOutput(output: string, seconds: string): TlcOutcome {
  const counts = [
    ...output.matchAll(/([\d,]+) states generated, ([\d,]+) distinct states/g),
  ].at(-1);
  const depth = output.match(
    /depth of the complete state graph search is (\d+)/,
  )?.[1];
  const summary = `${counts?.[2] ?? "?"} distinct states of ${counts?.[1] ?? "?"} generated, depth ${depth ?? "?"}, ${seconds}s`;
  if (output.includes("Model checking completed. No error has been found.")) {
    return { kind: "pass", summary };
  }
  const violated = output.match(
    /Error: (?:Invariant|Action property|Temporal property) (\w+) is violated/,
  );
  const temporal = output.includes("Error: Temporal properties were violated");
  if (violated || temporal) {
    const name = violated?.[1] ?? "temporal";
    const traceStart = output.search(
      /Error: (?:The behavior up to this point|The following behavior constitutes)/,
    );
    return {
      kind: "violation",
      invariant: name,
      summary: `${name} violated (${summary})`,
      trace: traceStart >= 0 ? output.slice(traceStart) : output,
    };
  }
  throw new CouldNotRun(`TLC did not finish:\n${output.slice(-4000)}`);
}

function runTlc(
  java: string,
  jar: string,
  model: string,
  spec: string,
  config: string,
): TlcOutcome {
  const dir = modelDir(model);
  const started = Date.now();
  const result = spawnSync(
    java,
    [
      "-Xmx2g",
      "-XX:+UseParallelGC",
      "-cp",
      jar,
      "tlc2.TLC",
      "-workers",
      "auto",
      "-cleanup",
      "-metadir",
      path.join(REPO_ROOT, ".tmp", "tlc-states", model),
      "-config",
      path.join(dir, config),
      path.join(dir, spec),
    ],
    { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  try {
    return parseTlcOutput(output, seconds);
  } catch (error) {
    throw new CouldNotRun(
      `${model}/${config}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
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

export function describeCovered(entry: CoveredCode): string {
  return "name" in entry ? entry.name : `region from "${entry.from}"`;
}

export function coveredText(entry: CoveredCode): string {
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
  const [match, ...rest] = functionNodes(source, entry.name);
  if (!match || rest.length > 0) {
    throw new CouldNotRun(
      `covered function ${entry.name} in ${entry.file} matched ${rest.length + (match ? 1 : 0)} declarations; the coverage record must name exactly one`,
    );
  }
  return match.getText(source);
}

export function hashCovered(entry: CoveredCode): string {
  return sha256Of(Buffer.from(coveredText(entry)));
}

export function driftedCoverage(manifest: ModelManifest): CoveredCode[] {
  return manifest.coverage.code.filter(
    (entry) => hashCovered(entry) !== entry.sha256,
  );
}

function updateCoverage(model: string, manifest: ModelManifest): void {
  const head = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  }).trim();
  manifest.coverage.syncCommit = head;
  manifest.coverage.code = manifest.coverage.code.map((entry) => ({
    ...entry,
    sha256: hashCovered(entry),
  }));
  writeFileSync(
    path.join(modelDir(model), "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  console.log(
    `${model}: recorded ${manifest.coverage.code.length} covered code entries at ${head.slice(0, 12)}.`,
  );
}

export function expectViolation(
  outcome: TlcOutcome,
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

function parseArgs(argv: string[]) {
  const flags = new Set<string>();
  const only: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? "";
    if (arg === "--only") {
      const value = argv[index + 1];
      if (!value) throw new CouldNotRun("--only needs a model name");
      only.push(value);
      index += 1;
    } else flags.add(arg);
  }
  const unknown = only.filter(
    (name) => !(MODEL_NAMES as readonly string[]).includes(name),
  );
  if (unknown.length > 0) {
    throw new CouldNotRun(
      `unknown model ${unknown.join(", ")}; models: ${MODEL_NAMES.join(", ")}`,
    );
  }
  return { flags, models: only.length > 0 ? only : [...MODEL_NAMES] };
}

async function main(): Promise<number> {
  const { flags, models } = parseArgs(process.argv.slice(2));
  if (flags.has("--update-coverage")) {
    for (const model of models) updateCoverage(model, readModelManifest(model));
    return 0;
  }

  const problems: string[] = [];
  const manifests = new Map(
    models.map((model) => [model, readModelManifest(model)] as const),
  );
  for (const [model, manifest] of manifests) {
    for (const entry of driftedCoverage(manifest)) {
      problems.push(
        `${model}: covered code changed since ${manifest.coverage.syncCommit.slice(0, 12)}: ${entry.file} ${describeCovered(entry)}`,
      );
    }
  }

  const java = findJava();
  const jar = await ensureTlaTools();
  for (const [model, manifest] of manifests) {
    const checks = manifest.checks.filter(
      (check) => check.tier === "quick" || flags.has("--full"),
    );
    for (const check of checks) {
      const outcome = runTlc(java, jar, model, manifest.spec, check.config);
      console.log(
        `${model}/${check.config}: ${outcome.kind} (${outcome.summary})`,
      );
      if (outcome.kind === "violation") {
        problems.push(`${model}/${check.config}: ${outcome.summary}`);
        console.log(outcome.trace);
      }
    }
    if (flags.has("--quick")) continue;
    for (const mutation of manifest.mutations) {
      const outcome = runTlc(java, jar, model, manifest.spec, mutation.config);
      console.log(
        `${model}/${mutation.config}: ${outcome.kind} (${outcome.summary})`,
      );
      const problem = expectViolation(outcome, mutation);
      if (problem) {
        problems.push(
          `${model}: ${problem}, so the check may no longer catch: ${mutation.breaks}`,
        );
      }
    }
    for (const finding of manifest.findings) {
      const outcome = runTlc(java, jar, model, manifest.spec, finding.config);
      console.log(
        `${model}/${finding.config}: ${outcome.kind} (${outcome.summary})`,
      );
      const problem = expectViolation(outcome, finding);
      if (problem) {
        problems.push(
          `${model}: ${problem} (${finding.finding}); if the code was fixed, move it to checks and update NOTES.md`,
        );
      }
    }
  }

  if (problems.length === 0) {
    console.log("verify-state-machines: passed.");
    return 0;
  }
  console.error(`verify-state-machines: ${problems.length} problem(s).`);
  for (const problem of problems) console.error(`  ${problem}`);
  return 1;
}

if (import.meta.url === new URL(`file://${process.argv[1] ?? ""}`).href) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      const detail =
        error instanceof CouldNotRun
          ? error.message
          : error instanceof Error
            ? (error.stack ?? error.message)
            : String(error);
      console.error(`verify-state-machines: could not run: ${detail}`);
      process.exit(2);
    },
  );
}
