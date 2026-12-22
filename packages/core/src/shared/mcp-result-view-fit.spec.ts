import { describe, expect, it } from "vitest";

import { fitResultViewData } from "./mcp-result-view-fit.js";

const size = (value: unknown) => JSON.stringify(value).length;

describe("fitResultViewData", () => {
  it("passes a short answer through without a flag", () => {
    expect(fitResultViewData({ title: "Plan", at: new Date(0) })).toEqual({
      data: { title: "Plan", at: "1970-01-01T00:00:00.000Z" },
    });
  });

  it.each([undefined, null])("has nothing to send for %s", (data) => {
    expect(fitResultViewData(data)).toBeUndefined();
  });

  it("keeps a list's first items and the small fields around it", () => {
    const rows = Array.from({ length: 100 }, (_, id) => ({ id, name: "row" }));
    const answer = fitResultViewData({ rows, total: 100 }, 500);
    const data = answer?.data as { rows: typeof rows; total: number };
    expect(answer?.truncated).toBe(true);
    expect(data.total).toBe(100);
    expect(data.rows.length).toBeGreaterThan(5);
    expect(data.rows).toEqual(rows.slice(0, data.rows.length));
    expect(size(data)).toBeLessThanOrEqual(500);
  });

  it("cuts text between characters and counts what JSON escapes", () => {
    for (const body of ["🟢".repeat(400), '"'.repeat(800), "\n".repeat(800)]) {
      const answer = fitResultViewData({ body }, 300);
      const cut = (answer?.data as { body: string }).body;
      expect(cut.length).toBeGreaterThan(0);
      expect(body.startsWith(cut)).toBe(true);
      expect(cut.isWellFormed()).toBe(true);
      expect(size(answer?.data)).toBeLessThanOrEqual(300);
    }
  });

  it.each([
    ["😀abc", 4, "😀"],
    ["😀abc", 5, "😀a"],
    ["a😀bc", 4, "a"],
    ["a😀bc", 5, "a😀"],
    [[1, 2, 3, 4], 7, [1, 2, 3]],
    [[1, 2, 3, 4], 8, [1, 2, 3]],
    [{ id: 1, body: "abcdef" }, 23, { id: 1, body: "abcde" }],
  ])("uses the whole budget: %j in %i", (data, budget, kept) => {
    expect(fitResultViewData(data, budget)).toEqual({
      data: kept,
      truncated: true,
    });
  });

  it("refuses data no cut can fit", () => {
    const keys = Object.fromEntries(
      Array.from({ length: 200 }, (_, id) => [`field-${id}`, id]),
    );
    expect(() => fitResultViewData(keys, 300)).toThrow("after cutting");
  });

  it("refuses data that is not JSON", () => {
    const cycle: Record<string, unknown> = {};
    cycle.self = cycle;
    expect(() => fitResultViewData(cycle)).toThrow(TypeError);
    expect(() => fitResultViewData({ count: 1n })).toThrow(TypeError);
  });
});
