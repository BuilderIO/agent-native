import {
  mkdirSync,
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { PARTS } from "@agent-native/design-system/catalog";
import ts from "typescript";

import pkg from "../package.json" with { type: "json" };
import type { DesignSystemModule } from "../src/discovery.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
export function recipes(names: Set<string>) {
  return readdirSync(path.join(root, "recipes"))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => {
      const id = file.slice(0, -4);
      const source = read("recipes/" + file);
      const task = source.match(/\/\*\* (.+) \*\//)?.[1];
      const modules = [
        ...new Set(
          ts
            .preProcessFile(source)
            .importedFiles.map((i) => i.fileName)
            .filter((name) => name !== "react"),
        ),
      ];
      if (
        !task ||
        !modules.length ||
        modules.some(
          (m) =>
            !m.startsWith(pkg.name + "/") ||
            !names.has(m.slice(pkg.name.length + 1)),
        )
      )
        throw new Error("Invalid standalone recipe " + file);
      return {
        id,
        task,
        file: "recipes/" + file,
        modules,
        story: "patterns-editor-recipes--" + id,
      };
    });
}

export function reference(name: string) {
  const parts = PARTS.filter(
    (p) =>
      p.status === "built" &&
      p.toolkit === "@agent-native/toolkit/ui/base-ui/" + name,
  ).map(({ name, subParts, baseUi, props, cssInputs }) => ({
    name,
    subParts,
    baseUi,
    props,
    cssInputs,
  }));
  for (const dir of ["components", "patterns", "foundations", "typography"]) {
    const base = "../toolkit/dev/stories/" + dir + "/" + name;
    if (existsSync(path.join(root, base + ".mdx"))) {
      const title = read(base + ".mdx").match(/<Meta title="([^"]+)"/)?.[1];
      return { parts, title };
    }
    if (!existsSync(path.join(root, base + ".stories.tsx"))) continue;
    const title = read(base + ".stories.tsx").match(
      /^\s*title:\s*["']([^"']+\/[^"']+)["']/m,
    )?.[1];
    const guide = existsSync(path.join(root, base + ".docs.md"))
      ? read(base + ".docs.md").replaceAll(
          "@agent-native/toolkit/ui/base-ui/",
          pkg.name + "/",
        )
      : undefined;
    return { parts, title, guide };
  }
  return { parts };
}

