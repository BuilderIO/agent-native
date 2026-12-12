import { describe, expect, it } from "vitest";

import { askAgentSubmitContext } from "../app/pages/design-editor/commands/ask-agent-submit";
import { findImageModel, modelSupportsRatio } from "./image-generation";

describe("image generation catalog", () => {
  it("reports a model that cannot render the ratio", () => {
    const gif = findImageModel("openai-2-6-gif");
    expect(gif && modelSupportsRatio(gif, "16:9")).toBe(false);
  });

  it("tells the agent exactly which models and ratio to use", () => {
    const context = askAgentSubmitContext(
      { designId: "d1", designTitle: "T", activeFile: undefined, layers: [] },
      "",
      { model: "nano-banana-pro", aspectRatio: "9:16" },
    );
    expect(context).toContain('["nano-banana-pro"]');
    expect(context).toContain('aspectRatio "9:16"');
  });
});
