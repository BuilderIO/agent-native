import { isUtf8 } from "node:buffer";
import { spawnSync } from "node:child_process";

import ts from "typescript";

import {
  VISUAL_TEST_PACKAGES,
  isSharedComponent,
  isVisualTestCandidate,
  readChangedPaths,
  readDiffMetadata,
  testWorkspaceFiltersForPaths,
} from "./ci-change-scope.ts";

const radius = ["none", "small", "medium", "large", "full"];
const color = ["accent", "gray", "danger", "warning", "success", "info"];
const button = {
  radius,
  color,
  variant: ["solid", "soft", "surface", "outline", "ghost"],
  highContrast: true,
};
const components = new Map<string, Record<string, string[] | boolean>>([
  [
    "./autocomplete.js:AutocompleteInput",
    { radius, color, variant: ["surface", "soft"] },
  ],
  ["./button.js:Button", button],
  ["./button.js:IconButton", button],
]);

function withoutPresentationProps(text: string): string | undefined {
  const file = ts.createSourceFile(
    "component.tsx",
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const options = {
    noLib: true,
    noResolve: true,
    types: [],
    jsx: ts.JsxEmit.Preserve,
  };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name) => (name === file.fileName ? file : undefined);
  const program = ts.createProgram([file.fileName], options, host);
  if (program.getSyntacticDiagnostics(file).length) return;
  const checker = program.getTypeChecker();
  const edits: ts.JsxAttribute[] = [];
  function inspect(tag: ts.JsxOpeningElement | ts.JsxSelfClosingElement) {
    if (!ts.isIdentifier(tag.tagName)) return;
    const declarations = checker.getSymbolAtLocation(tag.tagName)?.declarations;
    if (declarations?.length !== 1) return;
    const binding = declarations[0];
    if (
      !ts.isImportSpecifier(binding) ||
      binding.isTypeOnly ||
      binding.parent.parent.isTypeOnly
    )
      return;
    const source = binding.parent.parent.parent.moduleSpecifier;
    if (!ts.isStringLiteral(source)) return;
    const props = components.get(
      source.text + ":" + (binding.propertyName ?? binding.name).text,
    );
    if (!props) return;
    const attrs = tag.attributes.properties;
    const names = new Set<string>();
    for (const attr of attrs) {
      if (
        !ts.isJsxAttribute(attr) ||
        !ts.isIdentifier(attr.name) ||
        names.has(attr.name.text) ||
        attr.name.text === "render"
      )
        return;
      names.add(attr.name.text);
    }
    for (const attr of attrs) {
      if (!ts.isJsxAttribute(attr)) continue;
      const allowed = props[attr.name.getText(file)];
      if (
        attr.getText(file).includes("/*") ||
        attr.getText(file).includes("//")
      )
        continue;
      const value = attr.initializer;
      if (
        allowed === true
          ? !value
          : Array.isArray(allowed) &&
            value &&
            ts.isStringLiteral(value) &&
            allowed.includes(value.text)
      ) {
        if (/^\s+$/u.test(text.slice(attr.pos, attr.getStart(file))))
          edits.push(attr);
      }
    }
  }
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      inspect(node);
    ts.forEachChild(node, visit);
  }
  visit(file);
  let result = text;
  for (const attr of edits.sort((a, b) => b.pos - a.pos)) {
    result = result.slice(0, attr.pos) + result.slice(attr.end);
  }
  return result;
}

export function isPresentationEdit(before: string, after: string): boolean {
  if (before === after) return false;
  const original = withoutPresentationProps(before);
  return original !== undefined && original === withoutPresentationProps(after);
}

function readSource(
  ref: string,
  path: string,
  cwd: string,
): string | undefined {
  const result = spawnSync("git", ["show", ref + ":" + path], {
    cwd,
    timeout: 15000,
  });
  if (result.status !== 0 || !isUtf8(result.stdout)) return;
  return result.stdout.toString("utf8");
}

export function verifiedVisualFilters(
  base: string,
  head: string,
  filters: readonly string[],
  cwd = process.cwd(),
): string[] | undefined {
  const paths = readChangedPaths(base, head, cwd);
  if (
    !isVisualTestCandidate(paths) ||
    !readDiffMetadata(base, head, cwd).regularEditsWithChangesetsOnly ||
    JSON.stringify(testWorkspaceFiltersForPaths(paths)) !==
      JSON.stringify(filters)
  )
    return;
  const shared = paths.filter(isSharedComponent);
  if (shared.length > 12) return;
  for (const path of shared) {
    const before = readSource(base, path, cwd);
    const after = readSource(head, path, cwd);
    if (
      before === undefined ||
      after === undefined ||
      !isPresentationEdit(before, after)
    ) {
      console.error("Keeping dependent suites for unverified TSX:", path);
      return;
    }
  }
  const design = paths.filter((path) => path.startsWith("templates/design/"));
  return [
    ...VISUAL_TEST_PACKAGES,
    ...(design.length ? testWorkspaceFiltersForPaths(design) : []),
  ];
}
