import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAgentChatPlugin: vi.fn((options: unknown) => ({ options })),
}));

vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  createAgentChatPlugin: mocks.createAgentChatPlugin,
}));

vi.mock("../../.generated/actions-registry.js", () => ({ default: {} }));

import agentChatPlugin from "./agent-chat.js";

describe("Design raster model routing guidance", () => {
  it("reserves Arrow's SVG output for explicit editable-vector requests", () => {
    expect(agentChatPlugin).toBeDefined();
    expect(mocks.createAgentChatPlugin).toHaveBeenCalledTimes(1);
    const options = mocks.createAgentChatPlugin.mock.calls[0]?.[0] as {
      systemPrompt?: string;
    };
    expect(options.systemPrompt).toContain(
      "Nano Banana or OpenAI Image raster model",
    );
    expect(options.systemPrompt).toContain("Arrow models return editable SVG");
    expect(options.systemPrompt).toContain(
      "explicitly call for editable vector art",
    );
  });
});
