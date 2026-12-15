import { defineAction } from "@agent-native/core";
import {
  analyticsPanelCaptureRequestSchema,
  analyticsPanelCaptureSchema,
} from "@agent-native/core/shared";
import { track } from "@agent-native/core/tracking";

import {
  captureDashboardPanel,
  fitCaptureToChars,
} from "../server/lib/panel-capture";
import {
  panelReadBudgetSchema,
  runBudgetedPanelRead,
} from "../server/lib/panel-read-action";

// Another app reads the whole capture, so it has to fit the result limit.
const CAPTURE_MAX_RESULT_CHARS = 50_000;

export default defineAction({
  description:
    "Read-only. Run one saved dashboard panel as the signed-in user, with the dashboard page's filters and key dates, and return its rows with the chart settings the dashboard draws them with, for another app to keep and draw with toolkit's dashboard charts, such as a chart in a Content page. Also returns who can open the dashboard and a fingerprint that changes when the panel's query or chart settings change. Supports line, area, bar, combo, pie, funnel, metric and table panels. Outside agents over MCP/A2A use the existing outside-agent BigQuery budget: daily person and organization allowances and a 50 GB per-job cap, reserved from a dry run before submission. Returns bigQueryBudget with reserved and billed costs; a budget refusal is an error, with its receipt in details.bigQueryBudget. Receipts are point-in-time snapshots; provisional is true while reservations remain unsettled or a timeout/cancellation may still be settling. Do not treat provisional billed amounts as final charges. Caller aborts return query_cancelled (499); do not automatically retry them. An over_job_cap refusal returns 422: narrow the saved filters before trying again; waiting does not change the per-job cap. Cached reads do not start a warehouse job.",
  schema: analyticsPanelCaptureRequestSchema,
  outputSchema: analyticsPanelCaptureSchema.extend({
    bigQueryBudget: panelReadBudgetSchema.optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: true,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  timeoutMs: 55_000,
  maxResultChars: CAPTURE_MAX_RESULT_CHARS,
  run: (args, actionContext) =>
    runBudgetedPanelRead({
      route: "capture-dashboard-panel",
      actionContext,
      maxResultChars: CAPTURE_MAX_RESULT_CHARS,
      messages: {
        signedOut: "Sign in to keep a dashboard panel in a page.",
        cancelled: "Panel capture was cancelled.",
        failed: "This panel could not be captured.",
      },
      failedCode: "capture_failed",
      read: (ctx) => captureDashboardPanel(args, ctx),
      fit: fitCaptureToChars,
      track: (result) =>
        track(
          "dashboard_panel_captured",
          {
            app_name: "analytics",
            template_name: "analytics",
            panel_type: result.panel.type,
            row_count: result.rows.length,
            column_count: result.columns.length,
            event_count: result.chart.events?.length ?? 0,
            truncated: result.truncated,
            dashboard_visibility: result.dashboard.visibility,
          },
          actionContext,
        ),
    }),
});
