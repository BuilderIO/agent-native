import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

import { fail } from "@agent-native/core/action";
import { parse as parseJavaScript } from "acorn";
import type * as TypeScript from "typescript";

import { exportJsxRuntime } from "../../.generated/bridge/export-jsx-runtime.generated.js";
import type { DesignExportFile } from "./design-export.js";

const ts: typeof TypeScript = createRequire(import.meta.url)("typescript");

function unsupported(filename: string, message: string): never {
  return fail(`Cannot export ${filename} as standalone HTML. ${message}`, {
    statusCode: 422,
    errorCode: "unsupported_jsx_export",
  });
}

function compileComponent(file: DesignExportFile): string | null {
  const source = file.content ?? "";
  const syntax = ts.createSourceFile(
    "component.tsx",
    source,
    ts.ScriptTarget.ES2020,
    false,
    ts.ScriptKind.TSX,
  );
  if (!ts.isExternalModule(syntax) && source.trimStart().startsWith("<"))
    return null;
  for (const statement of syntax.statements) {
    if (
      (ts.isImportDeclaration(statement) ||
        ts.isExportDeclaration(statement)) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text !== "react" &&
      statement.moduleSpecifier.text !== "react/jsx-runtime"
    ) {
      unsupported(
        file.filename,
        `Unsupported module "${statement.moduleSpecifier.text}". Standalone components support React imports only.`,
      );
    }
  }
  const hasDefault = syntax.statements.some(
    (statement) =>
      (ts.isExportAssignment(statement) && !statement.isExportEquals) ||
      ((ts.isClassDeclaration(statement) ||
        ts.isFunctionDeclaration(statement)) &&
        ts
          .getModifiers(statement)
          ?.some(
            (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
          )) ||
      (ts.isExportDeclaration(statement) &&
        !statement.isTypeOnly &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause) &&
        statement.exportClause.elements.some(
          (element) => !element.isTypeOnly && element.name.text === "default",
        )),
  );
  if (!hasDefault)
    unsupported(
      file.filename,
      "Provide a default-exported React component or an HTML fragment.",
    );
  const transpiled = ts.transpileModule(source, {
    fileName: "component.tsx",
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    reportDiagnostics: true,
  });
  const error = transpiled.diagnostics?.find(
    (d) => d.category === ts.DiagnosticCategory.Error,
  );
  if (error)
    unsupported(
      file.filename,
      ts.flattenDiagnosticMessageText(error.messageText, " "),
    );
  try {
    parseJavaScript(
      `(function(exports,require){
${transpiled.outputText}
})`,
      { ecmaVersion: "latest" },
    );
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    unsupported(file.filename, error.message);
  }
  const js = ts.createSourceFile(
    "component.js",
    transpiled.outputText,
    ts.ScriptTarget.ES2020,
    false,
    ts.ScriptKind.JS,
  );
  function checkImports(node: TypeScript.Node) {
    if (
      ts.isCallExpression(node) &&
      ((ts.isIdentifier(node.expression) &&
        node.expression.text === "require") ||
        node.expression.kind === ts.SyntaxKind.ImportKeyword)
    ) {
      const name = node.arguments.length ? node.arguments[0] : undefined;
      if (
        !name ||
        !ts.isStringLiteral(name) ||
        (name.text !== "react" && name.text !== "react/jsx-runtime")
      ) {
        unsupported(
          file.filename,
          "Only React and its JSX runtime can be imported in a standalone component.",
        );
      }
    }
    ts.forEachChild(node, checkImports);
  }
  checkImports(js);
  return transpiled.outputText;
}

export function prepareStandaloneJsxFiles(
  files: DesignExportFile[],
): DesignExportFile[] {
  const compiled = new Map<DesignExportFile, string>();
  for (const file of files) {
    if (file.fileType !== "jsx" || !file.content?.trim()) continue;
    const component = compileComponent(file);
    if (component !== null) compiled.set(file, component);
  }
  if (!compiled.size) return files;
  const marker = `data-design-react-${randomUUID()}`;
  const mounts = Array.from(
    compiled.values(),
    (js, index) =>
      `DesignJsxExport.mount(document.querySelector('[${marker}="${index}"]'),function(exports,require){\n${js}\n});`,
  );
  const script = Buffer.from(
    `(function(){\n${exportJsxRuntime}\n${mounts.join("\n")}\n})();`,
  ).toString("base64");
  let index = 0;
  return files.map((file) => {
    if (!compiled.has(file)) return file;
    const host = `<div ${marker}="${index++}"></div>`;
    return {
      ...file,
      content:
        index === compiled.size
          ? `${host}<script src="data:text/javascript;base64,${script}"></script>`
          : host,
    };
  });
}
