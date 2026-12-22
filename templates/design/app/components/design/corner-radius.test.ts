import { describe, expect, it } from "vitest";

import {
  circularCornerRadius,
  cornerRadiusFromDrag,
  inwardDiagonalStep,
  reachesFullCornerRadius,
} from "./corner-radius";

const identity = { a: 1, b: 0, c: 0, d: 1 };
const inward = { x: 1, y: 1 };

describe("corner radius", () => {
  it("turns a drag on either axis into one circular radius", () => {
    const limit = { x: 412, y: 228 };
    const drag = (x: number, y: number) =>
      inwardDiagonalStep({ x, y }, inward, identity);
    expect(cornerRadiusFromDrag({ x: 0, y: 0 }, drag(30, 30), limit)).toBe(30);
    expect(cornerRadiusFromDrag({ x: 0, y: 0 }, drag(60, 0), limit)).toBe(30);
    expect(cornerRadiusFromDrag({ x: 10, y: 10 }, drag(-40, -40), limit)).toBe(
      0,
    );
  });

  it("caps at the shorter side's half, never each axis at its own", () => {
    expect(cornerRadiusFromDrag({ x: 0, y: 0 }, 900, { x: 412, y: 228 })).toBe(
      228,
    );
  });

  it("follows the pointer along the corner's on-screen diagonal through a stretched ancestor", () => {
    const stretched = { a: 2, b: 0, c: 0, d: 1 };
    expect(inwardDiagonalStep({ x: 10, y: 0 }, inward, stretched)).toBe(8);
    expect(inwardDiagonalStep({ x: 0, y: 10 }, inward, stretched)).toBe(2);
  });

  it("reads an elliptical corner as the radius it can draw circularly", () => {
    expect(circularCornerRadius({ x: 357.5, y: 268 })).toBe(268);
  });

  it("treats half the shorter side as fully rounded", () => {
    expect(reachesFullCornerRadius(228, 824, 456)).toBe(true);
    expect(reachesFullCornerRadius(227, 824, 456)).toBe(false);
  });
});
