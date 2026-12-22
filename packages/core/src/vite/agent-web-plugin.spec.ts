import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { build } from "vite";
import { expect, it } from "vitest";

import { createAgentWebVitePlugin } from "./agent-web-plugin.js";

it("publishes a curated llms.txt alongside the complete site in a Vite build", async ({
  onTestFinished,
}) => {
  const root = mkdtempSync(join(tmpdir(), "agent-web-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, "index.html"), "<title>Example</title>");

  await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [
      createAgentWebVitePlugin({
        siteName: "Example",
        siteUrl: "https://example.com",
        pages: () => [
          { path: "/apps/", title: "Apps", markdown: "App directory" },
          {
            path: "/guide/",
            title: "Guide",
            markdown: "Workflow instructions",
          },
        ],
        llmsTxtPages: (pages) => pages.filter((page) => page.path === "/apps/"),
      }),
    ],
  });

  const read = (file: string) => readFileSync(join(root, "dist", file), "utf8");
  const directory = read("llms.txt");
  expect(directory).toContain("https://example.com/apps/");
  expect(directory).not.toContain("https://example.com/guide/");
  expect(read("llms-full.txt")).toContain("Workflow instructions");
  expect(read("guide.md")).toContain("Workflow instructions");
  expect(read("sitemap.xml")).toContain("https://example.com/guide/");
});
