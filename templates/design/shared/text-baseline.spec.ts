import { describe, expect, it } from "vitest";

import {
  groupTextLineRects,
  resolveLineHeightPx,
  textBaselines,
} from "./text-baseline";

describe("resolveLineHeightPx", () => {
  it("resolves unitless, percent, px and normal", () => {
    expect(resolveLineHeightPx("1.5", 40, null)).toBe(60);
    expect(resolveLineHeightPx("120%", 48, null)).toBeCloseTo(57.6);
    expect(resolveLineHeightPx("18px", 48, null)).toBe(18);
    expect(resolveLineHeightPx("normal", 32, 38.7)).toBe(38.7);
  });

  it("does not invent a value for normal without a measurement", () => {
    expect(resolveLineHeightPx("normal", 32, null)).toBeNull();
    expect(resolveLineHeightPx("", 32, 30)).toBeNull();
  });
});

describe("textBaselines", () => {
  const rect = (top: number, bottom: number, left = 0, right = 100) => ({
    top,
    bottom,
    left,
    right,
  });

  it("puts the baseline ascent below the glyph content top, independent of line-height", () => {
    expect(textBaselines([rect(17, 63)], 36, 10).map((l) => l.y)).toEqual([53]);
  });

  it("merges fragments of one line and separates wrapped lines", () => {
    const lines = textBaselines(
      [rect(0, 29, 0, 60), rect(0, 29, 60, 120), rect(36, 65, 0, 80)],
      23,
      6,
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ left: 0, right: 120 });
    const [first = NaN, second = NaN] = lines.map((l) => l.y);
    expect(second - first).toBeCloseTo(36);
  });

  it("reads DOMRect-style getter fields", () => {
    class GetterRect {
      get top() {
        return 10;
      }
      get bottom() {
        return 39;
      }
      get left() {
        return 5;
      }
      get right() {
        return 50;
      }
    }
    const [line] = textBaselines([new GetterRect()], 23, 6);
    expect(line).toEqual({ y: 33, left: 5, right: 50 });
  });

  it("returns nothing for unusable metrics", () => {
    expect(textBaselines([rect(0, 10)], 0, 0)).toEqual([]);
    expect(groupTextLineRects([rect(0, 0, 5, 5)])).toEqual([]);
  });
});
