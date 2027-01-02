import { defineAction } from "@agent-native/core";
import {
  ANALYTICS_PANEL_ROWS_MAX_PAGE,
  analyticsPanelRowsRequestSchema,
  analyticsPanelRowsSchema,
} from "@agent-native/core/shared";
import { track } from "@agent-native/core/tracking";
import { z } from "zod";

import {
  fitRowsToChars,
  readDashboardPanelRows,
} from "../server/lib/panel-capture";
import {
  panelReadBudgetSchema,
  runBudgetedPanelRead,
} from "../server/lib/panel-read-action";

const ROWS_MAX_RESULT_CHARS = 200_000;

export default defineAction({
  description: `Read-only. Run one saved dashboard panel as the signed-in user, with the dashboard page's filters, and return a batch of every row its query returned, with every column (not only the ones its chart draws), plus who can open the dashboard and the panel's fingerprint. For an app that keeps the rows as records, such as a Content collection. Returns at most ${ANALYTICS_PANEL_ROWS_MAX_PAGE} rows per call: pass offset 0, then each result's nextOffset until it is null. Every batch runs the panel again, so later batches are served from Analytics' saved result. Supports line, area, bar, combo, pie, funnel, metric and table panels. Outside agents over MCP/A2A use the outside-agent BigQuery budget, as capture-dashboard-panel does, with the receipt in bigQueryBudget. Cached reads do not start a warehouse job.`,
  schema: analyticsPanelRowsRequestSchema,
  outputSchema: z.object({
    ...analyticsPanelRowsSchema.shape,
    bigQueryBudget: panelReadBudgetSchema.optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: true,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  timeoutMs: 55_000,
  maxResultChars: ROWS_MAX_RESULT_CHARS,
  run: (args, actionContext) =>
    runBudgetedPanelRead({
      route: "read-dashboard-panel-rows",
      actionContext,
      maxResultChars: ROWS_MAX_RESULT_CHARS,
      messages: {
        signedOut: "Sign in to read a dashboard panel's rows.",
        cancelled: "Reading the panel's rows was cancelled.",
        failed: "This panel's rows could not be read.",
      },
      failedCode: "rows_read_failed",
      read: (ctx) => readDashboardPanelRows(args, ctx),
      fit: fitRowsToChars,
      track: (result) =>
        track(
          "dashboard_panel_rows_read",
          {
            app_name: "analytics",
            template_name: "analytics",
            panel_type: result.panel.type,
            row_count: result.rows.length,
            total_rows: result.totalRows,
            column_count: result.columns.length,
            first_batch: result.offset === 0,
            truncated: result.truncated,
            dashboard_visibility: result.dashboard.visibility,
          },
          actionContext,
        ),
    }),
});
