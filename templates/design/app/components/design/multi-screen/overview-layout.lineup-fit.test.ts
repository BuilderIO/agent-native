import { describe, expect, it } from "vitest";

import { getLineupFitOrigin, getLineupFitScale } from "./overview-layout";

const EDITOR = { width: 1437, height: 780, insetLeft: 320, insetRight: 280 };

describe("getLineupFitScale", () => {
  it("fits one desktop frame to the width left between the side chrome", () => {
    const scale = getLineupFitScale({
      bounds: { width: 1440, height: 900 },
      viewport: EDITOR,
      scale: 0.6,
      minScale: 0.1,
    });
    expect(scale).toBeCloseTo((1437 - 320 - 280 - 180) / 1440, 6);
  });

  it("fits to the height when the frame is tall", () => {
    const scale = getLineupFitScale({
      bounds: { width: 390, height: 4000 },
      viewport: EDITOR,
      scale: 1,
      minScale: 0.1,
    });
    expect(scale).toBeCloseTo((780 - 96) / 4000, 6);
  });

  it("never zooms in past the current zoom", () => {
    const scale = getLineupFitScale({
      bounds: { width: 200, height: 200 },
      viewport: EDITOR,
      scale: 0.6,
      minScale: 0.1,
    });
    expect(scale).toBe(0.6);
  });

  it("stops at the minimum zoom", () => {
    const scale = getLineupFitScale({
      bounds: { width: 16384, height: 900 },
      viewport: EDITOR,
      scale: 1,
      minScale: 0.1,
    });
    expect(scale).toBe(0.1);
  });
});

describe("getLineupFitOrigin", () => {
  it("centres a frame that fits between the side chrome", () => {
    const origin = getLineupFitOrigin({
      bounds: { width: 1440, height: 900 },
      viewport: EDITOR,
      scale: 0.55,
      anchorOverflowTopLeft: true,
    });
    const visibleWidth = 1437 - 320 - 280;
    expect(origin.x).toBeCloseTo(320 + (visibleWidth - 792) / 2, 6);
    expect(origin.y).toBeCloseTo((780 - 495) / 2, 6);
  });

  it("anchors a single frame too big for the pane at its top-left corner", () => {
    const origin = getLineupFitOrigin({
      bounds: { width: 16384, height: 9000 },
      viewport: EDITOR,
      scale: 0.1,
      anchorOverflowTopLeft: true,
    });
    expect(origin.x).toBe(320);
    expect(origin.y).toBe(0);
  });

  it("keeps centring an overflowing lineup", () => {
    const origin = getLineupFitOrigin({
      bounds: { width: 16384, height: 900 },
      viewport: EDITOR,
      scale: 0.1,
      anchorOverflowTopLeft: false,
    });
    expect(origin.x).toBeCloseTo(320 + (837 - 1638.4) / 2, 6);
  });
});
