import { describe, expect, it } from "vitest";

import { anchorOnFrame } from "./frame-pins.js";

const at = (line: number) => ({ file: "app/routes/home.tsx", line, column: 4 });
const pin = (nodeId: string, line: number) => ({
  nodeId,
  point: { xPct: 10, yPct: 20 },
  relativePoint: { xPct: 50, yPct: 50 },
  sourceAnchor: at(line),
});

describe("anchorOnFrame", () => {
  it("puts the pin on the frame's element from the same line of code", () => {
    const elements = { card: { anchor: at(12) }, other: { anchor: at(30) } };
    expect(anchorOnFrame(pin("capture-1", 12), elements)).toMatchObject({
      nodeId: "card",
      relativePoint: { xPct: 50, yPct: 50 },
    });
  });

  it("skips a pin whose line isn't on the frame, or has no code location", () => {
    const elements = { card: { anchor: at(12) } };
    expect(anchorOnFrame(pin("capture-1", 99), elements)).toBeNull();
    expect(
      anchorOnFrame({ nodeId: "x", point: { xPct: 1, yPct: 1 } }, elements),
    ).toBeNull();
  });

  it("skips ambiguous copies unless the pin's own element is one of them", () => {
    const elements = { a: { anchor: at(12) }, b: { anchor: at(12) } };
    expect(anchorOnFrame(pin("capture-1", 12), elements)).toBeNull();
    expect(anchorOnFrame(pin("b", 12), elements)).toMatchObject({
      nodeId: "b",
    });
  });
});
