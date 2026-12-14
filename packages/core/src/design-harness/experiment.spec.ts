import { describe, expect, it } from "vitest";

import { experimentDirection } from "./experiment.js";

describe("Diverge direction", () => {
  it("returns six paragraphs that name no planning tool by default", () => {
    const paragraphs = experimentDirection().split("\n\n");
    expect(paragraphs).toHaveLength(6);
    expect(paragraphs[0]).toMatch(
      /^Experiment is on at full strength \(Diverge\)\./,
    );
    expect(paragraphs[3]).toMatch(/^Put the invention, the first gesture/);
    for (const paragraph of paragraphs) {
      expect(paragraph.trim().length).toBeGreaterThan(80);
    }
  });

  it("puts the host's planning call before the sentence that fills direction and outline", () => {
    const paragraphs = experimentDirection(
      "  Call plan-screen with experiment true.\n",
    ).split("\n\n");
    expect(paragraphs[3]).toMatch(
      /^Call plan-screen with experiment true\. Put the invention/,
    );
    expect(paragraphs.filter((p) => p.includes("plan-screen"))).toHaveLength(1);
    expect(experimentDirection("  ")).toBe(experimentDirection());
  });
});
