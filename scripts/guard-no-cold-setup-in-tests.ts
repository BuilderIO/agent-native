import path from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

import {
  GUARD_EXIT_COULD_NOT_RUN,
  requireAddedLines,
} from "./lib/changed-lines.mjs";
import {
  MIN_OPT_OUT_REASON_LENGTH,
  hasTestFileSuffix,
  readGuardSource,
  scriptKind,
  touchesAdded,
} from "./lib/guard-source.ts";

const GUARD_NAME = "guard:no-cold-setup-in-tests";
const rootDir = path.resolve(import.meta.dirname, "..");

const PRAGMA = /cold-setup-ok:(.*)$/;

const TEST_CALLEES = new Set(["it", "test"]);
const TEST_MODIFIERS = new Set([
  "only",
  "skip",
  "fixme",
  "fails",
  "failing",
  "concurrent",
  "sequential",
  "todo",
  "each",
  "extend",
  "for",
  "runIf",
  "skipIf",
]);
const BROWSER_TYPES = new Set(["chromium", "firefox", "webkit"]);
const BROWSER_LAUNCHES = new Set([
  "launch",
  "launchPersistentContext",
  "launchServer",
]);

export const FIX_HINT =
  "A test's timeout should measure the behavior under test, not a cold start\n" +
  "that a loaded CI runner stretches past it:\n" +
  "  - launch the browser, create the jiti loader or start the Vite server\n" +
  "    once in beforeAll, with an explicit hook budget, and share it; open a\n" +
  "    page per test;\n" +
  "  - load a large module graph in beforeAll too, so it is not charged to\n" +
  "    whichever test runs first.\n" +
  "Expire an execution lease the way a writer does: set updated_at in the\n" +
  "same UPDATE (usually clock_timestamp()). Whether the reaper and fenced\n" +
  "writes treat a lapsed lease as renewable compares lease_expires_at with\n" +
  "updated_at, so leaving updated_at at the claim time makes the outcome\n" +
  "depend on how long the test took since the claim.\n\n" +
  "If the cold start really is the subject, opt out in a comment on it or\n" +
  `directly above it, with a reason of ${MIN_OPT_OUT_REASON_LENGTH}+ characters:\n` +
  "  // cold-setup-ok: <reason>";

export type FindingKind =
  | "browser launched inside a test"
  | "jiti loader created inside a test"
  | "Vite server started inside a test"
  | "heavy Core module imported inside a test without a beforeAll warm-up"
  | "lease expiry that leaves updated_at unset";

export interface ColdSetupFinding {
  file: string;
  line: number;
  kind: FindingKind;
  snippet: string;
  shortReason?: true;
}

function isTestCall(call: ts.CallExpression): boolean {
  if (
    ts.isPropertyAccessExpression(call.expression) &&
    call.expression.name.text === "extend"
  ) {
    return false;
  }
  let callee: ts.Expression = call.expression;
  for (;;) {
    if (ts.isIdentifier(callee)) return TEST_CALLEES.has(callee.text);
    if (ts.isPropertyAccessExpression(callee)) {
      if (!TEST_MODIFIERS.has(callee.name.text)) return false;
      callee = callee.expression;
    } else if (ts.isCallExpression(callee)) callee = callee.expression;
    else return false;
  }
}

function testBody(call: ts.CallExpression): ts.Node | undefined {
  return call.arguments.find(
    (argument) =>
      ts.isArrowFunction(argument) || ts.isFunctionExpression(argument),
  );
}

function viteCreateServerNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== "vite"
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      const imported = (element.propertyName ?? element.name).text;
      if (imported === "createServer") names.add(element.name.text);
    }
  }
  return names;
}

const HEAVY_CORE_MODULES = new Set([
  "packages/core/src/agent/production-agent.js",
  "packages/core/src/server/auth.js",
]);

function heavyCoreModule(file: string, specifier: string): string | null {
  const resolved = path.posix.normalize(
    path.posix.join(path.posix.dirname(file), specifier),
  );
  return HEAVY_CORE_MODULES.has(resolved) ? resolved : null;
}

function heavyCoreImport(file: string, call: ts.CallExpression): string | null {
  const target = call.arguments.at(0);
  return call.expression.kind === ts.SyntaxKind.ImportKeyword &&
    target !== undefined &&
    ts.isStringLiteralLike(target)
    ? heavyCoreModule(file, target.text)
    : null;
}

function warmedHeavyModules(
  file: string,
  sourceFile: ts.SourceFile,
): Set<string> {
  const warmed = new Set<string>();
  const collect = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const heavy = heavyCoreImport(file, node);
      if (heavy) warmed.add(heavy);
    }
    ts.forEachChild(node, collect);
  };
  for (const statement of sourceFile.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteralLike(statement.moduleSpecifier)
    ) {
      const heavy = heavyCoreModule(file, statement.moduleSpecifier.text);
      if (heavy) warmed.add(heavy);
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "beforeAll"
    ) {
      node.arguments.forEach(collect);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return warmed;
}

function coldSetupKind(
  call: ts.CallExpression,
  viteServers: Set<string>,
): FindingKind | undefined {
  const callee = call.expression;
  if (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    BROWSER_TYPES.has(callee.expression.text) &&
    BROWSER_LAUNCHES.has(callee.name.text)
  ) {
    return "browser launched inside a test";
  }
  if (ts.isIdentifier(callee) && callee.text === "createJiti") {
    return "jiti loader created inside a test";
  }
  if (ts.isIdentifier(callee) && viteServers.has(callee.text)) {
    return "Vite server started inside a test";
  }
  return undefined;
}

