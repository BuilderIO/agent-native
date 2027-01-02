import { describe, expect, it } from "vitest";

import {
  analyticsCaptureChartConfigSchema,
  analyticsCaptureRecords,
  analyticsPanelCaptureSchema,
  analyticsPanelRowCellSchema,
  analyticsPanelRowsRequestSchema,
  analyticsPanelRowsSchema,
  parseAnalyticsPanelLink,
} from "./analytics-panel-capture.js";

const ORIGINS = ["https://analytics.agent-native.com"];

describe("parseAnalyticsPanelLink", () => {
  it("reads a panel's copied link with its filters", () => {
    expect(
      parseAnalyticsPanelLink(
        "https://analytics.agent-native.com/dashboards/pod-1-key-levers?f_timeRange=90d&f_app=mail&tab=growth&tile=wau-over-time",
        ORIGINS,
      ),
    ).toEqual({
      dashboardId: "pod-1-key-levers",
      panelId: "wau-over-time",
      filters: { timeRange: "90d", app: "mail" },
    });
  });

  it("accepts a link under an app base path", () => {
    expect(
      parseAnalyticsPanelLink(
        "https://analytics.agent-native.com/analytics/dashboards/abc?tile=p1",
        ORIGINS,
      ),
    ).toEqual({ dashboardId: "abc", panelId: "p1" });
  });

  it("ignores a dashboard link without a panel", () => {
    expect(
      parseAnalyticsPanelLink(
        "https://analytics.agent-native.com/dashboards/abc?f_timeRange=30d",
        ORIGINS,
      ),
    ).toBeNull();
  });

  it("ignores links from other origins and lookalike hosts", () => {
    for (const link of [
      "https://evil.example/dashboards/abc?tile=p1",
      "https://analytics.agent-native.com.evil.example/dashboards/abc?tile=p1",
      "https://user:pass@analytics.agent-native.com/dashboards/abc?tile=p1",
      "javascript:alert(1)",
      "see https://analytics.agent-native.com/dashboards/abc?tile=p1",
    ]) {
      expect(parseAnalyticsPanelLink(link, ORIGINS)).toBeNull();
    }
  });

  it("refuses ids that aren't dashboard or panel ids", () => {
    expect(
      parseAnalyticsPanelLink(
        "https://analytics.agent-native.com/dashboards/a%22b?tile=p1",
        ORIGINS,
      ),
    ).toBeNull();
    expect(
      parseAnalyticsPanelLink(
        "https://analytics.agent-native.com/dashboards/abc?tile=%3Cp%3E",
        ORIGINS,
      ),
    ).toBeNull();
  });
});

