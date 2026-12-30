import type {
  DashboardFilter,
  SqlPanel,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import { describe, expect, it } from "vitest";

import { tabFilterIds } from "./tab-filters";

function filter(id: string, type: DashboardFilter["type"] = "select") {
  return { id, label: id, type } satisfies DashboardFilter;
}

function panel(
  id: string,
  tab: string | undefined,
  query: string,
  extra: Partial<SqlPanel> = {},
): SqlPanel {
  // raw-sql-ok: fixture text that is only scanned for placeholders, never run.
  return {
    id,
    title: id,
    sql: query,
    source: "bigquery",
    chartType: "table",
    width: 1,
    ...(tab ? { tab } : {}),
    ...extra,
  };
}

function shown(
  filters: DashboardFilter[],
  panels: SqlPanel[],
  tab: string | null,
): string[] | null {
  const ids = tabFilterIds(filters, panels, tab);
  return ids && [...ids].sort();
}

describe("tabFilterIds", () => {
  const filters = [filter("onlyB"), filter("both"), filter("unused")];
  const panels = [
    panel("a", "A", "SELECT 1 WHERE x = '{{both}}'"),
    panel("b", "B", "SELECT 1 WHERE {{onlyB:list}} AND '{{both}}'"),
  ];

  it("shows a filter only on the tabs whose panels read it", () => {
    expect(shown(filters, panels, "A")).toEqual(["both", "unused"]);
    expect(shown(filters, panels, "B")).toEqual(["both", "onlyB", "unused"]);
  });

  it("shows every filter on a dashboard without tabs", () => {
    expect(shown(filters, panels, null)).toBeNull();
  });

  it("counts a date range read through its start or end", () => {
    const range = [filter("d", "date-range")];
    const rangePanels = [
      panel("a", "A", "SELECT 1"),
      panel("b", "B", "WHERE day >= '{{dStart}}'"),
    ];
    expect(shown(range, rangePanels, "A")).toEqual([]);
    expect(shown(range, rangePanels, "B")).toEqual(["d"]);
  });

  it("counts conditional blocks, drill-down SQL, and panels on every tab", () => {
    const more = [filter("cond"), filter("drill"), filter("global")];
    const morePanels = [
      panel("a", "A", "SELECT 1"),
      panel("b", "B", "SELECT 1 {{?cond}}AND c{{/cond}}", {
        config: { drilldown: { sql: "WHERE d = '{{drill}}'" } },
      } as Partial<SqlPanel>),
      panel("c", "C", "SELECT 1"),
      panel("all", undefined, "WHERE g = '{{global}}'"),
    ];
    expect(shown(more, morePanels, "A")).toEqual(["global"]);
    expect(shown(more, morePanels, "B")).toEqual(["cond", "drill", "global"]);
  });

  it("shows every filter on a tab with an extension panel", () => {
    const withExtension = [
      ...panels,
      panel("ext", "A", "", { chartType: "extension" }),
    ];
    expect(shown(filters, withExtension, "A")).toBeNull();
  });

  it("keeps the traffic and time range filters on every tab", () => {
    const always = [filter("traffic_environment"), filter("timeRange")];
    const timePanels = [
      panel("a", "A", "SELECT 1"),
      panel("b", "B", "WHERE '{{timeRange}}'"),
    ];
    expect(shown(always, timePanels, "A")).toEqual([
      "timeRange",
      "traffic_environment",
    ]);
  });
});