const LEASE_EXPIRY =
  /\blease_expires_at\s*=\s*(?:clock_timestamp\(\)|now\(\)|current_timestamp)(?!\s*\+)/i;

function leaseExpiryWithoutUpdatedAt(text: string): boolean {
  const setLists = /\bSET\s+([\s\S]*?)(?:\bWHERE\b|\bRETURNING\b|$)/gi;
  for (const match of text.matchAll(setLists)) {
    const assignments = match[1];
    if (
      LEASE_EXPIRY.test(assignments) &&
      !/\bupdated_at\s*=/i.test(assignments)
    ) {
      return true;
    }
  }
  return false;
}

function literalText(node: ts.Node, sourceFile: ts.SourceFile): string | null {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isTemplateExpression(node)) return node.getText(sourceFile);
  return null;
}

function optOut(lines: string[], line: number): "none" | "short" | "ok" {
  for (let index = line - 1; index >= 0; index--) {
    const text = lines[index];
    const pragma = PRAGMA.exec(text);
    if (pragma) {
      return pragma[1].trim().length >= MIN_OPT_OUT_REASON_LENGTH
        ? "ok"
        : "short";
    }
    if (index < line - 1 && !/^\s*(?:\/\/|\/?\*)/.test(text)) break;
  }
  return "none";
}

export function findColdSetupInTests(
  file: string,
  source: string,
  addedLines: Set<number> | null,
): ColdSetupFinding[] {
  if (
    !/\b(?:launch|launchPersistentContext|launchServer|createJiti|createServer)\b|lease_expires_at|production-agent\.js|auth\.js/.test(
      source,
    )
  ) {
    return [];
  }
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file),
  );
  const lines = source.split("\n");
  const viteServers = viteCreateServerNames(sourceFile);
  const findings: ColdSetupFinding[] = [];

  const report = (node: ts.Node, kind: FindingKind): void => {
    const start = node.getStart(sourceFile);
    const line = sourceFile.getLineAndCharacterOfPosition(start).line + 1;
    if (
      addedLines &&
      !touchesAdded(sourceFile, { pos: start, end: node.getEnd() }, addedLines)
    ) {
      return;
    }
    const pragma = optOut(lines, line);
    if (pragma === "ok") return;
    findings.push({
      file,
      line,
      kind,
      snippet: (lines[line - 1] ?? "").trim().slice(0, 120),
      ...(pragma === "short" ? { shortReason: true as const } : {}),
    });
  };

  const warmed = warmedHeavyModules(file, sourceFile);

  const visit = (node: ts.Node, inTest: boolean): void => {
    if (ts.isCallExpression(node)) {
      if (inTest) {
        const kind = coldSetupKind(node, viteServers);
        if (kind) report(node, kind);
        const heavy = heavyCoreImport(file, node);
        if (heavy && !warmed.has(heavy)) {
          report(
            node,
            "heavy Core module imported inside a test without a beforeAll warm-up",
          );
        }
      }
      if (isTestCall(node)) {
        const body = testBody(node);
        for (const child of node.arguments) visit(child, child === body);
        visit(node.expression, inTest);
        return;
      }
    }
    const text = literalText(node, sourceFile);
    if (text !== null && leaseExpiryWithoutUpdatedAt(text)) {
      report(node, "lease expiry that leaves updated_at unset");
      return;
    }
    ts.forEachChild(node, (child) => visit(child, inTest));
  };
  visit(sourceFile, false);

  return findings.sort((a, b) => a.line - b.line);
}

function formatFinding(finding: ColdSetupFinding): string {
  const note = finding.shortReason
    ? `  (cold-setup-ok reason is shorter than ${MIN_OPT_OUT_REASON_LENGTH} characters)`
    : "";
  return `  ${finding.file}:${finding.line} - ${finding.kind}: ${finding.snippet}${note}`;
}

function main(): void {
  if (process.argv.length > 2) {
    console.error(
      `${GUARD_NAME}: unknown option(s): ${process.argv.slice(2).join(", ")}\n` +
        "Usage: tsx scripts/guard-no-cold-setup-in-tests.ts",
    );
    process.exit(GUARD_EXIT_COULD_NOT_RUN);
  }
  const added = requireAddedLines(rootDir, GUARD_NAME);

  let inspected = 0;
  const findings: ColdSetupFinding[] = [];
  for (const [absPath, lineNumbers] of added) {
    const rel = path.relative(rootDir, absPath).replace(/\\/g, "/");
    if (!hasTestFileSuffix(rel)) continue;
    inspected += 1;
    findings.push(
      ...findColdSetupInTests(
        rel,
        readGuardSource(GUARD_NAME, absPath, rel),
        lineNumbers,
      ),
    );
  }

  if (findings.length === 0) {
    console.log(
      `${GUARD_NAME}: OK (${inspected} changed test file(s) inspected)`,
    );
    return;
  }

  console.error(
    `${GUARD_NAME}: ${findings.length} cold start(s) or time-dependent lease expiry(ies) added in tests.\n`,
  );
  for (const finding of findings) console.error(formatFinding(finding));
  console.error(`\n${FIX_HINT}\n`);
  process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
