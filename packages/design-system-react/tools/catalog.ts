import { readFileSync } from "node:fs";

import { searchDesignSystem } from "@agent-native/design-system-react/discovery";
import manifest from "@agent-native/design-system-react/manifest.json" with { type: "json" };

import { auditInterface } from "./audit.js";
export const version = manifest.version;
export const read = (file: string) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const references: Record<
  string,
  {
    definedTypes: string[];
    title?: string;
    parts: { name: string; subParts: string[] }[];
  }
> = JSON.parse(read("dist/references.json"));
const entries = manifest.modules;
function component(query: string) {
  const entry = entries.find(
    (m) =>
      m.path === query ||
      m.path === manifest.name + "/" + query ||
      m.exports.includes(query),
  );
  if (entry) return entry;
  const owners = entries.filter((m) => m.types.includes(query));
  if (owners.length === 1 && owners[0]) return owners[0];
  const definitions = owners.filter((m) =>
    references[m.path]?.definedTypes.includes(query),
  );
  if (definitions.length === 1 && definitions[0]) return definitions[0];
  if (owners.length)
    throw new Error(
      "Specify the module for " +
        query +
        ". Candidates include " +
        owners.map((m) => m.path).join(", "),
    );
  throw new Error("Unknown public module or symbol. Try search_components.");
}
function nameOf(path: string) {
  return path.slice(manifest.name.length + 1);
}
function links(path: string) {
  return manifest.recipes
    .filter((r) => r.modules.includes(path))
    .map((r) => r.id);
}
export const tools = {
  search_components: "Find modules and recipes by task or symbol",
  get_component:
    "Look up a public module, component or type name for a standalone example, usage guide and exact TypeScript declarations",
  compare_components: "Compare two comma-separated modules or symbols",
  get_recipe: "Read a copyable TSX recipe by id. Use * to list recipes",
  get_tokens:
    "Match a token name in installed editor CSS. Use * for all public variables",
  get_composition:
    "Read parts, host responsibilities and related recipes by module or symbol",
  resolve_design:
    "Resolve a design part, Storybook title or public symbol to implementation and variants",
  validate_usage:
    "Check standalone TSX source text with the installed compiler",
  audit_interface:
    "Review JSON text returned by page.evaluate(measureInterface) for input edge, clipping and focus issues",
};
export async function run(name: string, query: string) {
  if (!query.trim()) throw new Error("Supply a query for " + name);
  switch (name) {
    case "search_components":
      return searchDesignSystem(query).map((m) => ({
        ...m,
        recipes: m.examples.map((example) => example.id),
      }));
    case "get_component": {
      const entry = component(query),
        id = nameOf(entry.path);
      const types: Record<
        string,
        Record<string, string>
      > = entry.types.includes(query)
        ? JSON.parse(read("dist/type-references.json"))
        : {};
      return {
        version,
        definition: types[entry.path]?.[query],
        ...entry,
        guide: read("dist/components/" + id + ".md"),
        example: read("dist/examples/" + id + ".tsx"),
        declarations: read("dist/ui/base-ui/" + id + ".d.ts"),
      };
    }
    case "compare_components": {
      const pair = query.split(",").map((s) => component(s.trim()));
      if (pair.length !== 2 || pair[0] === pair[1])
        throw new Error("Choose two distinct modules");
      return pair;
    }
    case "get_recipe": {
      if (query === "*") return manifest.recipes;
      const recipe = manifest.recipes.find((r) => r.id === query);
      if (!recipe) throw new Error("Unknown recipe. List ids with *");
      return { ...recipe, source: read(recipe.file) };
    }
    case "get_tokens": {
      const css = readFileSync(
        new URL(import.meta.resolve(manifest.stylesheet)),
        "utf8",
      );
      return [
        ...new Set(
          [...css.matchAll(/^\s*(--[a-z][\w-]*):/gm)]
            .map((m) => m[1])
            .filter(
              (token) => token && (query === "*" || token.includes(query)),
            ),
        ),
      ].sort();
    }
    case "resolve_design": {
      const matches = entries.filter((e) => {
        const ref = references[e.path];
        return (
          e.path === query ||
          nameOf(e.path) === query ||
          e.exports.includes(query) ||
          ref?.title === query ||
          ref?.parts.some(
            (p) =>
              p.name === query ||
              p.subParts.some((s) => p.name + "-" + s === query),
          )
        );
      });
      if (!matches.length)
        throw new Error("No exact mapping. Search by task instead.");
      return matches.map((e) => ({
        path: e.path,
        exports: e.exports,
        parts: references[e.path]?.parts,
        story: references[e.path]?.title,
        recipes: links(e.path),
      }));
    }
    case "get_composition": {
      const entry = component(query);
      return {
        ...entry,
        parts: references[entry.path]?.parts,
        recipes: links(entry.path),
      };
    }
    case "validate_usage":
      return (await import("./validate.js")).validateSource(query);
    case "audit_interface":
      return auditInterface(JSON.parse(query));
    default:
      throw new Error("Unknown tool " + name);
  }
}
