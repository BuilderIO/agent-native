import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import manifest from "@agent-native/design-system-react/manifest.json" with { type: "json" };
import ts from "typescript";

export interface Diagnostic {
  file: string;
  line: number;
  column: number;
  severity: "error" | "advice";
  code: string;
  message: string;
}

const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  types: [],
};
const modules = new Set(manifest.modules.map((entry) => entry.path));
const tokens = new Set(
  Array.from(
    readFileSync(
      new URL(import.meta.resolve(manifest.stylesheet)),
      "utf8",
    ).matchAll(/(--[\w-]+)\s*:/g),
    (match) => match[1],
  ),
);
const inputs = new Set(["Input", "TextArea", "NumberField", "PropertyNumber"]);
const needsName = new Set([
  ...inputs,
  "IconButton",
  "IconButtonLink",
  "LayerTree",
  "Toolbar",
  "Checkbox",
  "Switch",
  "SelectTrigger",
  "ComboboxInput",
  "AutocompleteInput",
  "Slider",
]);
const editorFields = new Set([
  "PropertyNumber",
  "PaintEditor",
  "LayoutDimensions",
  "AutoLayoutControls",
]);

function location(file: string, source?: ts.SourceFile, start = 0) {
  const pos = source?.getLineAndCharacterOfPosition(start);
  return {
    file,
    line: (pos?.line ?? 0) + 1,
    column: (pos?.character ?? 0) + 1,
  };
}

function compilerError(diagnostic: ts.Diagnostic, file: string): Diagnostic {
  return {
    ...location(file, diagnostic.file, diagnostic.start),
    severity: "error",
    code: "TS" + diagnostic.code,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
  };
}

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function prop(node: Opening, name: string) {
  return node.attributes.properties.find(
    (a): a is ts.JsxAttribute =>
      ts.isJsxAttribute(a) && a.name.getText() === name,
  );
}

function value(attr: ts.JsxAttribute | undefined) {
  const init = attr?.initializer;
  return init && ts.isJsxExpression(init) ? init.expression : init;
}

function literal(node: ts.Node | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined;
}

