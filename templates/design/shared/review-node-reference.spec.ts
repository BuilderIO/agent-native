import { describe, expect, it } from "vitest";

import { reviewNodeReference } from "./review-node-reference";

const anchor = {
  nodeId: "hero-title",
  point: { xPct: 12, yPct: 34 },
  relativePoint: { xPct: 50, yPct: 50 },
};

describe("reviewNodeReference", () => {
  it("exposes the node id, name, type and screen of a node-anchored thread", () => {
    expect(
      reviewNodeReference({
        targetId: "screen-1",
        anchor,
        metadata: { layerName: "Hero title", tagName: "h1" },
      }),
    ).toEqual({
      targetNodeId: "hero-title",
      nodeName: "Hero title",
      nodeType: "h1",
      screenId: "screen-1",
      lastKnownPoint: { xPct: 12, yPct: 34 },
      nodeStatus: "unknown",
    });
  });

  it("reports no node for a thread dropped on empty canvas", () => {
    expect(
      reviewNodeReference({
        targetId: "screen-1",
        anchor: { point: { xPct: 5, yPct: 6 } },
      }),
    ).toMatchObject({ targetNodeId: null, nodeStatus: "unknown" });
  });

  it("keeps a missing node distinct from an unreadable one", () => {
    expect(reviewNodeReference({ anchor }, "missing").nodeStatus).toBe(
      "missing",
    );
    expect(reviewNodeReference({ anchor }).nodeStatus).toBe("unknown");
  });

  it("falls back to the resolved node's name and type", () => {
    expect(
      reviewNodeReference({ anchor }, "present", {
        name: "Welcome",
        type: "h1",
      }),
    ).toMatchObject({ nodeName: "Welcome", nodeType: "h1" });
  });

  it("survives a malformed anchor", () => {
    expect(reviewNodeReference({ anchor: "nope" })).toMatchObject({
      targetNodeId: null,
      lastKnownPoint: null,
    });
  });
});
