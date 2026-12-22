import { describe, expect, it } from "vitest";

import { isDirectPillClick, isInsideRect } from "./pill-interaction";

describe("isInsideRect", () => {
  const rect = { x: 442, y: 280, width: 38, height: 60 };

  it.each([
    [442, 280, true],
    [480, 340, true],
    [460, 310, true],
    [441, 310, false],
    [460, 341, false],
  ])("finds whether (%i, %i) is inside", (x, y, inside) => {
    expect(isInsideRect(rect, x, y)).toBe(inside);
  });

  it("contains nothing without a rectangle", () => {
    expect(isInsideRect(null, 460, 310)).toBe(false);
  });
});

describe("isDirectPillClick", () => {
  it("accepts a stationary click and normal pointer jitter", () => {
    expect(isDirectPillClick({ x: 240, y: 180 }, { x: 240, y: 180 })).toBe(
      true,
    );
    expect(isDirectPillClick({ x: 240, y: 180 }, { x: 243, y: 184 })).toBe(
      true,
    );
  });

  it("rejects a drag before the click event arrives", () => {
    expect(isDirectPillClick({ x: 240, y: 180 }, { x: 246, y: 180 })).toBe(
      false,
    );
    expect(isDirectPillClick({ x: 240, y: 180 }, { x: 320, y: 260 })).toBe(
      false,
    );
  });

  it("fails closed when no matching press was recorded", () => {
    expect(isDirectPillClick(null, { x: 240, y: 180 })).toBe(false);
  });
});
