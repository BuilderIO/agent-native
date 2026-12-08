import { describe, expect, it } from "vitest";

import {
  formatScrubValue,
  normalizeScrubNumber,
  parseScrubExpression,
} from "./scrub-input-utils.js";

describe("parseScrubExpression units", () => {
  it.each([
    ["160", "px", 160],
    ["160px", "px", 160],
    ["-12.5px", "px", -12.5],
    ["45deg", "deg", 45],
    ["45°", "deg", 45],
    ["45°", "°", 45],
    ["45deg", "°", 45],
    ["50%", "%", 50],
  ])("reads %s in a %s field as %s", (input, unit, expected) => {
    expect(parseScrubExpression(input, 0, { unit })?.value).toBe(expected);
  });

  it("rejects text that is not a number in the field's unit", () => {
    expect(parseScrubExpression("12abc", 0, { unit: "px" })).toBeNull();
    expect(parseScrubExpression("45°", 0, { unit: "px" })).toBeNull();
    expect(parseScrubExpression("50%", 0, { unit: "px" })).toBeNull();
  });

  it("formats with the display unit while trimming like the parse unit", () => {
    expect(formatScrubValue(160, { unit: "px", precision: 1 })).toBe("160px");
    expect(
      formatScrubValue(160, { unit: "px", displayUnit: "", precision: 1 }),
    ).toBe("160");
    expect(
      formatScrubValue(12.5, { unit: "deg", displayUnit: "°", precision: 2 }),
    ).toBe("12.5°");
    expect(
      parseScrubExpression("160px", 0, {
        unit: "px",
        displayUnit: "",
        precision: 1,
      }),
    ).toEqual({ value: 160, normalized: "160" });
  });

  it("shows and commits at most two decimals when no precision is set", () => {
    expect(formatScrubValue(0.5555555556, { unit: "px" })).toBe("0.56px");
    expect(formatScrubValue(40.80000000000001, { unit: "px" })).toBe("40.8px");
    expect(formatScrubValue(42, { unit: "px" })).toBe("42px");
    expect(parseScrubExpression("1.23456", 0, { unit: "px" })).toEqual({
      value: 1.23,
      normalized: "1.23px",
    });
    expect(formatScrubValue(0.555556, { unit: "px", precision: 0 })).toBe(
      "1px",
    );
  });
});

describe("normalizeScrubNumber rounding", () => {
  it("keeps Math.round ties by default", () => {
    expect(normalizeScrubNumber(-0.5, { precision: 0 })).toBe(0);
    expect(normalizeScrubNumber(-1.5, { precision: 0 })).toBe(-1);
    expect(normalizeScrubNumber(1.005, { precision: 2 })).toBe(1);
  });

  it("rounds ties away from zero when asked, despite binary float noise", () => {
    const away = { roundTies: "away" } as const;
    expect(normalizeScrubNumber(1.005, { ...away, precision: 2 })).toBe(1.01);
    expect(normalizeScrubNumber(8.345, { ...away, precision: 2 })).toBe(8.35);
    expect(normalizeScrubNumber(-1.005, { ...away, precision: 2 })).toBe(-1.01);
    expect(normalizeScrubNumber(-0.5, { ...away, precision: 0 })).toBe(-1);
    expect(normalizeScrubNumber(-0.004, { ...away, precision: 2 })).toBe(0);
  });
});

it.each(["1px2", "px12", "12pxpx", "12px.3", "2+*3", "2*/3", "1+(/2)"])(
  "rejects malformed expression %s without repairing it",
  (text) => {
    expect(parseScrubExpression(text, 0, { unit: "px" })).toBeNull();
  },
);

it("keeps large finite results finite when rounding", () => {
  expect(parseScrubExpression("10^308", 0)?.value).toBe(1e308);
});
