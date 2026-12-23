// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";

import { coreComposerAdapters } from "./runtime-adapters.js";

it("matches document hosts only for enabled integration presets", () => {
  vi.stubGlobal("__AGENT_NATIVE_MCP_INTEGRATIONS_CONFIG__", {
    defaults: { include: ["notion", "stripe"], exclude: ["stripe"] },
    custom: false,
  });
  try {
    const presets =
      coreComposerAdapters.resources?.getIntegrationPromptPresets?.();
    expect(presets?.map((preset) => preset.name)).toEqual(["Notion"]);
    const notion = presets?.at(0);
    expect(notion?.matchesHostname?.("team.notion.site")).toBe(true);
    expect(notion?.matchesHostname?.("WWW.NOTION.SO")).toBe(true);
    expect(notion?.matchesHostname?.("notion.so.example.test")).toBe(false);
    expect(notion?.matchesHostname?.("notnotion.so")).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
