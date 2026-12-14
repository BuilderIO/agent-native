import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const agentChatSource = readFileSync(
  new URL("./agent-chat.ts", import.meta.url),
  "utf8",
);
const authoringReference = readFileSync(
  new URL(
    "../../.agents/skills/design-generation/references/authoring.md",
    import.meta.url,
  ),
  "utf8",
);

describe("Design raster model routing guidance", () => {
  it.each([
    ["runtime prompt", agentChatSource],
    ["authoring reference", authoringReference],
  ])(
    "reserves Arrow SVG models for explicit vector requests in the %s",
    (_surface, guidance) => {
      const normalized = guidance.replace(/\s+/g, " ");
      expect(normalized).toContain("Nano Banana or OpenAI Image raster model");
      expect(normalized).toContain("Arrow models return editable SVG");
      expect(normalized).toContain("explicitly call for editable vector art");
    },
  );
});
