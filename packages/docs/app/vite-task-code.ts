import type { Plugin } from "vite";

import { snippets } from "./components/store-site/task-snippets";

// Shiki's bundled Mermaid grammar leaves ER blocks as plain text.
const mermaidGuide = {
  name: "mermaid-guide",
  scopeName: "source.mermaid-guide",
  repository: {},
  patterns: [
    {
      name: "keyword.control",
      match:
        "\\b(flowchart|TD|sequenceDiagram|participant|autonumber|alt|else|end)\\b",
    },
    { name: "keyword.operator", match: "--?>>?" },
    { name: "entity.name.type", match: "\\b(Customer|Store|Payment)\\b" },
    { name: "string.quoted.double", match: '"[^"]*"' },
    { name: "keyword.control", match: "\\b(erDiagram|PK|FK|UK)\\b" },
    {
      name: "storage.type",
      match: "\\b(uuid|string|timestamp|boolean|int)\\b",
    },
    { name: "entity.name.type", match: "\\b[A-Z][A-Z_]+\\b" },
    { name: "keyword.operator", match: "[|o{}]+--[|o{}]+" },
  ],
};

export async function highlightTaskCode() {
  const { createHighlighter } = await import("shiki");
  const themes = {
    light: "github-light-default",
    dark: "github-dark-default",
  } as const;
  const highlighter = await createHighlighter({
    themes: Object.values(themes),
    langs: [
      mermaidGuide,
      "bash",
      "diff",
      "sql",
      "json",
      "typescript",
      "ini",
      "markdown",
    ],
  });
  try {
    return Object.fromEntries(
      Object.entries(snippets).map(([name, { lang, code }]) => [
        name,
        highlighter
          .codeToHtml(code, {
            lang:
              lang === "mermaid" || lang === "sequence"
                ? mermaidGuide.name
                : lang,
            themes,
            defaultColor: false,
          })
          .replace(
            />(\/[\w.-]+(?:\/[\w.-]+)+)(?=\s|<)/g,
            (_, path: string) => ">" + path.replaceAll("/", "/<wbr>"),
          ),
      ]),
    );
  } finally {
    highlighter.dispose();
  }
}

export function taskCodePlugin(): Plugin {
  const id = "virtual:task-code";
  return {
    name: "task-code",
    resolveId(source) {
      if (source === id) return "\0" + id;
    },
    async load(source) {
      if (source !== "\0" + id) return;
      return "export default " + JSON.stringify(await highlightTaskCode());
    },
  };
}
