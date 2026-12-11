import { describe, expect, it } from "vitest";

import {
  buildHierarchyData,
  buildSankeyData,
  buildScatterData,
  buildWaterfallData,
  describeSkippedRows,
} from "./extended-charts.js";

describe("buildScatterData", () => {
  it("groups points by seriesKey, sizes them, and counts rows it can't plot", () => {
    const data = buildScatterData(
      [
        { spend: 10, revenue: 40, deals: 2, region: "EU" },
        { spend: 20, revenue: 90, deals: 5, region: "US" },
        { spend: "n/a", revenue: 12, deals: 1, region: "EU" },
        { spend: 30, revenue: 70, deals: 3, region: "EU" },
      ],
      { xKey: "spend", yKey: "revenue", sizeKey: "deals", seriesKey: "region" },
    );
    if (data.kind !== "scatter") throw new Error("expected scatter data");
    expect(data.series).toEqual([
      {
        name: "EU",
        points: [
          { x: 10, y: 40, size: 2, rowIndex: 0 },
          { x: 30, y: 70, size: 3, rowIndex: 3 },
        ],
      },
      { name: "US", points: [{ x: 20, y: 90, size: 5, rowIndex: 1 }] },
    ]);
    expect(data.skipped).toEqual([{ reason: "non-numeric-point", count: 1 }]);
  });

  it("plots a date x column as time", () => {
    const data = buildScatterData(
      [
        { day: "2026-09-01", latency: 120 },
        { day: "2026-09-02", latency: 95 },
      ],
      undefined,
    );
    if (data.kind !== "scatter") throw new Error("expected scatter data");
    expect(data.xIsDate).toBe(true);
    expect(data.series[0].points.map((point) => point.x)).toEqual([
      Date.parse("2026-09-01"),
      Date.parse("2026-09-02"),
    ]);
  });
});

describe("buildHierarchyData", () => {
  it("nests by pathKeys and sums every level", () => {
    const data = buildHierarchyData(
      [
        { region: "EU", country: "DE", revenue: 5 },
        { region: "EU", country: "FR", revenue: 3 },
        { region: "US", country: "US", revenue: 9 },
        { region: "EU", country: "DE", revenue: 2 },
        { region: "US", country: "CA", revenue: 0 },
      ],
      { pathKeys: ["region", "country"], yKey: "revenue" },
      "",
    );
    if (data.kind !== "hierarchy") throw new Error("expected hierarchy data");
    expect(data.nodes).toEqual([
      {
        name: "EU",
        value: 10,
        children: [
          { name: "DE", value: 7 },
          { name: "FR", value: 3 },
        ],
      },
      { name: "US", value: 9, children: [{ name: "US", value: 9 }] },
    ]);
    expect(data.skipped).toEqual([{ reason: "non-positive-value", count: 1 }]);
  });
});

describe("buildSankeyData", () => {
  it("sums repeated flows and drops self links and links that close a loop", () => {
    const data = buildSankeyData(
      [
        { from: "Visit", to: "Signup", people: 50 },
        { from: "Signup", to: "Paid", people: 20 },
        { from: "Visit", to: "Signup", people: 10 },
        { from: "Paid", to: "Visit", people: 5 },
        { from: "Paid", to: "Paid", people: 2 },
      ],
      { sourceKey: "from", targetKey: "to", yKey: "people" },
    );
    if (data.kind !== "sankey") throw new Error("expected sankey data");
    expect(data.nodes.map((node) => node.name)).toEqual([
      "Visit",
      "Signup",
      "Paid",
    ]);
    expect(data.links).toEqual([
      { source: 0, target: 1, value: 60 },
      { source: 1, target: 2, value: 20 },
    ]);
    expect(data.skipped).toEqual(
      expect.arrayContaining([
        { reason: "cycle-link", count: 1 },
        { reason: "self-link", count: 1 },
      ]),
    );
  });
});

describe("buildWaterfallData", () => {
  it("draws each change from the running total and ends with the total", () => {
    const data = buildWaterfallData(
      [
        { step: "Start", change: 100 },
        { step: "Churn", change: -30 },
        { step: "Expansion", change: 20 },
      ],
      { xKey: "step", yKey: "change" },
      "step",
      "Total",
    );
    if (data.kind !== "waterfall") throw new Error("expected waterfall data");
    expect(
      data.steps.map(({ label, range, kind }) => ({ label, range, kind })),
    ).toEqual([
      { label: "Start", range: [0, 100], kind: "increase" },
      { label: "Churn", range: [70, 100], kind: "decrease" },
      { label: "Expansion", range: [70, 90], kind: "increase" },
      { label: "Total", range: [0, 90], kind: "total" },
    ]);
  });
});

describe("describeSkippedRows", () => {
  it("names each reason with its count for the agent", () => {
    expect(
      describeSkippedRows([
        { reason: "cycle-link", count: 2 },
        { reason: "self-link", count: 1 },
      ]),
    ).toBe(
      "2 rows not drawn (flow that would close a loop, which a Sankey chart cannot draw); 1 row not drawn (flow from a node to itself)",
    );
  });
});
