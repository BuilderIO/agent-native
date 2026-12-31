/**
 * guard-action-access.ts
 *
 * Diff-scoped CI guard requiring an explicit `access` policy on every new
 * `defineAction({...})` call added by this branch.
 *
 * Same diff-base contract as `guard:action-output-schema`: if the base ref
 * cannot be resolved, exits GUARD_EXIT_COULD_NOT_RUN.
 *
 * Documented opt-out on the `defineAction(` line or the line above it:
 *   // guard:allow-no-action-access — <why>
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

import {
  GUARD_EXIT_COULD_NOT_RUN,
  requireAddedLines,
} from "./lib/changed-lines.mjs";

const GUARD_NAME = "guard:action-access";
const rootDir = path.resolve(import.meta.dirname, "..");

const PRAGMA = /(?:\/\/|\/\*)\s*guard:allow-no-action-access\b/;
const IN_SCOPE = /^(?:templates|community-templates|apps|packages)\//;
const SKIPPED =
  /(\.spec\.|\.test\.|\.test-d\.|\/__tests__\/|\/e2e\/|\/dist\/|\/node_modules\/|\.d\.ts$)/;
const SOURCE_FILE = /\.[cm]?tsx?$/;

const VALID_SCOPES = new Set([
  "public",
  "authenticated",
  "app",
  "org",
  "resource",
  "scoped-in-handler",
]);

export interface ActionAccessFinding {
  file: string;
  line: number;
  problem:
    | "missing-action-access"
    | "invalid-access-scope"
    | "missing-resource-config";
}

function defineActionNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set(["defineAction"]);
  for (const statement of sourceFile.statements) {
    const bindings =
      ts.isImportDeclaration(statement) &&
      statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if ((element.propertyName ?? element.name).text === "defineAction") {
        names.add(element.name.text);
      }
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    const visit = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node) && node.initializer) {
        if (
          ts.isIdentifier(node.name) &&
          ((ts.isIdentifier(node.initializer) &&
            names.has(node.initializer.text)) ||
            (ts.isPropertyAccessExpression(node.initializer) &&
              node.initializer.name.text === "defineAction")) &&
          !names.has(node.name.text)
        ) {
          names.add(node.name.text);
          changed = true;
        } else if (ts.isObjectBindingPattern(node.name)) {
          for (const element of node.name.elements) {
            if (!ts.isIdentifier(element.name)) continue;
            const prop = element.propertyName ?? element.name;
            const propName =
              ts.isIdentifier(prop) || ts.isStringLiteral(prop)
                ? prop.text
                : null;
            if (propName === "defineAction" && !names.has(element.name.text)) {
              names.add(element.name.text);
              changed = true;
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  return names;
}

function declarationsNamed(sourceFile: ts.SourceFile, name: string): ts.Node[] {
  const found: ts.Node[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isImportSpecifier(node) ||
        ts.isImportClause(node) ||
        ts.isNamespaceImport(node) ||
        ts.isParameter(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      node.name.text === name
    ) {
      found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function isUndefinedValue(value: ts.Expression): boolean {
  return (
    (ts.isIdentifier(value) && value.text === "undefined") ||
    ts.isVoidExpression(value)
  );
}

function hasValue(
  value: ts.Expression,
  sourceFile: ts.SourceFile,
  depth = 0,
): boolean {
  if (isUndefinedValue(value)) return false;
  if (
    ts.isParenthesizedExpression(value) ||
    ts.isAsExpression(value) ||
    ts.isSatisfiesExpression(value) ||
    ts.isNonNullExpression(value)
  ) {
    return hasValue(value.expression, sourceFile, depth);
  }
  if (depth >= 5) return false;
  if (
    ts.isObjectLiteralExpression(value) ||
    ts.isArrayLiteralExpression(value) ||
    ts.isFunctionExpression(value) ||
    ts.isArrowFunction(value) ||
    ts.isStringLiteralLike(value) ||
    ts.isNumericLiteral(value) ||
    value.kind === ts.SyntaxKind.TrueKeyword ||
    value.kind === ts.SyntaxKind.FalseKeyword
  ) {
    return true;
  }
  if (!ts.isIdentifier(value)) return false;
  const declarations = declarationsNamed(sourceFile, value.text);
  return (
    declarations.length > 0 &&
    declarations.every((declaration) =>
      ts.isVariableDeclaration(declaration)
        ? declaration.initializer !== undefined &&
          hasValue(declaration.initializer, sourceFile, depth + 1)
        : !ts.isParameter(declaration),
    )
  );
}

function staticString(
  value: ts.Expression,
  sourceFile: ts.SourceFile,
  depth = 0,
): string | null {
  if (
    ts.isParenthesizedExpression(value) ||
    ts.isAsExpression(value) ||
    ts.isSatisfiesExpression(value)
  ) {
    return staticString(value.expression, sourceFile, depth);
  }
  if (ts.isStringLiteralLike(value)) return value.text;
  if (!ts.isIdentifier(value) || depth >= 5) return null;
  const declarations = declarationsNamed(sourceFile, value.text);
  const declaration = declarations.at(0);
  return declaration &&
    declarations.length === 1 &&
    ts.isVariableDeclaration(declaration) &&
    declaration.initializer &&
    ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const
    ? staticString(declaration.initializer, sourceFile, depth + 1)
    : null;
}

function propertyName(property: ts.ObjectLiteralElementLike): string | null {
  if (
    (ts.isPropertyAssignment(property) ||
      ts.isShorthandPropertyAssignment(property) ||
      ts.isMethodDeclaration(property)) &&
    (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
  ) {
    return property.name.text;
  }
  return null;
}

function optionValue(
  property: ts.ObjectLiteralElementLike,
): ts.Expression | null {
  if (ts.isPropertyAssignment(property)) return property.initializer;
  if (ts.isShorthandPropertyAssignment(property)) return property.name;
  return null;
}

function unwrapObjectLiteral(
  expr: ts.Expression,
): ts.ObjectLiteralExpression | null {
  if (
    ts.isParenthesizedExpression(expr) ||
    ts.isAsExpression(expr) ||
    ts.isSatisfiesExpression(expr)
  ) {
    return unwrapObjectLiteral(expr.expression);
  }
  return ts.isObjectLiteralExpression(expr) ? expr : null;
}

function resolveObjectLiteral(
  expr: ts.Expression,
  sourceFile: ts.SourceFile,
  depth = 0,
): ts.ObjectLiteralExpression | null {
  const direct = unwrapObjectLiteral(expr);
  if (direct) return direct;
  if (depth >= 5) return null;
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  if (!ts.isIdentifier(current)) return null;
  const declarations = declarationsNamed(sourceFile, current.text);
  const declaration = declarations.at(0);
  if (
    !declaration ||
    declarations.length !== 1 ||
    !ts.isVariableDeclaration(declaration) ||
    !declaration.initializer ||
    !(ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const)
  ) {
    return null;
  }
  return resolveObjectLiteral(declaration.initializer, sourceFile, depth + 1);
}

export function isCheckedSourcePath(relPath: string): boolean {
  return (
    IN_SCOPE.test(relPath) &&
    SOURCE_FILE.test(relPath) &&
    !SKIPPED.test(relPath)
  );
}

function lookupPropertySafe(
  obj: ts.ObjectLiteralExpression,
  targetName: string,
): { prop: ts.ObjectLiteralElementLike | null; overriddenBy: ts.Node | null } {
  let prop: ts.ObjectLiteralElementLike | null = null;
  let overriddenBy: ts.Node | null = null;
  for (const element of obj.properties) {
    if (propertyName(element) === targetName) {
      prop = element;
      overriddenBy = null;
    } else if (
      prop &&
      (ts.isSpreadAssignment(element) ||
        ("name" in element &&
          element.name &&
          ts.isComputedPropertyName(element.name)))
    ) {
      overriddenBy = element;
    }
  }
  return { prop, overriddenBy };
}

export function findActionAccessProblems(
  file: string,
  source: string,
  addedLines: ReadonlySet<number>,
): ActionAccessFinding[] {
  const kind = /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const lines = source.split(/\r?\n/);
  const lineOf = (node: ts.Node) =>
    sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line +
    1;
  const findings: ActionAccessFinding[] = [];
  const names = defineActionNames(sourceFile);
  const isDefineActionCallee = (callee: ts.Expression) =>
    ts.isIdentifier(callee)
      ? names.has(callee.text)
      : ts.isPropertyAccessExpression(callee) &&
        callee.name.text === "defineAction";

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && isDefineActionCallee(node.expression)) {
      const line = lineOf(node);
      if (addedLines.has(line)) {
        const opted =
          PRAGMA.test(lines[line - 1] ?? "") ||
          PRAGMA.test(lines[line - 2] ?? "");
        if (!opted) {
          const options = node.arguments.at(0);
          const literal = options ? unwrapObjectLiteral(options) : null;
          const accessLookup = literal
            ? lookupPropertySafe(literal, "access")
            : { prop: null, overriddenBy: null };
          if (accessLookup.overriddenBy) {
            findings.push({
              file,
              line: lineOf(accessLookup.overriddenBy),
              problem: "invalid-access-scope",
            });
          } else {
            const accessProp = accessLookup.prop;
            const accessExpr = accessProp ? optionValue(accessProp) : null;
            if (!accessExpr || !hasValue(accessExpr, sourceFile)) {
              findings.push({ file, line, problem: "missing-action-access" });
            } else {
              const accessObj = resolveObjectLiteral(accessExpr, sourceFile);
              if (!accessObj) {
                findings.push({
                  file,
                  line: lineOf(accessExpr),
                  problem: "invalid-access-scope",
                });
              } else {
                const scopeLookup = lookupPropertySafe(accessObj, "scope");
                if (scopeLookup.overriddenBy) {
                  findings.push({
                    file,
                    line: lineOf(scopeLookup.overriddenBy),
                    problem: "invalid-access-scope",
                  });
                } else {
                  const scopeProp = scopeLookup.prop;
                  const scopeExpr = scopeProp ? optionValue(scopeProp) : null;
                  const scopeVal = scopeExpr
                    ? staticString(scopeExpr, sourceFile)
                    : null;
                  if (scopeVal === null || !VALID_SCOPES.has(scopeVal)) {
                    findings.push({
                      file,
                      line: scopeProp ? lineOf(scopeProp) : lineOf(accessExpr),
                      problem: "invalid-access-scope",
                    });
                  } else if (scopeVal === "resource") {
                    const resourceLookup = lookupPropertySafe(
                      accessObj,
                      "resource",
                    );
                    if (resourceLookup.overriddenBy) {
                      findings.push({
                        file,
                        line: lineOf(resourceLookup.overriddenBy),
                        problem: "missing-resource-config",
                      });
                    } else {
                      const resourceProp = resourceLookup.prop;
                      const resourceExpr = resourceProp
                        ? optionValue(resourceProp)
                        : null;
                      if (
                        !resourceExpr ||
                        !hasValue(resourceExpr, sourceFile)
                      ) {
                        findings.push({
                          file,
                          line: scopeProp ? lineOf(scopeProp) : line,
                          problem: "missing-resource-config",
                        });
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return findings;
}

function main() {
  const added = requireAddedLines(rootDir, GUARD_NAME);

  let inspected = 0;
  const findings: ActionAccessFinding[] = [];
  for (const [absPath, lineNumbers] of added) {
    const rel = path.relative(rootDir, absPath).replace(/\\/g, "/");
    if (!isCheckedSourcePath(rel)) continue;

    let source: string;
    try {
      source = readFileSync(absPath, "utf8");
    } catch (error) {
      console.error(
        `${GUARD_NAME}: could not read ${rel}: ${(error as Error).message}`,
      );
      process.exit(GUARD_EXIT_COULD_NOT_RUN);
    }
    if (!source.includes("defineAction")) continue;
    inspected += 1;
    findings.push(...findActionAccessProblems(rel, source, lineNumbers));
  }

  if (findings.length === 0) {
    console.log(
      `${GUARD_NAME}: OK (${inspected} changed file(s) defining actions inspected)`,
    );
    return;
  }

  console.error(`${GUARD_NAME}: ${findings.length} problem(s) in new actions.`);
  for (const finding of findings) {
    console.error(
      `  ${finding.file}:${finding.line} — ${
        {
          "missing-action-access":
            "new defineAction() has no readable access policy",
          "invalid-access-scope":
            "access.scope must be one of public, authenticated, app, org, resource, scoped-in-handler",
          "missing-resource-config":
            'access.scope: "resource" requires a readable resource config',
        }[finding.problem]
      }`,
    );
  }
  console.error(
    "\nDeclare an explicit access policy on new actions:\n\n" +
      '  access: { scope: "app", permission: "forms.edit" },\n' +
      '  access: { scope: "resource", resource: { type: "form", idFrom: "id", level: "editor" } },\n' +
      '  access: { scope: "scoped-in-handler" },\n\n' +
      "Or document an exception on the defineAction( line or line above:\n" +
      "  // guard:allow-no-action-access — <why>\n",
  );
  process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
