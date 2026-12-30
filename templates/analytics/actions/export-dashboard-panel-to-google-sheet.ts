import {
  defineAction,
  fail,
  isAgentConnectionRequiredError,
} from "@agent-native/core/action";
import { getCredentialContext } from "@agent-native/core/server/request-context";
import { z } from "zod";

import { interpolateDashboardPanelSql } from "../app/pages/adhoc/sql-dashboard/interpolate";
import {
  isDashboardPanelSource,
  normalizeDashboardPanelQuery,
} from "../server/lib/dashboard-panel-query";
import { resolveAnalyticsPanelSource } from "../server/lib/dashboard-panel-source-resolver";
import { exportDashboardPanelToGoogleSheet } from "../server/lib/google-sheets-export";
import { openDashboard } from "../server/lib/open-dashboard";
import { GOOGLE_SHEETS_NOT_CONNECTED_ERROR_CODE } from "../shared/google-sheets-export";
import {
  readTrafficFilterValue,
  TRAFFIC_FILTER_ID,
} from "../shared/traffic-environment";

type DashboardPanel = {
  id?: unknown;
  title?: unknown;
  sql?: unknown;
  source?: unknown;
  chartType?: unknown;
};

// Each export writes a new spreadsheet in batches inside one request, so the
// cell cap bounds both the payload and the function's time budget.
const MAX_EXPORT_ROWS = 100_000;
const MAX_EXPORT_CELLS = 1_000_000;

function asPanels(config: Record<string, unknown>): DashboardPanel[] {
  return Array.isArray(config.panels)
    ? config.panels.filter(
        (panel): panel is DashboardPanel =>
          Boolean(panel) && typeof panel === "object" && !Array.isArray(panel),
      )
    : [];
}

function panelFailureMessage(result: unknown): string | null {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return null;
  }
  const value = result as { error?: unknown; message?: unknown };
  if (typeof value.error !== "string" || !value.error) return null;
  return typeof value.message === "string" && value.message
    ? value.message
    : value.error;
}

export default defineAction({
  description:
    "Export one accessible Analytics SQL dashboard panel's underlying query results (any chart type, up to 100,000 rows and 1,000,000 cells) to a newly created Google Sheet in the requesting user's own Google Drive, through their personal Google Sheets connection. Charts export their raw query rows, not the drawn series. Fails instead of writing a partial sheet when the query returned only part of its rows; a source's own page limit (one BigQuery result page of about 10 MB, 5,000 rows for first-party analytics, one GA4 page) can stop an export below 100,000 rows. Returns the Sheet URL, spreadsheet id, row count, and export metadata.",
  schema: z.object({
    dashboardId: z.string().trim().min(1).describe("The SQL dashboard ID"),
    panelId: z.string().trim().min(1).describe("The panel ID"),
    filters: z.record(z.string(), z.string()).optional().default({}),
  }),
  http: { method: "POST" },
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  needsApproval: true,
  toolCallable: false,
  run: async ({ dashboardId, panelId, filters }) => {
    const context = getCredentialContext();
    if (!context) {
      throw new Error(
        "No authenticated context for export-dashboard-panel-to-google-sheet.",
      );
    }

    const opened = await openDashboard(dashboardId, {
      email: context.userEmail,
      orgId: context.orgId ?? null,
    });
    const dashboard = opened?.saved;
    if (!opened || (dashboard && dashboard.kind !== "sql")) {
      throw Object.assign(new Error("Dashboard not found"), {
        statusCode: 404,
      });
    }

    const config = dashboard ? dashboard.config : opened.builtin.config;
    const title = dashboard ? dashboard.title : opened.builtin.title;
    const panel = asPanels(config).find(
      (candidate) => candidate.id === panelId,
    );
    if (!panel) {
      throw Object.assign(new Error("Dashboard panel not found"), {
        statusCode: 404,
      });
    }
    if (!isDashboardPanelSource(panel.source)) {
      throw new Error("Dashboard panel has an unsupported data source.");
    }
    if (typeof panel.sql !== "string" && typeof panel.sql !== "object") {
      throw new Error("Dashboard panel has no query to export.");
    }

    const rawQuery =
      typeof panel.sql === "string"
        ? interpolateDashboardPanelSql(panel.sql, filters, panel)
        : panel.sql;
    const query = normalizeDashboardPanelQuery(panel.source, rawQuery);
    const trafficEnvironment = readTrafficFilterValue(
      filters[TRAFFIC_FILTER_ID],
    );
    const result = await resolveAnalyticsPanelSource(
      {
        source: panel.source,
        query,
        ...(trafficEnvironment ? { trafficEnvironment } : {}),
      },
      context,
    );
    const failure = panelFailureMessage(result);
    if (failure) throw new Error(failure);
    if (
      !result ||
      typeof result !== "object" ||
      Array.isArray(result) ||
      !("rows" in result) ||
      !Array.isArray(result.rows)
    ) {
      throw new Error("Dashboard panel query returned an invalid result.");
    }
    const queryResult = result;
    if (
      queryResult.truncated === true ||
      ("partial" in queryResult && queryResult.partial === true)
    ) {
      fail(
        "This panel's query returned only part of its rows, so the sheet would be incomplete. Narrow the dashboard filters before exporting.",
        { errorCode: "export_result_incomplete", statusCode: 422 },
      );
    }
    // Same fallback as the sheet writer: an empty schema means row keys.
    const columnCount =
      Array.isArray(queryResult.schema) && queryResult.schema.length > 0
        ? queryResult.schema.length
        : Object.keys(queryResult.rows[0] ?? {}).length;
    if (queryResult.rows.length > MAX_EXPORT_ROWS) {
      throw new Error(
        `This panel returned more than ${MAX_EXPORT_ROWS.toLocaleString()} rows. Narrow the dashboard filters before exporting.`,
      );
    }
    if (queryResult.rows.length * columnCount > MAX_EXPORT_CELLS) {
      throw new Error(
        "This panel result is too wide to export safely. Narrow the query or reduce its columns.",
      );
    }

    const exportInput = {
      dashboardId,
      dashboardTitle:
        typeof title === "string" && title.trim()
          ? title
          : "Analytics dashboard",
      panelId,
      panelTitle:
        typeof panel.title === "string" && panel.title.trim()
          ? panel.title
          : panelId,
      source: panel.source,
      chartType:
        typeof panel.chartType === "string" && panel.chartType
          ? panel.chartType
          : null,
      rows: queryResult.rows,
      schema: Array.isArray(queryResult.schema) ? queryResult.schema : [],
      bytesProcessed: queryResult.bytesProcessed,
    };
    try {
      return await exportDashboardPanelToGoogleSheet(exportInput);
    } catch (error) {
      // The panel source can also need a connection; only the Sheets one
      // sends the user to connect Google Sheets.
      if (
        isAgentConnectionRequiredError(error) &&
        error.provider === "google_sheets"
      ) {
        fail(
          error.reason === "reauthorize"
            ? "Google Sheets needs to be reconnected. Reconnect it on the Data Sources page, then export again."
            : "Google Sheets is not connected. Connect it on the Data Sources page, then export again.",
          {
            errorCode: GOOGLE_SHEETS_NOT_CONNECTED_ERROR_CODE,
            statusCode: 409,
            details: { reason: error.reason },
          },
        );
      }
      throw error;
    }
  },
});
