import { describe, expect, it } from "vitest";

import { normalizeAgentPanelParams } from "./_app.r.$recordingId";

describe("recording agent panel links in the Desktop host", () => {
  it("removes the hidden Agent panel while preserving other query state", () => {
    expect(
      normalizeAgentPanelParams(
        new URLSearchParams("panel=agent&t=5"),
        true,
      )?.toString(),
    ).toBe("t=5");
  });
});
