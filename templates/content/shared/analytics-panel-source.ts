import {
  analyticsPanelCaptureRequestSchema,
  type AnalyticsPanelCaptureRequest,
} from "@agent-native/core/shared";

import type { ContentAnalyticsSourceStatus } from "./api.js";

export const ANALYTICS_PANEL_SOURCE_TYPE = "analytics-panel";

export function analyticsPanelSourceTable(
  request: AnalyticsPanelCaptureRequest,
): string {
  const path = `${encodeURIComponent(request.dashboardId)}/${encodeURIComponent(request.panelId)}`;
  const filters = Object.entries(request.filters ?? {}).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  if (filters.length === 0) return path;
  return `${path}?${new URLSearchParams(filters).toString()}`;
}

function countOf(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

export function analyticsSourceStatus(
  metadata: Record<string, unknown>,
): ContentAnalyticsSourceStatus {
  const dashboard = metadata.dashboard;
  const title =
    dashboard && typeof dashboard === "object"
      ? (dashboard as { title?: unknown }).title
      : undefined;
  return {
    dashboardTitle:
      typeof title === "string" && title.trim() ? title.trim() : null,
    totalRows: countOf(metadata.totalRows),
    fetchedRowCount: countOf(metadata.fetchedRowCount),
  };
}

export function parseAnalyticsPanelSourceTable(
  sourceTable: string,
): AnalyticsPanelCaptureRequest | null {
  const [path = "", query = ""] = sourceTable.trim().split("?", 2);
  const parts = path.split("/");
  if (parts.length !== 2) return null;
  let dashboardId: string;
  let panelId: string;
  try {
    dashboardId = decodeURIComponent(parts[0] ?? "");
    panelId = decodeURIComponent(parts[1] ?? "");
    // coercion-ok: a malformed escape names no panel, and null is this parser's "names no panel"
  } catch {
    return null;
  }
  const filters = Object.fromEntries(new URLSearchParams(query));
  const parsed = analyticsPanelCaptureRequestSchema.safeParse({
    dashboardId,
    panelId,
    ...(Object.keys(filters).length > 0 ? { filters } : {}),
  });
  return parsed.success ? parsed.data : null;
}
