import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readTemplateScope } from "../../vitest.template-scope.js";
import { workspaceRoot as ROOT } from "../../vitest.workspace-root.js";

const scope = readTemplateScope();

const SCAFFOLD_DIR = path.join(ROOT, "packages/core/src/templates/default/app");
const CHAT_TEMPLATE_DIR = path.join(ROOT, "templates/chat/app");

function md5(content: string): string {
  return crypto.createHash("md5").update(content).digest("hex");
}

function readFile(dir: string, filename: string): string {
  return fs.readFileSync(path.join(dir, filename), "utf-8");
}

const SHELL_FILES: Array<[string, string]> = [
  [
    "entry.server.tsx",
    "uses app-local ServerRouter with core entry-server; must be identical",
  ],
  [
    "entry.client.tsx",
    "basename hydration from APP_BASE_PATH; must be identical",
  ],
];

describe("chat-shell sync guard", () => {
  it("keeps scaffold and chat shell files byte-identical", ({ skip }) => {
    scope.skipExcluded("chat", skip);
    const violations: string[] = [];

    for (const [filename] of SHELL_FILES) {
      const scaffoldContent = readFile(SCAFFOLD_DIR, filename);
      const chatContent = readFile(CHAT_TEMPLATE_DIR, filename);

      const scaffoldHash = md5(scaffoldContent);
      const chatHash = md5(chatContent);

      if (scaffoldHash !== chatHash) {
        violations.push(
          `${filename}: scaffold (packages/core/src/templates/default/app) and chat (templates/chat/app) differ.\n` +
            `  Update both to match or copy one to the other.`,
        );
      }
    }

    expect(
      violations,
      [
        "Scaffold/chat shell files have drifted.",
        "Copy the updated file to the other location to fix.",
        "",
        ...violations,
      ].join("\n"),
    ).toEqual([]);
  });

  it("keeps the custom design-system seam load-bearing in both starters", () => {
    const directories = scope.includes("chat")
      ? [SCAFFOLD_DIR, CHAT_TEMPLATE_DIR]
      : [SCAFFOLD_DIR];
    for (const directory of directories) {
      const designSystem = readFile(directory, "design-system.ts");
      const provider = readFile(
        directory,
        "components/ui/toolkit-provider.tsx",
      );
      const root = readFile(directory, "root.tsx");

      expect(designSystem).toContain("defineDesignSystem({})");
      expect(provider).toContain("designSystem={designSystem}");
      expect(root).toContain("<AppToolkitProvider>");
    }
  });
});
