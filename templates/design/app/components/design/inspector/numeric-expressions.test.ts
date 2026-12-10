import { describe, expect, it } from "vitest";

import {
  applyRelativeDeltaToStyleValue,
  applyRelativeExpressionToStyleValue,
} from "../../../pages/design-editor/editor-state";
import {
  formatScrubValue,
  getScrubStepFromEvent,
  normalizeScrubNumber,
  parseScrubExpression,
} from "./scrub-input-utils";

function req<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing");
  return value;
}

const px = { unit: "px", precision: 2 } as const;

describe("parseScrubExpression", () => {
  it.each([
    ["10+5", 15],
    ["10 - 5", 5],
    ["10*2", 20],
    ["10/4", 2.5],
    ["(1+2)*3", 9],
    ["2^3", 8],
    ["-2^2", -4],
    [".5", 0.5],
    ["5.", 5],
    ["1,5", 1.5],
    ["x*2", 20],
    ["12px", 12],
    ["= x + 1", 11],
  ])("reads %s as %d", (text, expected) => {
    expect(parseScrubExpression(text, 10, px)?.value).toBe(expected);
  });

  it.each([
    "",
    "  ",
    "abc",
    "1/0",
    "1..2",
    "1,2,3",
    "(",
    ")",
    "1+",
    "*2",
    "NaN",
    "Infinity",
    "1e3",
    "10%",
    "2^-1",
  ])("rejects %j instead of coercing it", (text) => {
    expect(parseScrubExpression(text, 10, px)).toBeNull();
  });

  it("never produces negative zero", () => {
    expect(Object.is(parseScrubExpression("-0", 5, px)?.value, -0)).toBe(false);
    expect(Object.is(parseScrubExpression("-0.001", 5, px)?.value, -0)).toBe(
      false,
    );
    expect(formatScrubValue(-0, px)).toBe("0px");
  });

  it("does not turn a overflowing result into a plausible number", () => {
    expect(parseScrubExpression("10^400", 0, px)).toBeNull();
    expect(parseScrubExpression("1e999", 0, px)).toBeNull();
  });

  it("clamps after evaluating, then rounds", () => {
    expect(
      parseScrubExpression("150/2", 0, { ...px, min: 0, max: 50 })?.value,
    ).toBe(50);
    expect(parseScrubExpression("-5", 0, { ...px, min: 0 })?.value).toBe(0);
  });

  it("does not drift across repeated parse and format round trips", () => {
    let text = "0.1";
    for (let i = 0; i < 50; i += 1) {
      const parsed = parseScrubExpression(`${text}+0.1`, 0, px);
      expect(parsed).not.toBeNull();
      text = req(parsed).normalized;
    }
    expect(text).toBe("5.1px");
  });
});

describe("step modifiers", () => {
  it("Shift is 10x and Alt is 0.1x, Alt winning over Shift", () => {
    expect(getScrubStepFromEvent({ altKey: false, shiftKey: true }, 1)).toBe(
      10,
    );
    expect(getScrubStepFromEvent({ altKey: true, shiftKey: false }, 1)).toBe(
      0.1,
    );
    expect(getScrubStepFromEvent({ altKey: true, shiftKey: true }, 1)).toBe(
      0.1,
    );
  });

  it("repeated Alt nudges do not drift", () => {
    let value = 0;
    for (let i = 0; i < 1000; i += 1) {
      value = normalizeScrubNumber(
        value + getScrubStepFromEvent({ altKey: true, shiftKey: false }, 1),
        { precision: 2 },
      );
    }
    expect(value).toBe(100);
  });
});

describe("relative edits on authored style values", () => {
  it.each([
    ["10px", 5, "15px"],
    ["10px", -15, "-5px"],
    ["0.1px", 0.2, "0.3px"],
    ["50%", 1, "51%"],
    ["1.5rem", 1, "2.5rem"],
    ["-0.5em", 0.5, "0em"],
    ["10.5px", 1, "11.5px"],
  ])("%s + %d is %s", (value, delta, expected) => {
    expect(applyRelativeDeltaToStyleValue(value, delta)).toBe(expected);
  });

  it("reads a trailing-dot number without treating the dot as a unit", () => {
    expect(applyRelativeDeltaToStyleValue("10.px", 1)).toBe("11px");
  });

  it("refuses values it cannot read as a number", () => {
    expect(applyRelativeDeltaToStyleValue("auto", 1)).toBeNull();
    expect(applyRelativeDeltaToStyleValue("calc(1px + 2px)", 1)).toBeNull();
    expect(applyRelativeDeltaToStyleValue(undefined, 1)).toBeNull();
  });

  it("applies a mixed expression in the unit the layer is authored in", () => {
    expect(
      applyRelativeExpressionToStyleValue("10px", { expression: "Mixed*2" }),
    ).toBe("20px");
    expect(
      applyRelativeExpressionToStyleValue("50%", { expression: "Mixed+10" }),
    ).toBe("60%");
  });

  it("does not relabel a rem value as px when the field unit differs", () => {
    const result = applyRelativeExpressionToStyleValue("2rem", {
      expression: "Mixed+10",
      unit: "px",
    });
    expect(result === null || result.endsWith("rem")).toBe(true);
  });
});
