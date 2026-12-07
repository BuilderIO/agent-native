import { describe, expect, it } from "vitest";

import { overlayParts } from "./overlay-parts";

const overlay = {
  showsBubble: false,
  recordingShowsBubble: false,
  agentTake: false,
};

describe("overlayParts", () => {
  it("shows the toolbar over a person's recording", () => {
    expect(overlayParts({ ...overlay, phase: "recording" })).toEqual([
      "toolbar",
    ]);
    expect(
      overlayParts({ ...overlay, phase: "paused", recordingShowsBubble: true }),
    ).toEqual(["bubble", "toolbar"]);
  });

  it("keeps the toolbar out of the page an agent take records", () => {
    expect(
      overlayParts({ ...overlay, phase: "recording", agentTake: true }),
    ).toEqual([]);
    expect(
      overlayParts({
        ...overlay,
        phase: "recording",
        agentTake: true,
        recordingShowsBubble: true,
      }),
    ).toEqual(["bubble"]);
  });

  it("keeps an agent take's countdown and saving view, which come before and after it records", () => {
    expect(
      overlayParts({ ...overlay, phase: "countdown", agentTake: true }),
    ).toEqual(["countdown"]);
    expect(
      overlayParts({ ...overlay, phase: "saving", agentTake: true }),
    ).toEqual(["saving"]);
    expect(
      overlayParts({ ...overlay, phase: "idle", agentTake: true }),
    ).toEqual([]);
  });
});