describe("analyticsPanelCaptureSchema", () => {
  const capture = {
    dashboard: {
      id: "pod-1-key-levers",
      title: "Pod 1 Key Levers",
      url: "https://analytics.agent-native.com/dashboards/pod-1-key-levers",
      visibility: "org",
    },
    panel: {
      id: "wau-over-time",
      title: "Weekly Active Users",
      type: "area",
      fingerprint: "9f2c41ab03de",
      url: "https://analytics.agent-native.com/dashboards/pod-1-key-levers?tile=wau-over-time",
    },
    filters: { timeRange: "90d" },
    chart: {
      xKey: "date",
      yKeys: ["visitors"],
      colors: ["#0284C7"],
      events: [{ date: "2026-10-30", label: "Launch" }],
    },
    columns: ["date", "visitors"],
    rows: [
      ["2026-10-27", 1234],
      ["2026-11-03", 1290],
    ],
    truncated: false,
    capturedAt: "2026-11-03T17:40:00.000Z",
  };

  it("accepts a capture", () => {
    expect(analyticsPanelCaptureSchema.parse(capture)).toEqual(capture);
  });

  it("takes series colors as plain colors or theme colors, and nothing else", () => {
    const withColors = (colors: string[]) =>
      analyticsPanelCaptureSchema.safeParse({
        ...capture,
        chart: { ...capture.chart, colors },
      }).success;
    expect(
      withColors([
        "#0284c7",
        "var(--brand-blue)",
        "rgb(2, 132, 199)",
        "hsl(200 98% 39% / 0.5)",
        "teal",
      ]),
    ).toBe(true);
    expect(withColors(["url(#x)"])).toBe(false);
    expect(withColors(["var(--a);background:url(x)"])).toBe(false);
    expect(withColors(["rgb(var(--x))"])).toBe(false);
    expect(withColors(["red;fill:url(#x)"])).toBe(false);
  });

  it("names the panel's data source only from the known ones", () => {
    const withSource = (source: string) =>
      analyticsPanelCaptureSchema.safeParse({
        ...capture,
        panel: { ...capture.panel, source },
      }).success;
    expect(withSource("prometheus")).toBe(true);
    expect(withSource("somewhere-else")).toBe(false);
  });

  it("keeps a time range of whole days", () => {
    const withRange = (timeRange: number) =>
      analyticsPanelCaptureSchema.safeParse({ ...capture, timeRange }).success;
    expect(withRange(30)).toBe(true);
    expect(withRange(0)).toBe(false);
    expect(withRange(1.5)).toBe(false);
    expect(withRange(10_000)).toBe(false);
  });

  it("refuses a key date that isn't a calendar date", () => {
    expect(
      analyticsPanelCaptureSchema.safeParse({
        ...capture,
        chart: { ...capture.chart, events: [{ date: "soon", label: "x" }] },
      }).success,
    ).toBe(false);
  });

  it("reads a capture's rows as records keyed by column", () => {
    expect(
      analyticsCaptureRecords({
        columns: ["date", "visitors"],
        rows: [["2026-10-27", 1234], ["2026-11-03"]],
      }),
    ).toEqual([
      { date: "2026-10-27", visitors: 1234 },
      { date: "2026-11-03", visitors: null },
    ]);
  });

  it("refuses unsupported panel types and non-http links", () => {
    expect(
      analyticsPanelCaptureSchema.safeParse({
        ...capture,
        panel: { ...capture.panel, type: "heatmap" },
      }).success,
    ).toBe(false);
    expect(
      analyticsPanelCaptureSchema.safeParse({
        ...capture,
        dashboard: { ...capture.dashboard, url: "javascript:alert(1)" },
      }).success,
    ).toBe(false);
  });
});

describe("analyticsPanelRowCellSchema", () => {
  it("keeps text up to 2,000 characters, numbers, booleans and empty cells", () => {
    for (const cell of [
      "",
      "mail",
      "x".repeat(2000),
      0,
      1234.5678,
      true,
      null,
    ]) {
      expect(analyticsPanelRowCellSchema.parse(cell)).toBe(cell);
    }
  });

  it("refuses longer text and anything that isn't a plain value", () => {
    for (const cell of ["x".repeat(2001), { a: 1 }, [1], undefined]) {
      expect(analyticsPanelRowCellSchema.safeParse(cell).success).toBe(false);
    }
  });
});

describe("analyticsPanelRowsRequestSchema", () => {
  const request = { dashboardId: "pod-1-key-levers", panelId: "signups" };

  it("starts at the first row and reads 500 rows unless told otherwise", () => {
    expect(analyticsPanelRowsRequestSchema.parse(request)).toEqual({
      ...request,
      offset: 0,
      limit: 500,
    });
  });

  it("reads from any offset up to 100,000, up to 1,000 rows at a time", () => {
    const read = (page: { offset?: number; limit?: number }) =>
      analyticsPanelRowsRequestSchema.safeParse({ ...request, ...page });
    expect(read({ offset: 500, limit: 10 }).data).toMatchObject({
      offset: 500,
      limit: 10,
    });
    expect(read({ offset: 100_000, limit: 1000 }).success).toBe(true);
    expect(read({ offset: 1, limit: 1 }).success).toBe(true);
    expect(read({ offset: -1 }).success).toBe(false);
    expect(read({ offset: 100_001 }).success).toBe(false);
    expect(read({ offset: 1.5 }).success).toBe(false);
    expect(read({ limit: 0 }).success).toBe(false);
    expect(read({ limit: 1001 }).success).toBe(false);
  });

  it("tells agents how to page through the rows", () => {
    expect(analyticsPanelRowsRequestSchema.shape.offset.description).toMatch(
      /nextOffset/,
    );
    expect(analyticsPanelRowsRequestSchema.shape.limit.description).toMatch(
      /most rows/,
    );
  });
});

