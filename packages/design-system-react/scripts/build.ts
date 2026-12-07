import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";

import pkg from "../package.json" with { type: "json" };

const root = path.resolve(import.meta.dirname, "..");
const rootDir = path.resolve(root, "../toolkit/src");
const outDir = path.join(root, "dist");
const modules = Object.entries(pkg.exports).flatMap(([key, target]) => {
  if (typeof target === "string") return [];
  const name = key.slice(2);
  const file = path.join(rootDir, "ui/base-ui", name);
  return [
    {
      path: pkg.name + "/" + name,
      source: ts.sys.fileExists(file + ".ts") ? file + ".ts" : file + ".tsx",
    },
  ];
});
const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  skipLibCheck: true,
  declaration: true,
  rootDir,
  outDir,
  types: [],
};

const adapters = new Map([
  [path.join(rootDir, "utils.ts"), path.join(root, "src/utils.ts")],
  [
    path.join(rootDir, "design-system/primitives.tsx"),
    path.join(root, "src/primitives.ts"),
  ],
]);
const host = ts.createCompilerHost(options);
const read = host.readFile.bind(host);
host.readFile = (file) => {
  const adapter = adapters.get(file);
  if (adapter) return readFileSync(adapter, "utf8");
  const source = read(file);
  return file.startsWith(rootDir + path.sep)
    ? source?.replaceAll("@agent-native/toolkit/ui/base-ui/", pkg.name + "/")
    : source;
};
const program = ts.createProgram(
  modules.map((m) => m.source),
  options,
  host,
);
const allowed = Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies });
for (const file of program.getSourceFiles()) {
  if (file.isDeclarationFile || !file.fileName.startsWith(rootDir + path.sep))
    continue;
  for (const { fileName: specifier } of ts.preProcessFile(file.text)
    .importedFiles) {
    if (
      specifier.startsWith(".") ||
      allowed.some(
        (name) => specifier === name || specifier.startsWith(name + "/"),
      )
    )
      continue;
    throw new Error(`${file.fileName} imports undeclared package ${specifier}`);
  }
}
const diagnostics = ts.getPreEmitDiagnostics(program);
function fail(errors: readonly ts.Diagnostic[]): never {
  throw new Error(ts.formatDiagnosticsWithColorAndContext(errors, host));
}
if (diagnostics.length) fail(diagnostics);
const checker = program.getTypeChecker();
const manifest = {
  name: pkg.name,
  version: pkg.version,
  schemaVersion: 1,
  maturity: "preview",
  documentation: "README.md",
  recipes: [
    {
      task: "Apply a relative duration to selected clips and undo it once",
      file: "examples/clip-editor.tsx",
      modules: [
        "button",
        "checkbox",
        "layout",
        "layout-properties",
        "theme-provider",
      ].map((name) => pkg.name + "/" + name),
    },
  ],
  stylesheet: "@agent-native/design-system/editor.css",
  modules: modules.map(({ path, source }) => {
    const file = program.getSourceFile(source);
    const symbol = file && checker.getSymbolAtLocation(file);
    if (!symbol) throw new Error("Missing module " + source);
    const exports: string[] = [];
    const types: string[] = [];
    for (const item of checker.getExportsOfModule(symbol)) {
      const target =
        item.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(item)
          : item;
      if (target.flags & ts.SymbolFlags.Value) exports.push(item.name);
      else types.push(item.name);
    }
    return { path, exports: exports.sort(), types: types.sort() };
  }),
};
const result = program.emit();
if (result.emitSkipped || result.diagnostics.length) fail(result.diagnostics);
writeFileSync(
  path.join(outDir, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
