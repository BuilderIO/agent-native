import { describe, expect, it } from "vitest";

import {
  accumulateZoomFactor,
  clampZoomFactor,
  MAX_ZOOM_FACTOR_PER_FRAME,
  MOUSE_WHEEL_NOTCH_PX,
  panAfterSurfaceLeftShift,
  panAfterWindowResize,
  resolveExternalZoomAnchor,
  resolveZoomGestureDevice,
  ZOOM_STEP_PER_NOTCH,
  zoomFactorForWheelDelta,
} from "./zoom-gesture";

describe("zoomFactorForWheelDelta", () => {
  it("zooms one mouse notch by exactly one configured step", () => {
    expect(zoomFactorForWheelDelta(-MOUSE_WHEEL_NOTCH_PX, false)).toBeCloseTo(
      ZOOM_STEP_PER_NOTCH,
      6,
    );
    expect(zoomFactorForWheelDelta(MOUSE_WHEEL_NOTCH_PX, false)).toBeCloseTo(
      1 / ZOOM_STEP_PER_NOTCH,
      6,
    );
  });

  it("is nowhere near the old 2.72x-per-notch behavior", () => {
    expect(zoomFactorForWheelDelta(-100, false)).toBeLessThan(1.2);
  });

  it("accumulates pinch deltas independently of frame rate", () => {
    const oneTick = zoomFactorForWheelDelta(-60, true);
    const tenTicks = zoomFactorForWheelDelta(-6 * 10, true);
    expect(tenTicks).toBeCloseTo(oneTick, 10);
  });

  it("is symmetric: equal-and-opposite deltas round trip to 1", () => {
    const inFactor = zoomFactorForWheelDelta(-40, true);
    const outFactor = zoomFactorForWheelDelta(40, true);
    expect(inFactor * outFactor).toBeCloseTo(1, 10);
  });

  it("returns a no-op factor for zero and non-finite deltas", () => {
    expect(zoomFactorForWheelDelta(0, true)).toBe(1);
    expect(zoomFactorForWheelDelta(Number.NaN, false)).toBe(1);
  });
});

describe("clampZoomFactor", () => {
  it("bounds a runaway factor symmetrically", () => {
    expect(clampZoomFactor(100)).toBe(MAX_ZOOM_FACTOR_PER_FRAME);
    expect(clampZoomFactor(0.001)).toBeCloseTo(
      1 / MAX_ZOOM_FACTOR_PER_FRAME,
      10,
    );
  });

  it("leaves in-range factors untouched", () => {
    expect(clampZoomFactor(1.1)).toBe(1.1);
  });

  it("refuses degenerate factors rather than producing zero zoom", () => {
    expect(clampZoomFactor(0)).toBe(1);
    expect(clampZoomFactor(-2)).toBe(1);
    expect(clampZoomFactor(Number.NaN)).toBe(1);
  });
});

describe("accumulateZoomFactor", () => {
  it("caps a single frame's change even for an absurd accumulated delta", () => {
    const factor = clampZoomFactor(accumulateZoomFactor(1, 800, false));
    expect(factor).toBeCloseTo(1 / MAX_ZOOM_FACTOR_PER_FRAME, 10);
    expect(factor).toBeGreaterThan(0);
  });

  it("keeps an ordinary notch below the cap", () => {
    expect(clampZoomFactor(accumulateZoomFactor(1, -100, false))).toBeCloseTo(
      ZOOM_STEP_PER_NOTCH,
      6,
    );
  });

  it("matches a same-curve delta sum, so per-event folding is lossless", () => {
    const summed = zoomFactorForWheelDelta(-30, true);
    const folded = accumulateZoomFactor(
      accumulateZoomFactor(1, -10, true),
      -20,
      true,
    );
    expect(folded).toBeCloseTo(summed, 10);
  });

  it("keeps both curves' travel when one frame catches a pinch and a notch", () => {
    const folded = accumulateZoomFactor(
      accumulateZoomFactor(1, -10, true),
      -100,
      false,
    );
    expect(folded).toBeCloseTo(
      zoomFactorForWheelDelta(-10, true) * zoomFactorForWheelDelta(-100, false),
      10,
    );
  });

  it("recovers from a degenerate accumulator instead of zeroing the frame", () => {
    expect(accumulateZoomFactor(0, -100, false)).toBeCloseTo(
      ZOOM_STEP_PER_NOTCH,
      6,
    );
    expect(accumulateZoomFactor(Number.NaN, -100, false)).toBeCloseTo(
      ZOOM_STEP_PER_NOTCH,
      6,
    );
  });

  it("moves one real mouse notch by a configured step on every platform", () => {
    const notches = [
      { deltaY: -66.7, ctrlKey: true, metaKey: false },
      { deltaY: -240, ctrlKey: true, metaKey: false },
      { deltaY: -120, ctrlKey: false, metaKey: true },
    ];
    for (const notch of notches) {
      const device = resolveZoomGestureDevice({
        deltaY: notch.deltaY,
        deltaMode: 0,
        ctrlKey: notch.ctrlKey,
        metaKey: notch.metaKey,
        atMs: 0,
        previous: null,
      });
      const factor = clampZoomFactor(
        accumulateZoomFactor(1, notch.deltaY, device.pinch),
      );
      expect(factor).toBeGreaterThan(1);
      expect(factor).toBeLessThanOrEqual(
        Math.pow(ZOOM_STEP_PER_NOTCH, 240 / MOUSE_WHEEL_NOTCH_PX),
      );
    }
  });
});