describe("analyticsPanelRowsSchema", () => {
  const batch = {
    dashboard: {
      id: "pod-1-key-levers",
      title: "Pod 1 Key Levers",
      url: "https://analytics.agent-native.com/dashboards/pod-1-key-levers",
      visibility: "org",
    },
    panel: {
      id: "signups",
      title: "Signups by account",
      type: "table",
      fingerprint: "9f2c41ab03de",
      url: "https://analytics.agent-native.com/dashboards/pod-1-key-levers?tile=signups",
    },
    filters: { timeRange: "90d" },
    filterSummary: "Last 90 days",
    columns: ["account", "signups", "active"],
    labels: { signups: "Signups" },
    rows: [
      ["acme", 12, true],
      ["globex", 3, null],
    ],
    offset: 500,
    totalRows: 1200,
    nextOffset: 502,
    truncated: false,
    resultFingerprint: "3b1f",
    capturedAt: "2026-12-09T17:40:00.000Z",
  };
  const fits = (change: Record<string, unknown>) =>
    analyticsPanelRowsSchema.safeParse({ ...batch, ...change }).success;

  it("accepts a batch of rows", () => {
    expect(analyticsPanelRowsSchema.parse(batch)).toEqual(batch);
  });

  it("marks the last batch with no next offset", () => {
    expect(fits({ nextOffset: null, offset: 0, totalRows: 2 })).toBe(true);
    expect(fits({ nextOffset: 0 })).toBe(false);
    expect(fits({ offset: -1 })).toBe(false);
    expect(fits({ totalRows: -1 })).toBe(false);
  });

  it("holds at most 50 columns and 1,000 rows", () => {
    const columns = Array.from({ length: 50 }, (_, index) => `c${index}`);
    expect(fits({ columns, rows: [columns] })).toBe(true);
    expect(fits({ columns: [...columns, "c50"] })).toBe(false);
    expect(fits({ rows: [[...columns, "c50"]] })).toBe(false);
    expect(fits({ rows: Array.from({ length: 1000 }, () => ["a"]) })).toBe(
      true,
    );
    expect(fits({ rows: Array.from({ length: 1001 }, () => ["a"]) })).toBe(
      false,
    );
  });

  it("keeps a filter summary up to 500 characters and a fingerprint up to 128", () => {
    expect(fits({ filterSummary: "x".repeat(500) })).toBe(true);
    expect(fits({ filterSummary: "x".repeat(501) })).toBe(false);
    expect(fits({ resultFingerprint: "f".repeat(128) })).toBe(true);
    expect(fits({ resultFingerprint: "f".repeat(129) })).toBe(false);
  });

  it("says what a result fingerprint is for", () => {
    expect(
      analyticsPanelRowsSchema.shape.resultFingerprint.description,
    ).toMatch(/different runs/);
  });
});

describe("analyticsCaptureChartConfigSchema", () => {
  it("keeps a column's conditional formatting and drops a malformed one", () => {
    const conditionalFormat = {
      scale: "higher-is-better",
      rules: [{ op: "<", value: 0, tone: "negative" }],
    };
    const parsed = analyticsCaptureChartConfigSchema.parse({
      columns: [
        { key: "margin", conditionalFormat },
        { key: "status", conditionalFormat: "red" },
      ],
    });

    expect(parsed.columns).toEqual([
      { key: "margin", conditionalFormat },
      { key: "status" },
    ]);
  });

  it("drops only the malformed parts of a column's formatting", () => {
    const parsed = analyticsCaptureChartConfigSchema.parse({
      columns: [
        {
          key: "margin",
          conditionalFormat: {
            scale: "sideways",
            rules: [
              { op: "<", value: 0, tone: "negative" },
              { op: "~", value: 1, tone: "warning" },
              null,
            ],
          },
        },
      ],
    });

    expect(parsed.columns?.[0]?.conditionalFormat).toEqual({
      rules: [{ op: "<", value: 0, tone: "negative" }],
    });
  });

  it("keeps the first 20 rules of a longer list, as the table applies them", () => {
    const rules = Array.from({ length: 25 }, (_, value) => ({
      op: ">",
      value,
      tone: "positive",
    }));
    const parsed = analyticsCaptureChartConfigSchema.parse({
      columns: [{ key: "margin", conditionalFormat: { rules } }],
    });

    expect(parsed.columns?.[0]?.conditionalFormat?.rules).toEqual(
      rules.slice(0, 20),
    );
  });
});
