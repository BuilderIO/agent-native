import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import ts from "typescript";

const GUARD_NAME = "guard:design-frontend-parts";
const rootDir = path.resolve(import.meta.dirname, "..");
const SCAN_ROOT = "templates/design/app";
const MIN_REASON_LENGTH = 10;

const SKIPPED_DIR = /(?:^|\/)(?:node_modules|dist|build|coverage|\.generated)$/;
const NOT_PRODUCT_CODE = /\.(?:test|spec|stories)\.[cm]?[jt]sx?$/;
const RAW_CONTROLS: ReadonlySet<string> = new Set([
  "button",
  "input",
  "select",
  "textarea",
  "label",
]);
const PRAGMA = /guard:allow-raw-frontend\s+(.*?)\s*(?:\*\/\s*\}?)?$/;

const TEXT_PATTERNS: ReadonlyArray<{ pattern: RegExp; message: string }> = [
  {
    pattern:
      /from\s+["'](?:@\/components\/ui\/|@radix-ui\/(?!react-icons["']))[^"']*["']/,
    message: "imports shadcn or Radix; use @agent-native/toolkit/ui/base-ui/*",
  },
  {
    pattern: /from\s+["'](?:class-variance-authority|cmdk)["']/,
    message: "imports a shadcn-era dependency",
  },
  {
    pattern: /--design-editor-[a-z-]+/,
    message:
      "uses a private --design-editor-* variable; use a role token or --canvas-*",
  },
  {
    pattern: /(?<![\w-])design-(?:sidebar|inspector)-[a-z-]+/,
    message: "uses a design-sidebar/inspector class from the old CSS",
  },
  {
    pattern: /\b!?text-\[\s*[\d.]+px\s*\]/,
    message: "sets a pixel font size; use a type-* utility or the part's size",
  },
];

export interface FrontendFinding {
  file: string;
  line: number;
  message: string;
}

function isRenderPropElement(node: ts.Node): boolean {
  const owner = ts.findAncestor(
    node.parent,
    (ancestor) =>
      ts.isJsxAttribute(ancestor) ||
      ts.isJsxElement(ancestor) ||
      ts.isJsxFragment(ancestor),
  );
  return (
    owner !== undefined &&
    ts.isJsxAttribute(owner) &&
    owner.name.getText() === "render"
  );
}

function allowedByPragma(lines: readonly string[], index: number): boolean {
  for (const candidate of [lines[index], lines[index - 1]]) {
    const match = candidate ? PRAGMA.exec(candidate) : null;
    if (match && match[1].length >= MIN_REASON_LENGTH) return true;
  }
  return false;
}

export function findFrontendViolations(
  relPath: string,
  source: string,
): FrontendFinding[] {
  const findings: FrontendFinding[] = [];
  const lines = source.split("\n");
  lines.forEach((text, index) => {
    for (const { pattern, message } of TEXT_PATTERNS) {
      if (pattern.test(text) && !allowedByPragma(lines, index)) {
        findings.push({ file: relPath, line: index + 1, message });
      }
    }
  });
  if (!relPath.endsWith(".tsx")) return findings;
  const file = ts.createSourceFile(
    relPath,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(file);
      if (RAW_CONTROLS.has(tag)) {
        const hiddenFileInput =
          tag === "input" &&
          node.attributes.properties.some(
            (attribute) =>
              ts.isJsxAttribute(attribute) &&
              attribute.name.getText(file) === "type" &&
              attribute.initializer?.getText(file).includes("file"),
          );
        const line = file.getLineAndCharacterOfPosition(
          node.getStart(file),
        ).line;
        if (
          !hiddenFileInput &&
          !isRenderPropElement(node) &&
          !allowedByPragma(lines, line)
        ) {
          findings.push({
            file: relPath,
            line: line + 1,
            message: `raw <${tag}>; use the toolkit part (Button, IconButton, Input, Field, ...)`,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return findings;
}

function walk(dir: string, found: string[]): void {
  for (const name of readdirSync(dir)) {
    const absolute = path.join(dir, name);
    const relative = path.relative(rootDir, absolute);
    if (statSync(absolute).isDirectory()) {
      if (!SKIPPED_DIR.test(relative)) walk(absolute, found);
    } else if (/\.tsx?$/.test(name) && !NOT_PRODUCT_CODE.test(name)) {
      found.push(relative);
    }
  }
}

function main(): void {
  const files: string[] = [];
  walk(path.join(rootDir, SCAN_ROOT), files);
  const findings = files.flatMap((rel) =>
    findFrontendViolations(rel, readFileSync(path.join(rootDir, rel), "utf8")),
  );
  if (findings.length === 0) {
    console.log(`${GUARD_NAME}: OK (${files.length} file(s) inspected)`);
    return;
  }
  console.error(
    `${GUARD_NAME}: ${findings.length} place(s) in Design's frontend bypass the design system.\n`,
  );
  for (const finding of findings) {
    console.error(`  ${finding.file}:${finding.line}  ${finding.message}`);
  }
  console.error(
    "\nIf a raw element is really required, add on the line or the line above:\n" +
      "  // guard:allow-raw-frontend <reason of 10+ characters>\n",
  );
  process.exit(1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