function review(source: ts.SourceFile, checker: ts.TypeChecker, file: string) {
  const diagnostics: Diagnostic[] = [];
  function advise(node: ts.Node, code: string, message: string) {
    diagnostics.push({
      ...location(file, source, node.getStart()),
      severity: "advice",
      code,
      message,
    });
  }
  const imports = new Map<ts.Symbol, string>();
  let toolkit: ts.ImportDeclaration | undefined;
  for (const stmt of source.statements) {
    if (!ts.isImportDeclaration(stmt) || stmt.importClause?.isTypeOnly)
      continue;
    const specifier = literal(stmt.moduleSpecifier);
    if (!specifier) continue;
    if (/^@agent-native\/toolkit(?:\/|$)/.test(specifier)) toolkit = stmt;
    if (!modules.has(specifier)) continue;
    const bindings = stmt.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) {
      const symbol = checker.getSymbolAtLocation(bindings.name);
      if (symbol) imports.set(symbol, "*");
    } else {
      for (const entry of bindings.elements) {
        const symbol = checker.getSymbolAtLocation(entry.name);
        if (symbol && !entry.isTypeOnly)
          imports.set(symbol, (entry.propertyName ?? entry.name).text);
      }
    }
  }
  if (!imports.size) return diagnostics;
  if (toolkit)
    advise(
      toolkit,
      "mixed-imports",
      "Toolkit and portable controls have separate React contexts. Import cooperating triggers, popups and providers from the same distribution.",
    );

  function part(node: Opening) {
    const tag = node.tagName;
    const name = ts.isPropertyAccessExpression(tag) ? tag.expression : tag;
    const symbol = checker.getSymbolAtLocation(name);
    const imported = symbol && imports.get(symbol);
    return imported === "*" && ts.isPropertyAccessExpression(tag)
      ? tag.name.text
      : imported;
  }

  const elements: Opening[] = [];
  const labelIds = new Set<string>();
  const fields = new Set<ts.Node>();
  function visit(node: ts.Node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      elements.push(node);
      if (
        node.tagName.getText() === "label" ||
        part(node) === "FieldLabel" ||
        part(node) === "PropertyLabel"
      ) {
        const id = literal(value(prop(node, "htmlFor")));
        if (id) labelIds.add(id);
        const field = ts.findAncestor(
          node.parent,
          (p) => ts.isJsxElement(p) && part(p.openingElement) === "Field",
        );
        if (field) fields.add(field);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);

  for (const node of elements) {
    const name = part(node);
    const tag = node.tagName.getText();
    const native =
      tag === "select" ||
      tag === "textarea" ||
      (tag === "input" &&
        !["hidden", "reset", "submit", "button", "image"].includes(
          literal(value(prop(node, "type"))) ?? "text",
        ));
    const spread = node.attributes.properties.some(ts.isJsxSpreadAttribute);
    if (
      !spread &&
      literal(value(prop(node, "role"))) === "separator" &&
      prop(node, "tabIndex") &&
      !prop(node, "aria-valuenow")
    ) {
      advise(
        node.tagName,
        "splitter-value",
        "A focusable separator needs aria-valuenow tied to the pane size. Use SplitPane for keyboard resizing and range semantics.",
      );
    }
    if ((native || (name && needsName.has(name))) && !spread) {
      const label = (
        native
          ? ["aria-label", "aria-labelledby", "title"]
          : ["aria-label", "aria-labelledby", "label", "thumbLabel"]
      ).some((key) => {
        const expr = value(prop(node, key));
        return (
          expr &&
          expr.kind !== ts.SyntaxKind.NullKeyword &&
          (literal(expr)?.trim() ?? true)
        );
      });
      const id = literal(value(prop(node, "id")));
      const wrapped = ts.findAncestor(
        node.parent,
        (p) =>
          fields.has(p) ||
          (ts.isJsxElement(p) &&
            p.openingElement.tagName.getText() === "label") ||
          (ts.isJsxAttribute(p) && p.name.getText() === "render"),
      );
      const text =
        !native &&
        ts.isJsxElement(node.parent) &&
        node.parent.children.some(
          (child) => ts.isJsxText(child) && child.text.trim(),
        );
      if (!label && !(id && labelIds.has(id)) && !wrapped && !text)
        advise(
          node.tagName,
          "accessible-name",
          (name ?? tag) +
            " has no visible labeling relationship here. Provide an accessible name and verify it in the accessibility tree.",
        );
    }

    if (!name) continue;
    const classProp = prop(node, "className");
    const classes = literal(value(classProp));
    const style = value(prop(node, "style"));
    const properties =
      style && ts.isObjectLiteralExpression(style)
        ? style.properties.filter(ts.isPropertyAssignment)
        : [];
    const propertyName = (p: ts.PropertyAssignment) =>
      literal(p.name) ?? p.name.getText();
    const padding = properties.find((p) => /^padding/.test(propertyName(p)));
    if (
      inputs.has(name) &&
      (padding || /(?:^|\s)(?:[\w-]+:)*!?p[xytrblse]?-/u.test(classes ?? ""))
    )
      advise(
        padding ?? classProp ?? node,
        "input-padding",
        "Custom padding can shift text, slots and hit targets. Prefer the control size, InputSlot or an outer layout gap.",
      );
    const outline = properties.find(
      (p) =>
        /^outline(?:Style|Width)?$/.test(propertyName(p)) &&
        /^(?:none|0(?:px)?)$/.test(
          literal(p.initializer) ?? p.initializer.getText(),
        ),
    );
    if (
      outline ||
      /(?:^|\s)(?:[\w-]+:)*!?(?:outline-none|outline-0|ring-0|ring-offset-0)(?:\s|$)/.test(
        classes ?? "",
      )
    )
      advise(
        outline ?? classProp ?? node,
        "focus-ring",
        "A focus style may be suppressed. Keep the built-in focus indicator or verify a visible focus-visible replacement in every theme.",
      );

    for (const property of properties) {
      const text = literal(property.initializer);
      if (!text) continue;
      for (const [, token] of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
        if (token && !tokens.has(token))
          advise(
            property,
            "unknown-token",
            token +
              " is absent from the installed editor stylesheet. Verify a host definition or choose an exported semantic token.",
          );
      }
      if (
        /(?:color|background|border|outline|shadow|fill|stroke)/i.test(
          propertyName(property),
        ) &&
        /(?:#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\()/i.test(text)
      )
        advise(
          property,
          "literal-color",
          "For editor chrome use a semantic color such as var(--fg-default) or var(--surface-raised). Preserve authored document paint as data.",
        );
    }
    if (editorFields.has(name)) {
      const handler = value(prop(node, "onEdit"));
      if (
        handler &&
        (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) &&
        !/\bphase\b/.test(handler.body.getText())
      )
        advise(
          handler,
          "edit-phases",
          "Verify the edit handler branches on phase. Preview transiently, discard on cancel and record one undo step on commit.",
        );
      if (
        name === "PropertyNumber" &&
        !spread &&
        value(prop(node, "value"))?.kind === ts.SyntaxKind.NullKeyword &&
        prop(node, "expressions") &&
        !prop(node, "onRelativeEdit")
      )
        advise(
          node.tagName,
          "mixed-edit",
          "For a mixed selection, provide onRelativeEdit and evaluateRelativeEdit against each original value. Reject the whole edit if any result is invalid.",
        );
    }
  }
  return diagnostics;
}

function repairHint(
  error: ts.Diagnostic,
  source: ts.SourceFile,
  checker: ts.TypeChecker,
) {
  const position = error.start;
  if (
    position === undefined ||
    ![2339, 2353, 2305, 2459, 2724, 2551].includes(error.code)
  )
    return;
  let node: ts.Node = source;
  for (;;) {
    const child = ts.forEachChild(node, (n) =>
      n.getStart(source) <= position && position < n.end ? n : undefined,
    );
    if (!child) break;
    node = child;
  }
  const specifier = ts.findAncestor(node, ts.isImportSpecifier);
  if (specifier) {
    const name = (specifier.propertyName ?? specifier.name).text;
    const paths = manifest.modules
      .filter((m) => m.types.includes(name) || m.exports.includes(name))
      .map((m) => m.path);
    if (paths.length)
      return (
        "Public exports for " +
        name +
        " are available from " +
        paths.join(", ") +
        "."
      );
    return;
  }
  const access = ts.findAncestor(node, ts.isPropertyAccessExpression);
  const literal = ts.findAncestor(node, ts.isObjectLiteralExpression);
  const type =
    access && access.name === node
      ? checker.getTypeAtLocation(access.expression)
      : literal
        ? checker.getContextualType(literal)
        : undefined;
  if (!type) return;
  const signature = type.getCallSignatures()[0];
  if (signature)
    return (
      "This value is a function. Its signature is " +
      checker.signatureToString(signature) +
      "."
    );
  const keys = checker.getPropertiesOfType(type);
  if (!keys.length || keys.length > 24) return;
  const fields = keys.map(
    (k) => k.name + (k.flags & ts.SymbolFlags.Optional ? "?" : ""),
  );
  return (
    (type.isUnion()
      ? "Narrow the union before reading variant fields. Shared fields are "
      : "Available fields are ") +
    fields.join(", ") +
    "."
  );
}

function check(program: ts.Program, roots: Map<string, string>) {
  const diagnostics: Diagnostic[] = [];
  for (const [name, file] of roots) {
    const source = program.getSourceFile(name);
    if (!source) {
      diagnostics.push({
        ...location(file),
        severity: "error",
        code: "unreadable-file",
        message:
          "Cannot read this file as TypeScript or JavaScript. Check the path, extension and read permissions.",
      });
      continue;
    }
    const errors = [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ];
    for (const error of errors) {
      if (
        error.code === 2882 &&
        error.start !== undefined &&
        source.text
          .slice(error.start, error.start + (error.length ?? 0))
          .slice(1, -1) === manifest.stylesheet
      )
        continue;
      const diagnostic = compilerError(error, file);
      const hint = repairHint(error, source, program.getTypeChecker());
      if (hint) diagnostic.message += "\n" + hint;
      diagnostics.push(diagnostic);
    }
    diagnostics.push(...review(source, program.getTypeChecker(), file));
  }
  return diagnostics;
}

export function validate(files: readonly string[]): Diagnostic[] {
  if (!files.length)
    throw new TypeError("Provide at least one .tsx, .ts, .jsx or .js file.");
  const projects = new Map<string | undefined, Map<string, string>>();
  for (const file of files) {
    const name = path.resolve(file);
    const config = ts.findConfigFile(path.dirname(name), (candidate) =>
      ts.sys.fileExists(candidate),
    );
    const roots = projects.get(config) ?? new Map<string, string>();
    roots.set(name, file);
    projects.set(config, roots);
  }
  const diagnostics: Diagnostic[] = [];
  for (const [config, roots] of projects) {
    let settings: ts.CompilerOptions = options;
    const declarations: string[] = [];
    if (config) {
      const parsed = ts.getParsedCommandLineOfConfigFile(
        config,
        {},
        {
          ...ts.sys,
          onUnRecoverableConfigFileDiagnostic: (d) =>
            diagnostics.push(compilerError(d, config)),
        },
      );
      if (!parsed) continue;
      diagnostics.push(...parsed.errors.map((d) => compilerError(d, config)));
      settings = parsed.options;
      declarations.push(
        ...parsed.fileNames.filter((f) => /\.d\.[cm]?ts$/.test(f)),
      );
    }
    const program = ts.createProgram([...roots.keys(), ...declarations], {
      jsx: ts.JsxEmit.ReactJSX,
      ...settings,
      noCheck: false,
      noEmit: true,
      allowJs: true,
      checkJs: true,
      skipLibCheck: true,
    });
    diagnostics.push(...check(program, roots));
  }
  return diagnostics;
}

const snippetImports = new Set([
  ...modules,
  manifest.stylesheet,
  manifest.name + "/discovery",
  "react",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "react-dom",
  "react-dom/client",
  "@tabler/icons-react",
]);

export function validateSource(
  source: string,
  entry?: "react" | "model",
): Diagnostic[] {
  const file = "example.tsx";
  const name = fileURLToPath(new URL("./" + file, import.meta.url));
  const snippet = ts.createSourceFile(
    name,
    source,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX,
  );
  if (
    snippet.referencedFiles.length ||
    snippet.typeReferenceDirectives.length ||
    snippet.libReferenceDirectives.length ||
    snippet.hasNoDefaultLib
  ) {
    return [
      {
        ...location(file),
        severity: "error",
        code: "source-reference",
        message:
          "Remove triple-slash references. Snippets use only the installed design system and supported public imports.",
      },
    ];
  }
  const settings = {
    ...options,
    noEmit: true,
    skipLibCheck: true,
    noUncheckedSideEffectImports: true,
  };
  const host = ts.createCompilerHost(settings);
  const read = host.getSourceFile.bind(host);
  const roots = new Map([[name, file]]);
  const driver = fileURLToPath(new URL("./host.tsx", import.meta.url));
  const consumer = ts.createSourceFile(
    driver,
    'import Submission from "./example";\n' +
      (entry === "react"
        ? "<Submission />;"
        : "const result = Submission(); const synchronous: typeof result extends PromiseLike<unknown> ? never : object = result;"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (entry) roots.set(driver, "host.tsx");
  host.getSourceFile = (fileName, ...args) =>
    fileName === name
      ? snippet
      : fileName === driver
        ? consumer
        : read(fileName, ...args);
  host.resolveModuleNameLiterals = (literals, from, redirect, opts) =>
    literals.map(({ text }) => {
      if (from === driver && text === "./example")
        return {
          resolvedModule: {
            resolvedFileName: name,
            extension: ts.Extension.Tsx,
          },
        };
      if (from === name && !snippetImports.has(text))
        return { resolvedModule: undefined };
      return ts.resolveModuleName(text, from, opts, host, undefined, redirect);
    });
  return check(ts.createProgram([...roots.keys()], settings, host), roots);
}
