import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";
import { z } from "zod";

import { guideUrl } from "../../.storybook/reference-markdown.ts";

const output = process.argv[2];
if (!output) throw new Error("Expected the static Storybook directory");
function read(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

const library = z
  .object({
    name: z.string(),
    version: z.string(),
    stylesheet: z.string(),
    modules: z
      .array(
        z.object({
          path: z.string(),
          exports: z.array(z.string()),
          types: z.array(z.string()),
        }),
      )
      .nonempty(),
  })
  .parse(
    read(
      path.resolve(
        import.meta.dirname,
        "../../../design-system-react/dist/manifest.json",
      ),
    ),
  );
const modules = new Map(library.modules.map((entry) => [entry.path, entry]));
const { entries } = z
  .object({ entries: z.record(z.string(), z.unknown()) })
  .parse(read(path.join(output, "index.json")));
const { docs } = z
  .object({ docs: z.record(z.string(), z.object({ content: z.string() })) })
  .parse(read(path.join(output, "manifests/docs.json")));
const componentManifest = read(path.join(output, "manifests/components.json"));
const { components } = z
  .object({
    components: z.record(
      z.string(),
      z.object({
        name: z.string(),
        kind: z.enum(["component", "recipe"]),
        description: z.string().min(1),
        import: z.string().optional(),
        installation: z
          .object({
            name: z.literal(library.name),
            version: z.literal(library.version),
            stylesheet: z.literal(library.stylesheet),
            peerDependencies: z.object({
              "@agent-native/design-system": z.literal("^" + library.version),
              react: z.string().min(1),
              "react-dom": z.string().min(1),
            }),
          })
          .optional(),
        subcomponents: z
          .record(z.string(), z.object({ import: z.string() }))
          .optional(),
        stories: z.array(z.object({ id: z.string() })).nonempty(),
      }),
    ),
  })
  .parse(componentManifest);

assert(
  !JSON.stringify(componentManifest).includes(
    path.resolve(import.meta.dirname, "../..") + path.sep,
  ),
  "Storybook exposes local build paths",
);
let bindings = 0;
let links = 0;
function checkImports(id: string, code: string, standalone: boolean) {
  const source = ts.createSourceFile(
    "example.tsx",
    code,
    ts.ScriptTarget.Latest,
  );
  const imported = new Set<string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    assert(ts.isStringLiteral(statement.moduleSpecifier), id);
    const specifier = statement.moduleSpecifier.text;
    assert(
      !specifier.startsWith("."),
      id + " imports a local fixture " + specifier,
    );
    if (!specifier.startsWith(library.name + "/")) {
      if (standalone) assert.fail(id + " requires " + specifier);
      continue;
    }
    const entry = modules.get(specifier);
    assert(entry, id + " imports an unavailable module " + specifier);
    const clause = statement.importClause;
    const names = clause?.namedBindings;
    assert(
      names && ts.isNamedImports(names) && !clause.name,
      id + " must use named imports",
    );
    for (const element of names.elements) {
      const name = (element.propertyName ?? element.name).text;
      const isType = element.isTypeOnly || clause.isTypeOnly;
      assert(
        entry.exports.includes(name) || (isType && entry.types.includes(name)),
        id + " imports unavailable " + name + " from " + specifier,
      );
      imported.add(name);
      bindings++;
    }
  }
  return imported;
}

function checkGuide(id: string, markdown: string) {
  for (const [, target] of markdown.matchAll(
    /\?path=\/(?:story|docs)\/([\w-]+)/g,
  )) {
    assert(Object.hasOwn(entries, target), id + " links to missing " + target);
    links++;
  }
  for (const [, code] of markdown.matchAll(/```(?:tsx?|jsx?)\n([\s\S]*?)```/g))
    checkImports(id, code, false);
}

assert(
  docs["introduction--docs"]?.content.includes(library.stylesheet),
  "Missing standalone CSS setup",
);
for (const entry of library.modules) {
  const id = entry.path.slice(library.name.length + 1);
  const page = guideUrl(id).split("/").at(-1);
  assert(
    page && Object.hasOwn(entries, page),
    id + " has no matching Storybook page",
  );
  const markdown = readFileSync(
    path.join(output, "components", id + ".md"),
    "utf8",
  );
  assert(
    markdown.includes(entry.path) && markdown.includes(library.version),
    id + " is out of date",
  );
  checkGuide(id, markdown);
}
for (const [id, doc] of Object.entries(docs)) checkGuide(id, doc.content);
for (const [id, entry] of Object.entries(components)) {
  checkGuide(id, entry.description);
  for (const story of entry.stories)
    assert(
      Object.hasOwn(entries, story.id),
      id + " references missing " + story.id,
    );
  if (entry.kind === "recipe") {
    assert.equal(
      entry.import,
      undefined,
      id + " exposes a fixture as a package",
    );
    continue;
  }
  assert(entry.import, id + " needs a public import");
  const names = checkImports(id, entry.import, !!entry.installation);
  if (entry.installation)
    assert(names.has(entry.name), id + " omits its primary component");
  else assert(!names.size, id + " omits its standalone package metadata");
  for (const sub of Object.values(entry.subcomponents ?? {}))
    checkImports(id, sub.import, !!entry.installation);
}
assert(
  bindings && links && Object.keys(components).length,
  "Empty Storybook manifest coverage",
);
console.log(
  `Verified ${Object.keys(components).length} Storybook records, ${bindings} standalone imports and ${links} links.`,
);