export function docs(
  entries: DesignSystemModule[],
  out: string,
  examples: {
    id: string;
    task: string;
    file: string;
    modules: string[];
    story?: string;
  }[],
) {
  const index = [
    "# Agent Native Design System for React " + pkg.version,
    "",
    "> Standalone editor components built on Base UI. The linked files describe this release.",
    "",
    "## Start here",
    "",
    "- [Coding skill](./SKILL.md)",
    "- [Machine-readable catalog](./manifest.json)",
    "- [Complete reference](./llms-full.txt)",
    "",
    "## Components",
    "",
  ];
  const dir = path.join(out, "components");
  mkdirSync(dir, { recursive: true });
  const refs: Record<
    string,
    ReturnType<typeof reference> & { definedTypes: string[] }
  > = {};
  const skill = read("skills/agent-native-design-system/SKILL.md");
  writeFileSync(path.join(out, "SKILL.md"), skill);
  mkdirSync(path.join(out, "examples"), { recursive: true });
  const full = [index[0], skill];
  for (const entry of entries) {
    const id = entry.path.slice(pkg.name.length + 1);
    const ref = reference(id);
    const guide =
      ref.guide ??
      (existsSync(path.join(root, "guides", id + ".md"))
        ? read("guides/" + id + ".md")
        : undefined);
    if (!ref.title) throw new Error("Missing Storybook reference for " + id);
    const example = guide?.match(/```(?:tsx?)\n([\s\S]*?)```/)?.[1];
    if (!guide || !example?.trim())
      throw new Error("Missing usage example for " + id);
    const title = ref.title.split("/").at(-1) ?? id;
    writeFileSync(path.join(out, "examples", id + ".tsx"), example);
    const filename = path.join(out, "ui/base-ui", id + ".d.ts");
    const declarations = ts.createSourceFile(
      filename,
      readFileSync(filename, "utf8"),
      ts.ScriptTarget.Latest,
    );
    const definedTypes = declarations.statements.flatMap((node) =>
      (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) &&
      entry.types.includes(node.name.text)
        ? [node.name.text]
        : [],
    );
    refs[entry.path] = { ...ref, guide, definedTypes };
    const related = entry.related
      .map((n) => "[" + n + "](./" + n + ".md)")
      .join(", ");
    const lines = [
      "# " + title,
      entry.purpose,
      "\u0060" + entry.path + "\u0060 · " + pkg.version,
      "## Usage",
      guide.replace(/^# .+\n+/, "").trim(),
      "## Choosing this component",
      "**Use when** — " + entry.useWhen,
      "**Consider an alternative** — " + entry.avoidWhen,
      related && "Related controls — " + related,
      entry.composition && "## Composition",
      entry.composition,
      entry.host && "## Application state",
      entry.host,
      entry.accessibility && "## Accessibility",
      entry.accessibility,
    ];
    for (const part of ref.parts) {
      if (!part.props || !Object.keys(part.props).length) continue;
      lines.push(
        "## " + part.name + " appearance",
        [
          "| Property | Values | Default | Purpose |",
          "| --- | --- | --- | --- |",
          ...Object.entries(part.props).map(([key, prop]) =>
            [
              "",
              "`" + key + "`",
              "values" in prop && Array.isArray(prop.values)
                ? prop.values.join(", ")
                : prop.type,
              String("default" in prop ? (prop.default ?? "—") : "—"),
              prop.description.replaceAll("|", "&#124;"),
              "",
            ]
              .join(" | ")
              .trim(),
          ),
        ].join("\n"),
      );
    }
    const matches = examples.filter((r) => r.modules.includes(entry.path));
    if (matches.length)
      lines.push(
        "## Working examples",
        matches
          .map((r) => "- [" + r.task + "](../recipes/" + r.id + ".tsx)")
          .join("\n"),
      );
    lines.push(
      "## Public API",
      "[Standalone TSX example](../examples/" + id + ".tsx)",
      "[TypeScript declarations](../ui/base-ui/" + id + ".d.ts)",
      entry.exports.map((n) => "`" + n + "`").join(", "),
      entry.types.length ? "### Types" : undefined,
      entry.types.map((n) => "`" + n + "`").join(", "),
    );
    const body = lines.filter(Boolean).join("\n\n") + "\n";
    writeFileSync(
      path.join(dir, id + ".md"),
      body.replaceAll("](?path=", "](../?path="),
    );
    full.push(
      body.replaceAll("](./", "](./components/").replaceAll("](../", "](./"),
    );
    index.push(
      "- [" + title + "](./components/" + id + ".md) — " + entry.purpose,
    );
  }
  index.push("", "## Editor recipes", "");
  mkdirSync(path.join(out, "recipes"), { recursive: true });
  for (const r of examples) {
    const source = read(r.file);
    writeFileSync(path.join(out, "recipes", r.id + ".tsx"), source);
    index.push("- [" + r.task + "](./recipes/" + r.id + ".tsx)");
    full.push(
      "## " + r.task,
      "\u0060\u0060\u0060tsx\n" + source + "\n\u0060\u0060\u0060",
    );
  }
  writeFileSync(path.join(out, "llms.txt"), index.join("\n") + "\n");
  const routes = Object.entries(refs).map(([source, r]) => ({
    id: source.slice(pkg.name.length + 1),
    title: r.title,
    recipes: examples
      .filter((ex) => ex.story && ex.modules.includes(source))
      .map(({ story, task }) => ({ story, task })),
  }));
  writeFileSync(path.join(out, "routes.json"), JSON.stringify(routes));
  writeFileSync(path.join(out, "references.json"), JSON.stringify(refs));
  writeFileSync(path.join(out, "llms-full.txt"), full.join("\n\n") + "\n");
}
