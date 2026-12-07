import {
  composeTransform3D,
  isTransform3DActive,
  parseTransform3DParts,
} from "@shared/canvas-math";
import { describe, expect, it } from "vitest";

import { deriveLockedAspectSize } from "./element-identity";
import {
  flipScale,
  mergeRotationValue,
  normalizeRotationDegrees,
  parseRotationValue,
  parseScaleValue,
} from "./transform-helpers";

describe("rotation", () => {
  it("normalizes any angle into (-180, 180] without negative zero", () => {
    expect(normalizeRotationDegrees(540)).toBe(180);
    expect(normalizeRotationDegrees(-540)).toBe(180);
    expect(normalizeRotationDegrees(-360)).toBe(0);
    expect(Object.is(normalizeRotationDegrees(-0), 0)).toBe(true);
    expect(normalizeRotationDegrees(Number.NaN)).toBe(0);
    expect(normalizeRotationDegrees(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it.each([
    ["rotate(30deg)", 30],
    ["rotate(0.5turn)", 180],
    ["rotate(1.5707963267948966rad)", 90],
    ["rotate(100grad)", 90],
    ["translateX(-50%) rotate(-45deg)", -45],
    ["none", 0],
    [undefined, 0],
  ])("reads %s as %s degrees", (transform, degrees) => {
    expect(parseRotationValue(transform as string | undefined)).toBeCloseTo(
      degrees,
    );
  });

  it("writes then reads back the same angle", () => {
    for (const angle of [-179.9, -90, -0.1, 0, 12.3, 90, 180]) {
      expect(parseRotationValue(mergeRotationValue("none", angle))).toBeCloseTo(
        normalizeRotationDegrees(angle),
      );
    }
  });

  it("replaces an existing rotation and keeps the rest of the transform", () => {
    expect(mergeRotationValue("translateX(-50%) rotate(10deg)", 40)).toBe(
      "translateX(-50%) rotate(40deg)",
    );
  });

  it("does not stack a rotation on top of a computed matrix that already rotates", () => {
    const matrix = "matrix(0.866025, 0.5, -0.5, 0.866025, 12, 8)";
    const merged = mergeRotationValue(matrix, 45);
    expect(parseRotationValue(merged)).toBeCloseTo(45);
    expect(merged).toContain("translate(12px, 8px)");
    expect(merged).not.toContain("matrix");
  });

  it("rotating by 90 from any start adds a quarter turn", () => {
    for (const start of [-170, -45, 0, 30, 100]) {
      const next = mergeRotationValue(
        `rotate(${start}deg)`,
        normalizeRotationDegrees(start + 90),
      );
      expect(parseRotationValue(next)).toBeCloseTo(
        normalizeRotationDegrees(start + 90),
      );
    }
  });
});

describe("flip", () => {
  it("negates one axis and returns to the original on a second flip", () => {
    expect(parseScaleValue(flipScale(undefined, "flipX"))).toEqual([-1, 1]);
    expect(
      parseScaleValue(flipScale(flipScale("2 3", "flipY"), "flipY")),
    ).toEqual([2, 3]);
  });

  it("reads percentage scale factors instead of resetting them to 1", () => {
    expect(parseScaleValue("50%")).toEqual([0.5, 0.5]);
    expect(flipScale("50% 200%", "flipX")).toBe("-0.5 2");
  });

  it("treats unreadable scale as identity", () => {
    expect(parseScaleValue("garbage")).toEqual([1, 1]);
  });
});

describe("3D rotation parts", () => {
  it("round-trips every part through compose and parse", () => {
    const parts = { rotateX: 15, rotateY: -25, rotateZ: 40, perspective: 800 };
    expect(
      parseTransform3DParts(composeTransform3D("translateX(10px)", parts)),
    ).toEqual(parts);
  });

  it("collapses to a plain rotate when no 3D part is active", () => {
    const parts = { rotateX: 0, rotateY: 0, rotateZ: 30, perspective: 0 };
    expect(composeTransform3D(undefined, parts)).toBe("rotate(30deg)");
    expect(isTransform3DActive(parts)).toBe(false);
  });

  it("refuses a matrix instead of reporting zeros", () => {
    expect(parseTransform3DParts("matrix(1,0,0,1,0,0)")).toBeNull();
    expect(parseTransform3DParts("rotate3d(1,1,0,30deg)")).toBeNull();
  });

  it("ignores non-finite parts and clears everything at zero", () => {
    expect(
      composeTransform3D("rotate(10deg)", {
        rotateX: Number.NaN,
        rotateY: Number.POSITIVE_INFINITY,
        rotateZ: 0,
        perspective: -5,
      }),
    ).toBe("none");
  });
});

describe("deriveLockedAspectSize", () => {
  it("scales with the ratio and rounds", () => {
    expect(deriveLockedAspectSize("width", 300, 1.5)).toBe(200);
    expect(deriveLockedAspectSize("height", 200, 1.5)).toBe(300);
    expect(deriveLockedAspectSize("width", 101, 3)).toBe(34);
  });

  it("never collapses a positive size to zero", () => {
    expect(deriveLockedAspectSize("width", 1, 10)).toBe(1);
    expect(deriveLockedAspectSize("height", 1, 0.1)).toBe(1);
  });
});
