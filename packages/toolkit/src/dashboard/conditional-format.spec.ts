import { describe, expect, it } from "vitest";

import {
  conditionalCellTint,
  conditionalColumnRange,
} from "./conditional-format.js";

describe("conditional table formatting", () => {
  it("tints the first matching rule and reads formatted numbers", () => {
    const format = {
      rules: [
        { op: "<" as const, value: 0, tone: "negative" as const },
        { op: ">=" as const, value: "$1,000", tone: "positive" as const },
      ],
    };

    expect(conditionalCellTint("-$5", format, null)).toEqual({
      tone: "negative",
      strength: 2,
    });
    expect(conditionalCellTint("$1,200", format, null)).toEqual({
      tone: "positive",
      strength: 2,
    });
    expect(conditionalCellTint(500, format, null)).toBeNull();
    expect(conditionalCellTint("n/a", format, null)).toBeNull();
  });

  it("matches text exactly for = and !=", () => {
    const format = {
      rules: [{ op: "=" as const, value: "Churned", tone: "warning" as const }],
    };

    expect(conditionalCellTint("Churned", format, null)?.tone).toBe("warning");
    expect(conditionalCellTint("Active", format, null)).toBeNull();
    expect(conditionalCellTint(null, format, null)).toBeNull();

    const ids = {
      rules: [{ op: "=" as const, value: "001", tone: "warning" as const }],
    };
    expect(conditionalCellTint("001", ids, null)?.tone).toBe("warning");
    expect(conditionalCellTint("1", ids, null)).toBeNull();

    const count = {
      rules: [{ op: "=" as const, value: 1200, tone: "positive" as const }],
    };
    expect(conditionalCellTint("1,200", count, null)?.tone).toBe("positive");
  });

  it("splits a scale into five bands and leaves the middle plain", () => {
    const rows = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((value) => ({
      score: value,
    }));
    const range = conditionalColumnRange(rows, "score");
    const higher = { scale: "higher-is-better" as const };
    const lower = { scale: "lower-is-better" as const };

    expect(range).toEqual({ min: 0, max: 100 });
    expect(conditionalCellTint(100, higher, range)).toEqual({
      tone: "positive",
      strength: 2,
    });
    expect(conditionalCellTint(65, higher, range)).toEqual({
      tone: "positive",
      strength: 1,
    });
    expect(conditionalCellTint(50, higher, range)).toBeNull();
    expect(conditionalCellTint(30, higher, range)).toEqual({
      tone: "negative",
      strength: 1,
    });
    expect(conditionalCellTint(0, higher, range)).toEqual({
      tone: "negative",
      strength: 2,
    });
    expect(conditionalCellTint(0, lower, range)?.tone).toBe("positive");
  });

  it("lets a rule win over the scale for the cells it matches", () => {
    const range = { min: 0, max: 100 };
    const format = {
      scale: "higher-is-better" as const,
      rules: [{ op: "=" as const, value: 100, tone: "warning" as const }],
    };

    expect(conditionalCellTint(100, format, range)?.tone).toBe("warning");
    expect(conditionalCellTint(95, format, range)?.tone).toBe("positive");
  });

  it("ignores a scale value it doesn't recognise", () => {
    expect(
      conditionalCellTint(0, { scale: "higher-better" } as never, {
        min: 0,
        max: 100,
      }),
    ).toBeNull();
  });

  it("draws no scale for a column without two distinct numbers", () => {
    expect(conditionalColumnRange([{ n: 5 }, { n: "x" }], "n")).toBeNull();
    expect(
      conditionalCellTint(5, { scale: "higher-is-better" }, { min: 5, max: 5 }),
    ).toBeNull();
  });

  it("never paints an empty cell, even for !=", () => {
    const format = {
      rules: [{ op: "!=" as const, value: 0, tone: "negative" as const }],
    };

    expect(conditionalCellTint(null, format, null)).toBeNull();
    expect(conditionalCellTint(undefined, format, null)).toBeNull();
    expect(conditionalCellTint("  ", format, null)).toBeNull();
    expect(conditionalCellTint(3, format, null)?.tone).toBe("negative");
  });

  it("lets a later valid rule win over one with an unknown op or tone", () => {
    const format = {
      rules: [
        { op: ">", value: 1, tone: "purple" },
        { op: "!=" },
        { op: "~", value: 1, tone: "warning" },
        { op: ">", value: 1, tone: "positive" },
      ],
    } as never;

    expect(conditionalCellTint(2, format, null)?.tone).toBe("positive");
    expect(conditionalCellTint("x", format, null)).toBeNull();
  });

  it("skips malformed rules from saved config instead of throwing", () => {
    const format = {
      rules: [null, "bad", { op: ">", value: 1, tone: "positive" }],
    } as never;

    expect(conditionalCellTint(2, format, null)?.tone).toBe("positive");
    expect(conditionalCellTint(2, { rules: "nope" } as never, null)).toBeNull();
  });

  it("applies only the rules a frozen capture keeps", () => {
    const filler = Array.from({ length: 20 }, () => ({
      op: "=",
      value: "never",
      tone: "warning",
    }));
    const format = {
      rules: [
        { op: "=", value: "x".repeat(201), tone: "negative" },
        ...filler.slice(1),
        { op: ">", value: 1, tone: "positive" },
      ],
    } as never;

    expect(conditionalCellTint("x".repeat(201), format, null)).toBeNull();
    expect(conditionalCellTint(2, format, null)).toBeNull();
  });
});
