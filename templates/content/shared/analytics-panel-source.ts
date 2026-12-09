import {
  analyticsPanelCaptureRequestSchema,
  type AnalyticsPanelCaptureRequest,
} from "@agent-native/core/shared";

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
