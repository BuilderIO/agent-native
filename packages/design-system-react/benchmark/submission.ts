import ts from "typescript";

import manifest from "../dist/manifest.json" with { type: "json" };
import { validateSource } from "../tools/validate.ts";

const allowed = new Set([
  ...manifest.modules.map((m) => m.path),
  manifest.stylesheet,
  "react",
  "react/jsx-runtime",
  "@tabler/icons-react",
]);
export function starter(headless: boolean) {
  return headless
    ? "export default function run() { return {}; }"
    : 'import { useState } from "react";\nexport default function App() { return <main />; }';
}

export function checkSubmission(source: string, headless: boolean) {
  const ast = ts.createSourceFile(
    "App.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const imports: string[] = [];
  const problems: string[] = [];
  function inspect(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const spec = node.moduleSpecifier;
      if (spec && ts.isStringLiteral(spec)) {
        imports.push(spec.text);
        if (!allowed.has(spec.text))
          problems.push("Unsupported import " + spec.text);
      }
    }
    if (
      ts.isMetaProperty(node) ||
      ts.isImportEqualsDeclaration(node) ||
      ts.isImportTypeNode(node) ||
      (ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) &&
            ["require", "eval"].includes(node.expression.text))))
    )
      problems.push("Use static imports only.");
    ts.forEachChild(node, inspect);
  }
  inspect(ast);
  const diagnostics = validateSource(source, headless ? "model" : "react");
  return {
    imports,
    errors: [
      ...problems,
      ...diagnostics
        .filter((d) => d.severity === "error")
        .map((d) => d.file + "(" + d.line + "," + d.column + ") " + d.message),
    ],
    advice: diagnostics.filter((d) => d.severity === "advice"),
  };
}
