import { describe, expect, it } from "vitest";

import type { CapturedElement } from "./app-frames.js";
import { livePatchesFor } from "./live-patch.js";
import type { PendingChange } from "./pending-changes.js";

const anchor = { file: "src/Card.tsx", line: 4, column: 2 };

const elements: Record<string, CapturedElement> = {
  a: { anchor, text: "First" },
  b: { anchor, text: "Second" },
  c: { anchor: { file: "src/Other.tsx", line: 1, column: 1 } },
};

function change(overrides: Partial<PendingChange>): PendingChange {
  return {
    frameId: "frame-1",
    nodeId: "a",
    anchor,
    property: "color",
    before: "red",
    after: "blue",
    scope: "all-copies",
    ...overrides,
  };
}

describe("livePatchesFor", () => {
  it("sends CSS changes on on-page frames only, and skips text and variant", () => {
    const patches = livePatchesFor({
      changes: [
        change({ property: "text", after: "Hi" }),
        change({ property: "variant", after: "primary" }),
        change({ frameId: "frame-2" }),
        change({}),
      ],
      elementsByFrame: { "frame-1": elements, "frame-2": elements },
      framesOnPage: new Set(["frame-1"]),
      stateOf: () => "queued",
    });
    expect(patches.map((patch) => patch.id)).toEqual([
      "frame-1:a:color",
      "frame-1:b:color",
    ]);
  });

  it("expands an all-copies change to each copy with its own text, and targets one copy otherwise", () => {
    const [first, second] = livePatchesFor({
      changes: [change({})],
      elementsByFrame: { "frame-1": elements },
      framesOnPage: new Set(["frame-1"]),
      stateOf: () => "queued",
    });
    expect(first).toMatchObject({
      nodeIds: ["a"],
      text: "First",
      value: "blue",
    });
    expect(second).toMatchObject({ nodeIds: ["b"], text: "Second" });

    const single = livePatchesFor({
      changes: [change({ scope: { copyIndex: 1 }, nodeId: "b" })],
      elementsByFrame: { "frame-1": elements },
      framesOnPage: new Set(["frame-1"]),
      stateOf: () => "queued",
    });
    expect(single.map((patch) => patch.nodeIds)).toEqual([["b"]]);
  });

  it("takes each patch's state from stateOf", () => {
    const [patch] = livePatchesFor({
      changes: [change({ scope: { copyIndex: 0 } })],
      elementsByFrame: { "frame-1": elements },
      framesOnPage: new Set(["frame-1"]),
      stateOf: () => "building",
    });
    expect(patch).toMatchObject({ state: "building" });
  });
});
