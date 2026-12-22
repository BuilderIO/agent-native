import { describe, expect, it } from "vitest";

import {
  dashPatternValue,
  readBorderSideWidths,
  readDashPattern,
  sideWidthsPatch,
  strokeSidesMode,
  strokeSidesWidth,
  widthsForMode,
} from "./stroke-sides";

describe("readBorderSideWidths", () => {
  it("reads each side and falls back to the shorthand", () => {
    expect(readBorderSideWidths({ borderWidth: "2px" }).widths).toEqual({
      top: 2,
      right: 2,
      bottom: 2,
      left: 2,
    });
    expect(
      readBorderSideWidths({
        borderWidth: "0px 0px 3px 0px",
        borderTopWidth: "0px",
        borderRightWidth: "0px",
        borderBottomWidth: "3px",
        borderLeftWidth: "0px",
      }).widths,
    ).toEqual({ top: 0, right: 0, bottom: 3, left: 0 });
  });
});

describe("strokeSidesMode", () => {
  it("names the sides a stroke draws", () => {
    expect(strokeSidesMode(widthsForMode("all", 1))).toBe("all");
    expect(strokeSidesMode(widthsForMode("bottom", 2))).toBe("bottom");
    expect(strokeSidesMode({ top: 1, right: 2, bottom: 0, left: 0 })).toBe(
      "custom",
    );
  });

  it("reads a stroke with no width as all sides", () => {
    expect(strokeSidesMode(widthsForMode("all", 0))).toBe("all");
  });
});

describe("side widths", () => {
  it("applies one width to the picked sides only", () => {
    expect(sideWidthsPatch(widthsForMode("left", 4))).toEqual({
      borderTopWidth: "0px",
      borderRightWidth: "0px",
      borderBottomWidth: "0px",
      borderLeftWidth: "4px",
    });
  });

  it("reads the widest side as the single weight", () => {
    expect(strokeSidesWidth({ top: 1, right: 5, bottom: 0, left: 2 })).toBe(5);
  });
});

describe("dash pattern", () => {
  it("reads dash and gap, and none as solid", () => {
    expect(readDashPattern("none")).toBeNull();
    expect(readDashPattern("0")).toBeNull();
    expect(readDashPattern("4px, 2px")).toEqual({ dash: 4, gap: 2 });
    expect(readDashPattern("6")).toEqual({ dash: 6, gap: 6 });
    expect(dashPatternValue(4, 2)).toBe("4px 2px");
  });
});
