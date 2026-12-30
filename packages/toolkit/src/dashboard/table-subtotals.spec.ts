import { describe, expect, it } from "vitest";

import { labelSubtotalRows, subtotalLevel } from "./table-subtotals.js";

describe("table subtotal rows", () => {
  it("reads the rollup level, treating anything else as a detail row", () => {
    expect(subtotalLevel({ level: 2 }, "level")).toBe(2);
    expect(subtotalLevel({ level: "1" }, "level")).toBe(1);
    expect(subtotalLevel({ level: 0 }, "level")).toBe(0);
    expect(subtotalLevel({ level: null }, "level")).toBe(0);
    expect(subtotalLevel({ level: "n/a" }, "level")).toBe(0);
    expect(subtotalLevel({}, "level")).toBe(0);
  });

  it("labels the first rolled-up column of each subtotal row", () => {
    const rows = [
      { region: "EMEA", product: "Pro", revenue: 10, level: 0 },
      { region: "EMEA", product: null, revenue: 10, level: 1 },
      { region: null, product: null, revenue: 10, level: 2 },
    ];

    expect(
      labelSubtotalRows(
        rows,
        "level",
        ["region", "product", "revenue"],
        "Total",
      ),
    ).toEqual([
      rows[0],
      { region: "EMEA", product: "Total", revenue: 10, level: 1 },
      { region: "Total", product: null, revenue: 10, level: 2 },
    ]);
  });
});
