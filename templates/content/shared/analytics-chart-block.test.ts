import { describe, expect, it } from "vitest";

import {
  sameAnalyticsChartCopy,
  type AnalyticsChartData,
} from "./analytics-chart-block";

function chart(
  overrides: Partial<AnalyticsChartData> = {},
): AnalyticsChartData {
  return {
    dashboard: {
      id: "growth",
      title: "Growth",
      url: "https://analytics.example.test/dashboards/growth",
      visibility: "org",
    },
    panel: {
      id: "wau",
      title: "Weekly active users",
      type: "line",
      fingerprint: "0123456789ab",
      url: "https://analytics.example.test/dashboards/growth?tile=wau",
    },
    filters: { timeRange: "90d" },
    filterSummary: "Time range: Last 90 days",
    columns: ["week", "Users"],
    rows: [
      ["2026-10-05", 120],
      ["2026-10-12", 140],
    ],
    chart: { xKey: "week", yKeys: ["Users"] },
    truncated: false,
    capturedAt: "2026-11-07T16:40:00.000Z",
    ...overrides,
  };
}

describe("sameAnalyticsChartCopy", () => {
  it("counts two copies of the same numbers made the same day as the same", () => {
    expect(
      sameAnalyticsChartCopy(
        chart(),
        chart({ capturedAt: "2026-11-07T23:59:00.000Z" }),
      ),
    ).toBe(true);
  });

  it("tells copies made on different days apart, since a chart's date range ends on its copy's day", () => {
    expect(
      sameAnalyticsChartCopy(
        chart(),
        chart({ capturedAt: "2026-11-08T00:01:00.000Z" }),
      ),
    ).toBe(false);
  });

  it("ignores the order of settings and settings left unset", () => {
    expect(
      sameAnalyticsChartCopy(
        chart({ chart: { xKey: "week", yKeys: ["Users"] } }),
        chart({
          chart: { yKeys: ["Users"], xKey: "week" },
          display: undefined,
        }),
      ),
    ).toBe(true);
  });

  it("tells copies apart by their numbers, panel, dashboard or settings", () => {
    expect(
      sameAnalyticsChartCopy(
        chart(),
        chart({
          rows: [
            ["2026-10-05", 120],
            ["2026-10-12", 141],
          ],
        }),
      ),
    ).toBe(false);
    expect(
      sameAnalyticsChartCopy(
        chart(),
        chart({ panel: { ...chart().panel, fingerprint: "ba9876543210" } }),
      ),
    ).toBe(false);
    expect(
      sameAnalyticsChartCopy(
        chart(),
        chart({ dashboard: { ...chart().dashboard, visibility: "private" } }),
      ),
    ).toBe(false);
    expect(sameAnalyticsChartCopy(chart(), chart({ truncated: true }))).toBe(
      false,
    );
  });
});
