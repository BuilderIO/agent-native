import { describe, expect, it } from "vitest";

import {
  anchorLineupPanOnContent,
  getLineupFitOrigin,
  getLineupFitScale,
  SURFACE_PADDING,
} from "./overview-layout";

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

describe("anchorLineupPanOnContent", () => {
  const frames = Array.from({ length: 20 }, (_, i) => ({
    geometry: {
      x: (i % 5) * 1680,
      y: Math.floor(i / 5) * 9667,
      width: 1440,
      height: 1000,
    },
  }));
  const viewport = { width: 1280, height: 720, insetLeft: 0, insetRight: 0 };
  const scale = 0.1;
  const visibleFrames = (pan: { x: number; y: number }) =>
    frames.filter(({ geometry: g }) => {
      const left = pan.x + (SURFACE_PADDING + g.x) * scale;
      const top = pan.y + (SURFACE_PADDING + g.y) * scale;
      return (
        left < viewport.width &&
        left + g.width * scale > 0 &&
        top < viewport.height &&
        top + g.height * scale > 0
      );
    });

  const centredPan = (atScale: number) => {
    const origin = getLineupFitOrigin({
      bounds: { width: 8160, height: 30_000 },
      viewport,
      scale: atScale,
      anchorOverflowTopLeft: false,
    });
    return {
      x: origin.x - SURFACE_PADDING * atScale,
      y: origin.y - SURFACE_PADDING * atScale,
    };
  };

  it("moves a camera centred on a gap down to the top row, keeping a board that fits across centred", () => {
    const centred = centredPan(scale);
    expect(visibleFrames(centred)).toHaveLength(0);
    const pan = anchorLineupPanOnContent({
      pan: centred,
      scale,
      viewport,
      frames,
    });
    expect(visibleFrames(pan).length).toBeGreaterThan(0);
    expect(pan.x).toBe(centred.x);
    expect(pan.y).toBeCloseTo(48 - SURFACE_PADDING * scale, 6);
  });

  it("also moves sideways when the top row is off to the side", () => {
    const corners = [
      { geometry: { x: 0, y: 0, width: 1440, height: 1000 } },
      { geometry: { x: 6720, y: 29_000, width: 1440, height: 1000 } },
    ];
    const centred = centredPan(1);
    const pan = anchorLineupPanOnContent({
      pan: centred,
      scale: 1,
      viewport,
      frames: corners,
    });
    expect(pan.x).toBeCloseTo(90 - SURFACE_PADDING, 6);
    expect(pan.y).toBeCloseTo(48 - SURFACE_PADDING, 6);
  });

  it("leaves a camera that already shows a frame alone", () => {
    const pan = { x: 10, y: 20 };
    expect(anchorLineupPanOnContent({ pan, scale, viewport, frames })).toBe(
      pan,
    );
  });
});