describe("resolveExternalZoomAnchor", () => {
  const surfaceSize = { width: 800, height: 600 };

  it("holds the frame centre while it is on screen", () => {
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: 320, y: 240 },
        surfaceSize,
      }),
    ).toEqual({ x: 320, y: 240 });
  });

  it("falls back to the viewport centre when the frame centre is below the fold", () => {
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: 400, y: 3200 },
        surfaceSize,
      }),
    ).toEqual({ x: 400, y: 300 });
  });

  it("falls back for a centre above or left of the viewport too", () => {
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: 400, y: -50 },
        surfaceSize,
      }),
    ).toEqual({ x: 400, y: 300 });
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: -10, y: 300 },
        surfaceSize,
      }),
    ).toEqual({ x: 400, y: 300 });
  });

  it("uses the viewport centre when there is no reference frame", () => {
    expect(
      resolveExternalZoomAnchor({ frameCenter: null, surfaceSize }),
    ).toEqual({ x: 400, y: 300 });
  });

  it("treats the viewport edges as on screen", () => {
    expect(
      resolveExternalZoomAnchor({ frameCenter: { x: 0, y: 600 }, surfaceSize }),
    ).toEqual({ x: 0, y: 600 });
  });

  it("does not trust a non-finite or unmeasured surface", () => {
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: Number.NaN, y: 10 },
        surfaceSize,
      }),
    ).toEqual({ x: 400, y: 300 });
    expect(
      resolveExternalZoomAnchor({
        frameCenter: { x: 10, y: 10 },
        surfaceSize: { width: 0, height: 0 },
      }),
    ).toEqual({ x: 0, y: 0 });
  });
});

describe("panAfterSurfaceLeftShift", () => {
  it("shifts pan.x opposite the surface left-edge delta", () => {
    expect(panAfterSurfaceLeftShift({ x: 100, y: 40 }, 280)).toEqual({
      x: -180,
      y: 40,
    });
    expect(panAfterSurfaceLeftShift({ x: 100, y: 40 }, -280)).toEqual({
      x: 380,
      y: 40,
    });
  });

  it("is a no-op for a zero or non-finite delta", () => {
    const pan = { x: 12, y: 34 };
    expect(panAfterSurfaceLeftShift(pan, 0)).toBe(pan);
    expect(panAfterSurfaceLeftShift(pan, Number.NaN)).toBe(pan);
  });
});

describe("panAfterWindowResize", () => {
  it("keeps the point at the centre of the view centred", () => {
    const desktop = { width: 1440, height: 900 };
    const phone = { width: 390, height: 844 };
    const narrow = panAfterWindowResize({ x: 500, y: 40 }, desktop, phone);
    expect(narrow).toEqual({ x: -25, y: 12 });
    expect(panAfterWindowResize(narrow, phone, desktop)).toEqual({
      x: 500,
      y: 40,
    });
  });

  it("is a no-op for an unchanged or unmeasured surface", () => {
    const pan = { x: 12, y: 34 };
    const size = { width: 800, height: 600 };
    expect(panAfterWindowResize(pan, size, size)).toBe(pan);
    expect(panAfterWindowResize(pan, { width: 0, height: 0 }, size)).toBe(pan);
    expect(panAfterWindowResize(pan, size, { width: 0, height: 0 })).toBe(pan);
  });
});
