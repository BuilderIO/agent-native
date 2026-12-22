import {
  defineAction,
  fail,
  type ActionRunContext,
} from "@agent-native/core/action";
import { getCredentialContext } from "@agent-native/core/server/request-context";
import {
  BREAKDOWN_OVER_BYTE_CAP_ERROR,
  ROW_BREAKDOWN_MAX_BYTES_BILLED,
} from "@agent-native/toolkit/dashboard/row-breakdown";
import { z } from "zod";

import {
  BigQueryMaximumBytesBilledError,
  BigQueryQueryTimeoutError,
} from "../server/lib/bigquery";
import { withBigQueryUsageAttribution } from "../server/lib/bigquery-usage";
import {
  DASHBOARD_PANEL_SOURCES,
  normalizeDashboardPanelQuery,
} from "../server/lib/dashboard-panel-query";
import { resolveAnalyticsPanelSource } from "../server/lib/dashboard-panel-source-resolver";
import { FirstPartyAnalyticsValidationError } from "../server/lib/first-party-analytics-errors.js";
import { TRAFFIC_ENVIRONMENTS } from "../shared/traffic-environment";

export default defineAction({
  description:
    "Run one saved Analytics dashboard panel query through its configured source. This is a UI-only dashboard rendering action.",
  schema: z.object({
    source: z.enum(DASHBOARD_PANEL_SOURCES),
    query: z.unknown(),
    forceRefresh: z.boolean().optional(),
    // Interaction budgets are fixed here. The normal SQL operation retains its
    // source budget; purpose is not an authorization boundary for arbitrary SQL.
    purpose: z.enum(["row-breakdown", "panel-drilldown"]).optional(),
    environment: z.enum(TRAFFIC_ENVIRONMENTS).optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  grounding: true,
  run: async (args, actionContext?: ActionRunContext) => {
    const context = getCredentialContext();
    if (!context) {
      throw new Error("No authenticated context for query-dashboard-panel.");
    }

    if (args.environment && args.source !== "first-party") {
      fail("environment applies only to first-party panels.", {
        errorCode: "invalid_target",
        statusCode: 400,
      });
    }
    const query = normalizeDashboardPanelQuery(args.source, args.query);
    try {
      return await withBigQueryUsageAttribution(
        { workload: "dashboard-panel" },
        () =>
          resolveAnalyticsPanelSource(
            {
              source: args.source,
              query,
              ...(args.environment
                ? { trafficEnvironment: args.environment }
                : {}),
              ...(args.forceRefresh ? { forceRefresh: true } : {}),
              ...(actionContext?.signal
                ? { signal: actionContext.signal }
                : {}),
              ...(args.purpose
                ? { maxBytesBilled: ROW_BREAKDOWN_MAX_BYTES_BILLED }
                : {}),
            },
            context,
          ),
      );
    } catch (error) {
      if (args.purpose && error instanceof BigQueryMaximumBytesBilledError) {
        const gib = ROW_BREAKDOWN_MAX_BYTES_BILLED / 1024 ** 3;
        return {
          error: BREAKDOWN_OVER_BYTE_CAP_ERROR,
          message:
            args.purpose === "panel-drilldown"
              ? `These records would read more than ${gib} GiB, so they did not load. Narrow the dashboard filters or the panel's date range and try again.`
              : `This breakdown would read more than ${gib} GiB, so it did not run. Narrow the dashboard filters or the panel's date range and try again.`,
        };
      }
      if (
        args.source === "first-party" &&
        error instanceof FirstPartyAnalyticsValidationError
      ) {
        if (error.code !== "invalid_query") {
          fail(error.message, {
            errorCode: "panel_sql_rejected",
            statusCode: 422,
          });
        }
        fail("Panel SQL is invalid for the selected data source.", {
          errorCode: "invalid_panel_sql",
          statusCode: 422,
        });
      }
      if (
        (args.source === "first-party" || args.source === "postgres") &&
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "42883"
      ) {
        fail("Panel SQL is invalid for the selected data source.", {
          errorCode: "invalid_panel_sql",
          statusCode: 422,
        });
      }
      if (error instanceof BigQueryQueryTimeoutError) {
        fail(error.message, {
          errorCode: "query_timed_out",
          statusCode: 504,
        });
      }
      throw error;
    }
  },
});
