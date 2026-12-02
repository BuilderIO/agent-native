import { describe, expect, it } from "vitest";

import {
  anchorOnFrame,
  anchorOnLiveNode,
  indexFrameElements,
  recordPinCode,
} from "./frame-pins.js";

const at = (line: number, column = 4, file = "app/routes/home.tsx") => ({
  file,
  line,
  column,
});
const pin = (nodeId: string, location = at(12)) => ({
  nodeId,
  point: { xPct: 10, yPct: 20 },
  relativePoint: { xPct: 50, yPct: 50 },
  sourceAnchor: location,
});

describe("anchorOnFrame", () => {
  it("puts the pin on the frame's element from the same line and column", () => {
    const index = indexFrameElements({
      card: { anchor: at(12) },
      other: { anchor: at(30) },
    });
    expect(anchorOnFrame(pin("capture-1"), index)).toMatchObject({
      status: "on-frame",
      anchor: { nodeId: "card", relativePoint: { xPct: 50, yPct: 50 } },
    });
  });

  it("reports a pin whose code is on the page but not found, and ignores other pages' pins", () => {
    const index = indexFrameElements({ card: { anchor: at(12) } });
    expect(anchorOnFrame(pin("x", at(99)), index).status).toBe("missing");
    expect(anchorOnFrame(pin("x", at(12, 9)), index).status).toBe("missing");
    expect(
      anchorOnFrame(pin("x", at(12, 4, "app/routes/other.tsx")), index),
    ).toEqual({ status: "unrelated" });
    expect(
      anchorOnFrame({ nodeId: "x", point: { xPct: 1, yPct: 1 } }, index).status,
    ).toBe("unrelated");
  });

  it("won't guess between copies, even when the pin's element id coincides with one", () => {
    const shared = indexFrameElements({
      a: { anchor: at(12) },
      b: { anchor: at(12) },
    });
    expect(anchorOnFrame(pin("capture-1"), shared).status).toBe("missing");
    expect(anchorOnFrame(pin("b"), shared).status).toBe("missing");
    const repeated = indexFrameElements({ a: { anchor: at(12), copies: 3 } });
    expect(anchorOnFrame(pin("capture-1"), repeated).status).toBe("missing");
  });
});

describe("anchorOnLiveNode", () => {
  it("places a pin on the app's element for its line of code, and not without one", () => {
    const nodes = { "app/routes/home.tsx:12:4": "capture-live" };
    expect(anchorOnLiveNode(pin("card"), nodes)).toMatchObject({
      nodeId: "capture-live",
      relativePoint: { xPct: 50, yPct: 50 },
    });
    expect(anchorOnLiveNode(pin("card", at(99)), nodes)).toBeNull();
    expect(
      anchorOnLiveNode({ ...pin("card"), sourceAnchor: undefined }, nodes),
    ).toBeNull();
  });
});

describe("recordPinCode", () => {
  const elements = {
    card: { anchor: at(12) },
    row: { anchor: at(30), copies: 3 },
  };
  it("records a frame element's code location and the run it was captured after", () => {
    const { sourceAnchor, ...bare } = pin("card");
    expect(recordPinCode(bare as never, elements, "run-1")).toMatchObject({
      sourceAnchor: at(12),
      captureRunId: "run-1",
    });
  });

  it("leaves a pin on one of several copies without a location", () => {
    const { sourceAnchor, ...bare } = pin("row");
    expect(recordPinCode(bare as never, elements, "run-1")).not.toHaveProperty(
      "sourceAnchor",
    );
  });
});
