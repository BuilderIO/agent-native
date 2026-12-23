import type {
  DashboardFilter,
  SqlPanel,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import { TRAFFIC_FILTER_ID } from "@shared/traffic-environment";

import { placeholderNames } from "./interpolate";
import { serializePanelSql } from "./panel-sql";

// Traffic scopes first-party tables without a placeholder, and the time
// range also shapes charts (pivots, gap filling) without one.
const ALWAYS_SHOWN = new Set([TRAFFIC_FILTER_ID, "timeRange"]);

function panelNames(panel: SqlPanel): Set<string> {
  return placeholderNames(
    serializePanelSql(panel.sql) + JSON.stringify(panel.config ?? {}),
  );
}

function reads(names: ReadonlySet<string>, filter: DashboardFilter): boolean {
  return (
    names.has(filter.id) ||
    names.has(`${filter.id}Start`) ||
    names.has(`${filter.id}End`)
  );
}

/**
 * The ids of the filters the bar shows on `activeTab`: those its panels read,
 * plus any no panel on the dashboard reads. `null` shows every filter, as on a
 * dashboard without tabs or a tab with an extension panel, which gets every
 * filter value and may read any of them.
 */
export function tabFilterIds(
  filters: readonly DashboardFilter[],
  panels: readonly SqlPanel[],
  activeTab: string | null,
): ReadonlySet<string> | null {
  if (!activeTab) return null;
  const visible = panels.filter((p) => !p.tab || p.tab === activeTab);
  if (visible.some((p) => p.chartType === "extension")) return null;
  const visibleNames = visible.map(panelNames);
  const allNames = panels.map(panelNames);
  return new Set(
    filters
      .filter(
        (filter) =>
          ALWAYS_SHOWN.has(filter.id) ||
          !allNames.some((names) => reads(names, filter)) ||
          visibleNames.some((names) => reads(names, filter)),
      )
      .map((filter) => filter.id),
  );
}
