import { appendAgentChatContextToMessage } from "@agent-native/core/shared";
import { describe, expect, it } from "vitest";

import {
  draftClaimsAnalyticsMetrics,
  draftRestatesPriorEvidence,
  failedDataQueryAttemptMessage,
  GENERIC_NO_DATA_FALLBACK_MESSAGE,
  hasCatalogSearchAttempt,
  hasCompleteBigQuerySchemaSearch,
  hasCompleteBigQuerySchemaSearchMatches,
  hasCompleteEmptyBigQuerySchemaSearch,
  hasBigQueryPartialDisclosure,
  hasDashboardConstructionAttempt,
  hasEmptyFindDataResult,
  hasExplicitPartialDisclosure,
  hasCorpusWorkflowAttempt,
  hasDataQueryAttempt,
  hasFailedCorpusWorkflowEvidence,
  hasIncompleteDataEvidence,
  hasPartialBigQueryResult,
  hasScopedRosterSourceAbsenceClaim,
  hasRequestedSourceRecordEvidence,
  hasUnscopedRosterSourceAbsenceClaim,
  hasOverstatedCoverageConfidenceClaim,
  isGenericNoDataFallback,
  isNonDataTurn,
  isSafeNoDataAnalyticsResponse,
  isTrivialTurn,
  looksLikeCoverageSensitiveAnalyticsRequest,
  looksLikeDashboardConstructionRequest,
  looksLikeStrongCoverageClaim,
  looksLikeAnalyticsDataRequest,
  needsCorpusWorkflowForCoverageSensitiveRequest,
  needsSourceRecordBodyWorkflowForCoverageSensitiveRequest,
  registerGroundingActions,
  stripInjectedAnalyticsGuardContext,
} from "./real-data-actions";

registerGroundingActions([
  "account-deep-dive",
  "bigquery",
  "get-session-replay-summary",
  "get-session-replay-timeline",
  "gong-calls",
  "hubspot-deals",
  "hubspot-records",
  "jira-search",
  "list-error-issues",
  "list-session-recordings",
  "prometheus",
  "provider-api-request",
  "provider-corpus-job",
  "query-agent-native-analytics",
  "query-dbt-semantic-metric",
  "query-staged-dataset",
  "run-gong-native-insight",
  "slack-messages",
]);

describe("real data action classification", () => {
  it("treats unstructured source records as real analytics evidence", () => {
    expect(hasDataQueryAttempt([{ name: "gong-calls" }])).toBe(true);
    expect(hasDataQueryAttempt([{ name: "gong-native-insights" }])).toBe(false);
    expect(hasDataQueryAttempt([{ name: "run-gong-native-insight" }])).toBe(
      true,
    );
    expect(hasDataQueryAttempt([{ name: "slack-messages" }])).toBe(true);
  });

  it("treats broad HubSpot record lookups as real CRM evidence", () => {
    expect(hasDataQueryAttempt([{ name: "hubspot-records" }])).toBe(true);
  });

  it("treats account deep dives as real source evidence", () => {
    expect(hasDataQueryAttempt([{ name: "account-deep-dive" }])).toBe(true);
  });

  it("treats first-party observability reads as grounded incident evidence", () => {
    expect(
      hasDataQueryAttempt([
        { name: "list-session-recordings" },
        { name: "list-error-issues" },
        { name: "get-session-replay-summary" },
        { name: "get-session-replay-timeline" },
      ]),
    ).toBe(true);
  });

  it("treats connected MCP provider tools as real source evidence", () => {
    expect(
      hasDataQueryAttempt([
        { name: "mcp__codex_apps__hubspot__legacy.__search" },
      ]),
    ).toBe(true);
    expect(
      hasDataQueryAttempt([
        {
          name: "run-code",
          content: "bridgeToolsUsed: mcp__codex_apps__hubspot__legacy.__search",
        },
      ]),
    ).toBe(true);
    expect(
      hasDataQueryAttempt([
        {
          name: "run-code",
          content: "bridgeToolsUsed: provider-api-request",
        },
      ]),
    ).toBe(true);
  });

  it("does not count setup or artifact-only actions as source evidence", () => {
    expect(hasDataQueryAttempt([{ name: "data-source-status" }])).toBe(false);
    expect(hasDataQueryAttempt([{ name: "save-analysis" }])).toBe(false);
    expect(hasDataQueryAttempt([{ name: "generate-chart" }])).toBe(false);
  });

  it("requires an explicitly complete live schema result before treating a roster search as checked", () => {
    const findData = {
      name: "find-data",
      content: JSON.stringify({ results: [], truncated: true, nextPage: null }),
    };
    const partialSchema = {
      name: "search-bigquery-schema",
      content: JSON.stringify({
        mode: "table-search",
        search: "organization membership user role",
        searched: 250,
        of: 0,
        tables: [],
        truncated: true,
        nextPage: "synthetic-next-page",
      }),
    };
    const completeEmptySchema = {
      name: "search-bigquery-schema",
      content: JSON.stringify({
        mode: "table-search",
        search: "organization membership user role",
        searched: 250,
        of: 0,
        tables: [],
        truncated: false,
        nextPage: null,
      }),
    };
    const schemaWithErrors = {
      name: "search-bigquery-schema",
      content: JSON.stringify({
        mode: "table-search",
        search: "organization membership user role",
        searched: 250,
        of: 0,
        tables: [],
        errors: ["A table's metadata could not be read"],
        errorCount: 1,
        truncated: false,
        nextPage: null,
      }),
    };
    const schemaWithNoErrors = {
      name: "search-bigquery-schema",
      content: JSON.stringify({
        mode: "table-search",
        search: "organization membership user role",
        searched: 250,
        of: 0,
        tables: [],
        errors: [],
        errorCount: 0,
        truncated: false,
        nextPage: null,
      }),
    };

    expect(hasEmptyFindDataResult([findData])).toBe(true);
    expect(hasCompleteBigQuerySchemaSearch([partialSchema])).toBe(false);
    expect(hasCompleteEmptyBigQuerySchemaSearch([partialSchema])).toBe(false);
    expect(hasCompleteBigQuerySchemaSearch([completeEmptySchema])).toBe(true);
    expect(hasCompleteBigQuerySchemaSearch([schemaWithErrors])).toBe(false);
    expect(hasCompleteEmptyBigQuerySchemaSearch([schemaWithErrors])).toBe(
      false,
    );
    expect(hasCompleteBigQuerySchemaSearch([schemaWithNoErrors])).toBe(true);
    expect(hasCompleteEmptyBigQuerySchemaSearch([completeEmptySchema])).toBe(
      true,
    );
    expect(hasCompleteBigQuerySchemaSearchMatches([completeEmptySchema])).toBe(
      false,
    );
  });

  it("recognizes candidate tables only from a complete matching schema search", () => {
    const result = {
      name: "search-bigquery-schema",
      content: JSON.stringify({
        mode: "table-search",
        search: "organization membership user role",
        searched: 42,
        of: 2,
        tables: [
          { datasetId: "synthetic_dataset", tableId: "synthetic_members" },
        ],
        truncated: false,
        nextPage: null,
      }),
    };

    expect(hasCompleteBigQuerySchemaSearch([result])).toBe(true);
    expect(hasCompleteEmptyBigQuerySchemaSearch([result])).toBe(false);
    expect(hasCompleteBigQuerySchemaSearchMatches([result])).toBe(true);
  });

  it("distinguishes scoped schema absence from an unverified roster absence", () => {
    const scoped =
      "No organization membership table was found in the configured BigQuery project schema search.";
    const unscoped = "No organization membership table or source exists.";

    expect(hasScopedRosterSourceAbsenceClaim(scoped)).toBe(true);
    expect(hasUnscopedRosterSourceAbsenceClaim(scoped)).toBe(false);
    expect(hasScopedRosterSourceAbsenceClaim(unscoped)).toBe(false);
    expect(hasUnscopedRosterSourceAbsenceClaim(unscoped)).toBe(true);
  });

  it("does not count failed source reads as evidence", () => {
    expect(
      hasDataQueryAttempt([{ name: "hubspot-records", isError: true }]),
    ).toBe(false);
    expect(
      hasDataQueryAttempt([
        { name: "mcp__codex_apps__hubspot__legacy.__search", isError: true },
      ]),
    ).toBe(false);
  });

  it("does not count provider error payloads returned as normal action results", () => {
    expect(
      hasDataQueryAttempt([
        {
          name: "gong-calls",
          content: JSON.stringify({
            error: "missing_api_key",
            message: "Connect your Gong account.",
          }),
        },
      ]),
    ).toBe(false);
    expect(
      hasDataQueryAttempt([
        {
          name: "jira-search",
          content: JSON.stringify({
            error: "Jira API error 403",
            details: { missingFields: ["summary", "status"] },
          }),
        },
      ]),
    ).toBe(false);
  });

  it("still counts successful empty result sets as real evidence", () => {
    expect(
      hasDataQueryAttempt([
        {
          name: "hubspot-records",
          content: JSON.stringify({ records: [], total: 0 }),
        },
      ]),
    ).toBe(true);
    expect(
      hasDataQueryAttempt([
        {
          name: "query-agent-native-analytics",
          content: JSON.stringify({ rows: [], schema: [] }),
        },
      ]),
    ).toBe(true);
  });

  it("grounds dbt metric queries only when a successful result contains rows", () => {
    expect(
      hasDataQueryAttempt([
        {
          name: "query-dbt-semantic-metric",
          content: JSON.stringify({
            status: "success",
            rows: [{ metric_value: 42 }],
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasDataQueryAttempt([
        {
          name: "query_dbt_semantic_metric",
          content: JSON.stringify({
            status: "success",
            rows: [],
            rowCount: 0,
          }),
        },
      ]),
    ).toBe(false);
    expect(
      hasDataQueryAttempt([
        {
          name: "query-dbt-semantic-metric",
          content: JSON.stringify({
            status: "success",
            rows: [[42]],
            rowCount: 1,
          }),
        },
      ]),
    ).toBe(true);

    const emptyResultFailure = failedDataQueryAttemptMessage([
      {
        name: "query-dbt-semantic-metric",
        content: JSON.stringify({ status: "success", rows: [] }),
      },
    ]);
    expect(emptyResultFailure).toContain("returned no metric rows");
    expect(emptyResultFailure).toContain("does not mean the metric is zero");
  });

  it("requires dbt metric result pages to be continued before grounding a complete answer", () => {
    const paged = {
      name: "query_dbt_semantic_metric",
      content: JSON.stringify({
        status: "success",
        rows: [{ metric_value: 42 }],
        truncated: true,
        nextPage: "metric-results-v4.cursor.signature",
      }),
    };
    const capped = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        rows: [{ metric_value: 42 }],
        truncated: true,
        truncationReason: "query_row_cap",
      }),
    };

    expect(hasDataQueryAttempt([paged])).toBe(false);
    expect(failedDataQueryAttemptMessage([paged])).toContain(
      "Continue with the same metricName, queryId, and nextPage",
    );
    expect(hasDataQueryAttempt([capped])).toBe(false);
    expect(failedDataQueryAttemptMessage([capped])).toContain(
      "1,000-row result cap",
    );
  });

  it("continues a dbt result page that has no rows but still has a cursor", () => {
    const emptyPage = {
      name: "query_dbt_semantic_metric",
      content: JSON.stringify({
        status: "success",
        rows: [],
        truncated: true,
        nextPage: "metric-results-v5.cursor.signature",
      }),
    };

    expect(hasDataQueryAttempt([emptyPage])).toBe(false);
    const message = failedDataQueryAttemptMessage([emptyPage]);
    expect(message).toContain(
      "Continue with the same metricName, queryId, and nextPage",
    );
    expect(message).not.toContain("returned no metric rows");
  });

  it("clears a recoverable dbt status only after the same query completes", () => {
    const querySpec = {
      groupBy: [{ name: "metric_time", grain: "WEEK" }],
      timeRange: { startDate: "2026-10-05", endDate: "2026-10-11" },
    };
    const cursor = `metric-results-v5.AA.${"A".repeat(43)}`;
    const interrupted = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "provider_error",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        nextPage: cursor,
        querySpec,
      }),
    };
    const completed = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        querySpec,
        rows: [{ metric_time: "2026-10-05", activation_rate: 42 }],
        truncated: false,
      }),
    };

    expect(hasDataQueryAttempt([interrupted, completed])).toBe(true);
    expect(failedDataQueryAttemptMessage([interrupted, completed])).toBeNull();
  });

  it("clears a recoverable connection error once the same query completes", () => {
    const querySpec = {
      groupBy: [{ name: "metric_time", grain: "WEEK" }],
      timeRange: { startDate: "2026-10-05", endDate: "2026-10-11" },
    };
    const cursor = `metric-results-v5.AA.${"A".repeat(43)}`;
    const interrupted = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "connection_error",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        nextPage: cursor,
        querySpec,
        message:
          "The dbt Semantic Layer request timed out. Retry with the same metricName, queryId, and nextPage cursor to resume.",
      }),
    };
    const completed = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        querySpec,
        rows: [{ metric_time: "2026-10-05", activation_rate: 42 }],
        truncated: false,
      }),
    };

    expect(hasDataQueryAttempt([interrupted, completed])).toBe(true);
    expect(failedDataQueryAttemptMessage([interrupted, completed])).toBeNull();
  });

  it("keeps a not_found lookup when a later query answers a different metric", () => {
    const notFound = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "not_found",
        metricName: "weekly_active_users",
        searched: 3,
        of: 3,
      }),
    };
    const found = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "active_accounts",
        queryId: "synthetic-query-id",
        querySpec: {
          groupBy: [],
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
        },
        rows: [{ active_accounts: 10 }],
        truncated: false,
      }),
    };

    expect(hasDataQueryAttempt([notFound, found])).toBe(true);
    expect(failedDataQueryAttemptMessage([notFound, found])).not.toBeNull();
    expect(failedDataQueryAttemptMessage([notFound])).not.toBeNull();
  });

  it("does not clear a lookup failure with a successful query for an unrelated metric", () => {
    const notFound = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "not_found",
        metricName: "weekly_active_users",
        searched: 3,
        of: 3,
      }),
    };
    const unrelated = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "signup_count",
        queryId: "synthetic-query-id",
        querySpec: {
          groupBy: [],
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
        },
        rows: [{ signup_count: 4 }],
        truncated: false,
      }),
    };

    expect(failedDataQueryAttemptMessage([notFound, unrelated])).not.toBeNull();
  });

  it("does not clear a lookup for a longer name that only contains the replacement", () => {
    const notFound = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "not_found",
        metricName: "weekly_active_users",
        searched: 3,
        of: 3,
      }),
    };
    const search = {
      name: "find-data",
      content: JSON.stringify({
        results: [{ name: "weekly_active_accounts" }],
      }),
    };
    const replacement = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "active_accounts",
        queryId: "synthetic-query-id",
        querySpec: {
          groupBy: [],
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
        },
        rows: [{ active_accounts: 10 }],
        truncated: false,
      }),
    };

    expect(
      failedDataQueryAttemptMessage([notFound, search, replacement]),
    ).not.toBeNull();
  });

  it("keeps a lookup failure when find-data lists a replacement, so the answer discloses it", () => {
    const notFound = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "not_found",
        metricName: "weekly_active_users",
        searched: 3,
        of: 3,
      }),
    };
    const search = {
      name: "find-data",
      content: JSON.stringify({ results: [{ name: "active_accounts" }] }),
    };
    const replacement = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "active_accounts",
        queryId: "synthetic-query-id",
        querySpec: {
          groupBy: [],
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
        },
        rows: [{ active_accounts: 10 }],
        truncated: false,
      }),
    };

    expect(
      failedDataQueryAttemptMessage([notFound, search, replacement]),
    ).not.toBeNull();
  });

  it("clears a lookup failure once a later query under the same metric name returns rows", () => {
    const notFound = {
      name: "query-dbt-semantic-metric",
      toolCallId: "dbt-lookup",
      content: JSON.stringify({
        status: "not_found",
        metricName: "weekly_active_users",
        searched: 3,
        of: 3,
      }),
    };
    const sameMetric = {
      name: "query-dbt-semantic-metric",
      toolCallId: "dbt-success",
      content: JSON.stringify({
        status: "success",
        metricName: "weekly_active_users",
        queryId: "synthetic-query-id",
        querySpec: {
          groupBy: [],
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
        },
        rows: [{ weekly_active_users: 7836 }],
        truncated: false,
      }),
    };

    expect(
      failedDataQueryAttemptMessage(
        [notFound, sameMetric],
        [
          {
            name: "query-dbt-semantic-metric",
            toolCallId: "dbt-lookup",
            input: { metricName: "weekly_active_users" },
          },
          {
            name: "query-dbt-semantic-metric",
            toolCallId: "dbt-success",
            input: {
              metricName: "weekly_active_users",
              timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
              groupBy: [],
            },
          },
        ],
      ),
    ).toBeNull();
  });

  it("does not clear a metric failure with a same-name result at another scope", () => {
    const results = [
      {
        name: "query-dbt-semantic-metric",
        toolCallId: "dbt-september",
        content: JSON.stringify({
          status: "not_found",
          metricName: "weekly_active_users",
        }),
      },
      {
        name: "query-dbt-semantic-metric",
        toolCallId: "dbt-august",
        content: JSON.stringify({
          status: "success",
          metricName: "weekly_active_users",
          querySpec: {
            groupBy: [],
            timeRange: { startDate: "2026-08-01", endDate: "2026-08-31" },
          },
          rows: [{ weekly_active_users: 7836 }],
          truncated: false,
        }),
      },
    ];
    const calls = [
      {
        name: "query-dbt-semantic-metric",
        toolCallId: "dbt-september",
        input: {
          metricName: "weekly_active_users",
          timeRange: { startDate: "2026-09-01", endDate: "2026-09-30" },
          groupBy: [],
        },
      },
      {
        name: "query-dbt-semantic-metric",
        toolCallId: "dbt-august",
        input: {
          metricName: "weekly_active_users",
          timeRange: { startDate: "2026-08-01", endDate: "2026-08-31" },
          groupBy: [],
        },
      },
    ];

    expect(failedDataQueryAttemptMessage(results, calls)).not.toBeNull();
  });

  it("clears an empty continued page once the same query returns rows", () => {
    const querySpec = {
      groupBy: [{ name: "metric_time", grain: "WEEK" }],
      timeRange: { startDate: "2026-10-05", endDate: "2026-10-11" },
    };
    const cursor = `metric-results-v5.AA.${"A".repeat(43)}`;
    const emptyPage = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        nextPage: cursor,
        querySpec,
        rows: [],
        truncated: true,
      }),
    };
    const completed = {
      name: "query-dbt-semantic-metric",
      content: JSON.stringify({
        status: "success",
        metricName: "activation_rate",
        queryId: "synthetic-query-id",
        querySpec,
        rows: [{ metric_time: "2026-10-05", activation_rate: 42 }],
        truncated: false,
      }),
    };

    expect(hasDataQueryAttempt([emptyPage, completed])).toBe(true);
    expect(failedDataQueryAttemptMessage([emptyPage, completed])).toBeNull();
  });

  it("keeps a first-party query failure when a later unrelated query succeeds", () => {
    const failed = {
      name: "query-agent-native-analytics",
      isError: true,
      content:
        "[unsupported_sql; recovery=rewrite_once] Rewrite the unsupported part once.",
    };
    const completed = {
      name: "query_agent_native_analytics",
      content: JSON.stringify({
        rows: [{ signups: 42 }],
        schema: [{ name: "signups", type: "number" }],
      }),
    };

    expect(hasDataQueryAttempt([failed, completed])).toBe(true);
    expect(failedDataQueryAttemptMessage([failed, completed])).toContain(
      "unsupported_sql; recovery=rewrite_once",
    );
  });

  it("preserves safe first-party recovery guidance when no retry succeeds", () => {
    const failed = {
      name: "query-agent-native-analytics",
      isError: true,
      content:
        "[unsupported_sql; recovery=rewrite_once] Rewrite the unsupported part once.",
    };

    expect(failedDataQueryAttemptMessage([failed])).toContain(
      "unsupported_sql; recovery=rewrite_once",
    );
    expect(failedDataQueryAttemptMessage([failed])).not.toContain("secret");
  });

  it.each([
    ["ambiguous_metric", "ask which exact metric"],
    ["connection_error", "Repair the dbt workspace connection"],
    [
      "connection_selection_required",
      "select an available dbt workspace connection",
    ],
    [
      "connection_unavailable",
      "Refresh or reconnect the selected dbt workspace connection",
    ],
    ["deployment_not_ready", "Wait for a successful dbt deployment run"],
    ["empty_semantic_manifest", "no deployed semantic models or metrics"],
    ["incomplete_result", "Resume the same MetricFlow query"],
    ["metadata_truncated", "Continue the dbt metadata pagination"],
    ["no_metrics_available", "no available metrics"],
    ["permission_denied", "exact dbt permission issue"],
    ["not_found", "Confirm the exact metric name"],
    ["pending", "Resume the same MetricFlow query"],
    ["provider_error", "correct the dbt provider error"],
  ])(
    "returns status-specific recovery guidance for dbt status %s",
    (status, recovery) => {
      const result = {
        name: "query-dbt-semantic-metric",
        content: JSON.stringify({ status }),
      };

      expect(hasDataQueryAttempt([result])).toBe(false);
      expect(failedDataQueryAttemptMessage([result])).toContain(recovery);
    },
  );

  it("normalizes data query action name variants from hosted tool surfaces", () => {
    expect(
      hasDataQueryAttempt([
        {
          name: "query_agent_native_analytics",
          content: JSON.stringify({ rows: [{ count: 1 }], schema: [] }),
        },
      ]),
    ).toBe(true);
    expect(
      hasDataQueryAttempt([
        {
          name: "query agent-native analytics",
          content: JSON.stringify({ rows: [{ count: 1 }], schema: [] }),
        },
      ]),
    ).toBe(true);
  });

  it("summarizes failed data query attempts for the final guard", () => {
    const message = failedDataQueryAttemptMessage([
      {
        name: "bigquery",
        content: JSON.stringify({
          error: "bigquery_query_failed",
          message: "Unrecognized name: template",
        }),
      },
    ]);

    expect(message).toContain("I did try `bigquery`");
    expect(message).toContain("bigquery_query_failed");
  });
});

describe("analytics data request classification", () => {
  it("ignores framework-injected screen context when classifying the user ask", () => {
    const text =
      "i want a recurring job this is the .yml file\n\n" +
      "<current-screen>\n" +
      "Onboarding Progress\nCustomers in onboarding status\nMetrics dashboard\n" +
      "</current-screen>";

    expect(stripInjectedAnalyticsGuardContext(text)).toBe(
      "i want a recurring job this is the .yml file",
    );
    expect(looksLikeAnalyticsDataRequest(text)).toBe(false);
  });

  it("ignores chat context items unless an app sends the request as REAL_DATA_REQUIRED context", () => {
    const dashboardItem =
      "## Dashboard: Product signups\nUser can edit: yes\nUse the Analytics dashboard actions to inspect, edit, or restore this dashboard.";
    const ask = "Hide the setup incident on Setup completions per day.";
    const onDashboard = appendAgentChatContextToMessage(ask, dashboardItem);

    expect(stripInjectedAnalyticsGuardContext(onDashboard)).toBe(ask);
    expect(looksLikeDashboardConstructionRequest(onDashboard)).toBe(false);
    expect(
      isTrivialTurn(appendAgentChatContextToMessage("thanks!", dashboardItem)),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        appendAgentChatContextToMessage(
          "Signups by source",
          "The user wants to create a new analytics dashboard. REAL_DATA_REQUIRED: query before presenting numbers.",
        ),
      ),
    ).toBe(true);
  });

  it("keeps context markup the user typed in the request and drops only the app's block", () => {
    const ask = "<context>How many signups did we get last week?</context>";
    const dashboardItem =
      "## Dashboard: Product signups\nUser can edit: yes\nUse the Analytics dashboard actions to inspect, edit, or restore this dashboard.";

    for (const typed of [
      ask,
      "Wrap it in <context> tags: how many signups did we get last week?",
    ]) {
      expect(stripInjectedAnalyticsGuardContext(typed)).toBe(typed);
      expect(isNonDataTurn(typed)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(typed)).toBe(true);
    }
    expect(
      stripInjectedAnalyticsGuardContext(
        appendAgentChatContextToMessage(ask, dashboardItem),
      ),
    ).toBe(ask);
  });

  it("reads only the REAL_DATA_REQUIRED item when it shares the composer's context block", () => {
    const dashboardItem =
      "## Dashboard: Product signups\nUser can edit: yes\nUse the Analytics dashboard actions to inspect, edit, or restore this dashboard.";
    const panelItem =
      '## Active app context\nThe user wants to add a new panel to SQL dashboard "product-signups". REAL_DATA_REQUIRED: query before presenting numbers.';
    const ask = "Signups by plan";
    const staged = appendAgentChatContextToMessage(
      ask,
      `${dashboardItem}\n\n${panelItem}`,
    );

    expect(stripInjectedAnalyticsGuardContext(staged)).toBe(
      `${ask}\n\n${panelItem}`,
    );
    expect(looksLikeDashboardConstructionRequest(staged)).toBe(false);
  });

  it("keeps the whole REAL_DATA_REQUIRED context an app sends, including its own headings", () => {
    const rerun =
      "This is a re-run of a legacy saved analysis. REAL_DATA_REQUIRED: query before saving.\n\nInstructions:\n\n## Steps\nCount signups by plan.";
    const ask = "Re-run Signups by plan";

    expect(
      stripInjectedAnalyticsGuardContext(
        appendAgentChatContextToMessage(ask, rerun),
      ),
    ).toBe(`${ask}\n\n${rerun}`);
  });

  it("does not treat GitHub Actions workflow migrations as analytics requests", () => {
    const text =
      '<attachment name="workflow.yml">\n' +
      "on:\n  schedule:\n    - cron: '0 12 * * *'\n" +
      "jobs:\n  post-message:\n    steps:\n      - run: pnpm script\n" +
      "</attachment>\n\n" +
      "I have a GitHub action from a previous repo and wanted to create a recurring job based on this .yml file.";

    expect(looksLikeAnalyticsDataRequest(text)).toBe(false);
  });

  it("still recognizes real analytics questions after stripping context", () => {
    const text =
      "How many signups came from paid traffic last week?\n\n" +
      "<current-screen>\nSettings page\n</current-screen>";

    expect(looksLikeAnalyticsDataRequest(text)).toBe(true);
  });

  it("strips tagged and legacy A2A transport hints before classifying intent", () => {
    const request =
      "Choose one useful current customer metric and return its value.";
    const transportHint =
      "If you create a dashboard, return a concise answer instead of full transcripts.";
    const tagged = `${request}\n\n<a2a-caller-hint>\n${transportHint}\n</a2a-caller-hint>`;
    const legacy = `${request}\n\n[Note: this request comes from another app via A2A. ${transportHint}]`;

    for (const text of [tagged, legacy]) {
      expect(stripInjectedAnalyticsGuardContext(text)).toBe(request);
      expect(looksLikeCoverageSensitiveAnalyticsRequest(text)).toBe(false);
      expect(looksLikeDashboardConstructionRequest(text)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(text)).toBe(true);
    }
  });

  it("respects explicit real-data markers", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "REAL_DATA_REQUIRED: analyze Slack messages for onboarding objections",
      ),
    ).toBe(true);
  });

  it("keeps non-data app maintenance requests out of the guard", () => {
    expect(looksLikeAnalyticsDataRequest("fix the dashboard layout")).toBe(
      false,
    );
  });

  it("keeps greetings and general math questions out of the guard", () => {
    expect(looksLikeAnalyticsDataRequest("How's it going?")).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "For n = 3, 4, and 5 points in the plane, what is the maximum number of unit-distance pairs?",
      ),
    ).toBe(false);
  });

  it("does not reject source-record analysis just because it mentions integrations", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Search Gong transcripts and Pylon tickets for customers asking for a deeper Figma integration.",
      ),
    ).toBe(true);
  });

  it("does not reject source searches because quoted context mentions sharing", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        'Find any HubSpot deals with product = "fusion" and look through all Gong transcripts for examples of customers asking for the Figma MCP. The partner manager said they can share that with the team.',
      ),
    ).toBe(true);
  });

  it("does not classify generic chat/message bug reports as data requests", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "the chat keeps typing long messages that disappear",
      ),
    ).toBe(false);
  });

  it("keeps PR/code-review framing out of the guard even when it names analytics vocabulary", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Is my PR description clear about the events we track?",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "Can you review this pull request and check the diff for the signups migration?",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "Does this commit's changelog entry accurately describe the sessions fix?",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "What did the reviewer say about the release notes for this PR?",
      ),
    ).toBe(false);
  });

  it("keeps analytics questions that merely mention review or pull-request words inside the guard", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Review this dashboard and tell me the highest conversion step.",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "What was the signup conversion rate for the pull request landing page last week?",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest("How many calls did our reviewers handle?"),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest("How many signups came from each PR?"),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "Which pull request had the most conversion?",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest("Did the latest PR increase signups?"),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "What impact did this pull request have on revenue?",
      ),
    ).toBe(true);
  });

  it("keeps an explicit code-review request out of the guard even when it carries a date", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Review the signup changelog from last week.",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "Check the PR diff for the sessions migration from last month.",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest("Review signup PR from last week."),
    ).toBe(false);
  });
});

// Frozen probe: realistic RevOps asks that the pre-model retrieval and the final
// guard must both treat as data turns. Grow it from real misses; never trim it
// to make a change pass.
const DATA_ASKS = [
  "what's our NRR",
  "Q3 bookings",
  "pull the renewal list for Q4",
  "churned logos last quarter",
  "who owns Acme",
  "what's net revenue retention by segment",
  "how many signups did we get from paid last week",
  "show me pipeline by stage",
  "top 10 accounts by ARR",
  "give me the list of customers renewing in November",
  "what is our win rate this quarter",
  "which reps closed the most deals in EMEA",
  "average sales cycle for enterprise deals",
  "weekly active users trend for the last 90 days",
  "how many seats does Globex have",
  "what was gross margin in FY25",
  "forecast vs quota for Q4",
  "expansion revenue by product YTD",
  "list open opportunities over $50k",
  "which accounts are at risk of churning",
  "same but for last quarter",
  "change it to last quarter",
  "how much did we book in EMEA",
  "show renewals by owner for Q1",
  "Q2 vs Q3 ACV",
  "how often do trials convert",
  "which customers churned this year",
  "split it by owner",
  "pull the code usage for the promo code campaign last month",
  "fix the filter: how many signups used the style guide last week",
  "what's the layout of our NRR by cohort, last 6 months",
  // Metrics the vocabulary never named.
  "what's our win rate",
  "who are our top reps",
  "what's the NPS score",
  "median time to close",
  "rep leaderboard",
  "are we on track for the quarter",
  "top 5 pages by visits",
  "how is onboarding converting",
  "which features do paid users use most",
  "rank sales reps by closed won",
  "what percentage of users hit the aha moment",
  "biggest drop in activation last week",
  "what are the top themes",
  // A script or language the patterns do not read is still a data ask.
  "先月のサインアップ数は？",
  "Сколько регистраций за прошлую неделю?",
  "Combien d'inscriptions la semaine dernière ?",
  "¿Cuántos usuarios activos tuvimos ayer?",
  // Artifact and edit words inside a question about data.
  "how many dashboards did we share last month",
  "which customers opened the pricing page most",
  "which dashboards get the most views",
  "how many panels did we rename last quarter",
  "how many tickets are open",
  "delete rate for accounts last quarter",
  "update me on pipeline health",
  "update me on page views",
  "update me on tab usage",
  "add up signups by plan for October",
  "make a report of signups by plan",
  "add a chart of revenue by region",
  "add a card of signups to this dashboard",
  "add a new revenue chart",
  "create a dashboard for churn",
  // A new tab or section given a topic is a request for its contents.
  "add a tab about retention",
  "add a section on churn",
  "add a tab with signups",
  "add a tab of signups",
  "add a section with the pipeline numbers",
  "add a new tab covering renewals",
  "add a table of signups",
  // An edit that changes what is measured.
  "set the dashboard window to 30 days",
  "move the date range to the last 90 days",
  "make it EMEA only",
  "set the window to 30 days",
  "remove EMEA from this",
  "switch to the EMEA region",
  "can you do the same for enterprise only",
  "what about EMEA?",
  "and the UK?",
  "ok",
  "now exclude EMEA",
];

// Greetings, thanks, and text with nothing to read: the only turns the
// pre-model retrieval skips.
const TRIVIAL_ASKS = [
  "hello",
  "hey!",
  "hi there",
  "thanks!",
  "thank you so much",
  "perfect",
  "how's it going?",
  "hows it going",
  "k",
  "?",
  "👍",
];

// An edit, navigation, or bug report about an artifact skips the final guard
// (not the retrieval) even when a metric word is part of the artifact's name.
const ARTIFACT_ASKS = [
  "make it blue",
  "rename this chart",
  "rename this panel to Overview",
  "delete this panel",
  "hide the legend",
  "can you recolor the bars green",
  "please retitle this",
  "fix the dashboard layout",
  "refactor the sidebar component",
  "open the revenue dashboard",
  "go to the pipeline dashboard",
  "share the churn dashboard with Sam",
  "delete the old signups dashboard",
  "rename the ARR panel to Annual Recurring Revenue",
  "favorite the customers dashboard",
  "fix the layout of the accounts page",
  "the route for tickets is broken",
  "update the code that handles signups",
  "duplicate the retention dashboard",
  "refactor the funnel chart component",
  "open the customers page",
  "switch the theme to dark",
  "edit the extension so the header is sticky",
  "the sidebar component is broken",
];

// An edit whose object is a measure, dimension, grouping, filter, series, or
// source, or a value taken out of the artifact, changes what is measured, so it
// needs the lookup and the guard even though it opens like a UI edit and names
// an artifact.
const DATA_EDIT_ASKS = [
  "remove EMEA from this chart",
  "remove EMEA from chart",
  "remove refunds from chart",
  "hide churn on dashboard",
  "remove test accounts from this chart",
  "remove internal users from the dashboard",
  "hide trial accounts on this dashboard",
  "delete the churned customers from this panel",
  "exclude refunds from this chart",
  "turn off bot traffic on this chart",
  "switch off internal traffic on this dashboard",
  "make the chart ignore test accounts",
  "update the dashboard to ignore refunds",
  "hide the legend and remove EMEA from the chart",
  // A metric that merely starts with, or is named like, an artifact part.
  "remove page views from this chart",
  "remove views from this chart",
  "remove tab views from this chart",
  "remove label clicks from this chart",
  "remove the pages with low views from this chart",
  // A clause after the object narrows a group of records, whatever noun it ends in.
  "remove users who opened the settings page from this chart",
  "remove users who visited the pricing page from this chart",
  "delete sessions that reached the checkout page",
  "remove customers using the old layout from this chart",
  "remove visitors who clicked the legend",
  "remove tickets filed about the dashboard",
  "remove deals tagged with the enterprise label",
  // Only a part of the artifact is exempt, wherever it falls in the list.
  "remove the legend and EMEA from this chart",
  "remove EMEA and the legend from this chart",
  "remove the legend, the gridlines and refunds from this chart",
  "change this chart to show revenue by region",
  "can you change the chart to show conversion by source",
  "make this chart show signups by plan",
  "update the dashboard to show customers by plan",
  "update the dashboard so it shows pipeline per rep",
  "set this panel to show tickets by priority",
  "edit this panel to display revenue",
  "change this panel to plot ARR for EMEA",
  "change this chart for EMEA",
  "change the dashboard to track activation",
  "add a series for churn to this chart",
  "add a line for MRR to the chart",
  "add a column for revenue to this table",
  "please add ARR to this panel",
  "add win rate to this panel",
  "split the chart by owner",
  "change the panel to group by plan",
  "make this panel break down signups by channel",
  "make this chart compare paid vs free",
  "filter this table to enterprise",
  "change the dashboard to exclude trial accounts",
  "update this chart to include enterprise deals",
  "switch this chart to the signups metric",
  "swap the chart's source to the events table",
  "edit this panel to use the sessions dataset",
  "update the query to group by month",
  "switch the panel to the last 30 days",
  "change this chart to revenue",
  "switch this panel to ARR",
  "turn this chart into a funnel",
  "change this table to list open deals",
  "switch this panel to the sessions table",
  "add the signups series to the chart",
  // The same prepositions as a look edit, with a data operand.
  "change this chart for mobile users",
  "change this chart for 2024",
  "update the chart for enterprise accounts",
  "change the chart title and show revenue by region",
];

// Edits that change what is measured but open with words no allow-list can
// enumerate, so only the retrieval gate (any substantive turn) covers them.
const UNLISTED_DATA_EDIT_ASKS = [
  "change this chart to paid signups",
  "switch this panel to net revenue",
  "set the chart to EMEA",
  "change this chart to 2024",
  "update the chart to use the orders table",
  "make it ARR",
  "make this chart about retention",
  "fix the revenue numbers on this chart",
  "update the dashboard with the latest numbers",
  "add revenue panel to this dashboard",
  "change the dashboard to show page views",
  "switch the chart to page views",
];

// An edit of how an artifact looks or where it lives changes nothing measured.
const PRESENTATION_EDIT_ASKS = [
  "move the legend to the left",
  "resize the chart to full width",
  "make the chart bars thicker",
  "make the chart lines thicker",
  "change the chart title to Overview",
  "change the panel colors to blue",
  "set the theme to light",
  "rename this dashboard to Overview",
  "make the chart show the legend",
  "change the chart to display the title",
  "update the page layout to two columns",
  "reorder the panels",
  "turn the chart title bold",
  "share this dashboard with Alex",
  "delete the old chart",
  "hide the tooltip",
  "make the labels bigger",
  // Taking a part of the artifact out removes no value from what it measures.
  "remove this chart",
  "delete the old dashboard",
  "remove the legend",
  "hide the gridlines",
  "delete this",
  "remove it from this dashboard",
  "delete the bar chart",
  "remove the x axis",
  "remove the background color",
  "delete the revenue card",
  "turn off the legend",
  "switch off the gridlines",
  "hide the tabs",
  "disable the tooltip",
  "remove the legend from this chart",
  // The object is a look or behavior part, whatever follows it.
  "remove the x-axis",
  "hide the y-axis",
  "remove the x-axis from this chart",
  "remove the shadow from the panel",
  "remove the footer from this dashboard",
  "remove the margin around the chart",
  "turn off the animation on this chart",
  "disable animations on the dashboard",
  "disable auto-refresh on this dashboard",
  "remove everything from this page",
  "remove the legend and the gridlines",
  "hide the legend, the title and the x-axis from this chart",
  "remove the legend please",
  // How or when it goes is not what goes.
  "remove the legend completely",
  "hide the gridlines entirely",
  "remove it altogether",
  "delete this panel now",
  "remove the legend too",
  "hide the legend again",
  "remove the legend, thanks",
  "delete this chart and save",
  "remove the legend and publish",
  "delete the old chart permanently",
  "delete the old chart for good",
  "hide the legend right now",
  "remove the tooltip asap",
  "delete this panel real quick",
  // A name after called, named, or titled does not change what is removed.
  "delete the chart called Revenue",
  "remove the panel named Churn Overview",
  "delete the card named Signups",
  "hide the tab called Activation",
  "remove the section named Growth",
  "delete the dashboard called Old Pipeline",
  // More parts of a page.
  "remove the trendline from the chart",
  "remove the table from this page",
  "remove the tile from the dashboard",
  "remove the caption from this chart",
  "remove the image from this page",
  "hide the widget",
  "delete this graph",
  "remove the button from the header",
  "remove the logo from the sidebar",
  "hide the heading",
  "hide the toolbar",
  "put this chart in the Growth section",
  "drag the legend to the left",
  "swap the order of these two panels",
  "increase the padding around the panels",
  // Moving something to a tab or section places it; it creates nothing to fill.
  "move this chart to another tab on the dashboard",
  "move this chart to another tab",
  "move this chart to a new tab",
  "add this chart to a new tab",
  "move the legend to a new section",
  "move this panel into a new section",
  "duplicate this card to another tab",
  "move the funnel chart to a different tab",
  "add a new tab",
  "add a section called Growth",
  // Naming a look part adds nothing to fill with data.
  "add a border to the panel",
  "make the chart background a lighter color",
  "change the panel color to a darker color",
  // A size, device, theme, audience, or new name after by, for, or to.
  "resize the chart by 20%",
  "move the legend by 10px",
  "make the chart bigger for mobile",
  "make the chart wider for dark mode",
  "make the legend smaller for the team",
  "make the chart font bigger for review",
  "rename the chart to Revenue Overview",
  "rename the panel to Revenue by Region",
  'rename the chart to "Top Customers by ARR"',
  "retitle this panel to Weekly Active Users",
  // A data-model word heading an artifact's name is not what the edit applies.
  "open the data sources page",
  "go to the metrics page",
  "open the queries page",
  "share the sources page with Sam",
  "rename the metrics dashboard",
  "refactor the query component",
  "add the revenue dashboard to my favorites",
  "move this chart to the signups dashboard",
];

// General asks: retrieval may run, but a draft without figures passes the guard
// (see "realDataFinalGuard turn classification").
const GENERAL_ASKS = [
  "write me a haiku about autumn",
  "what's 15% of 240",
  "explain how a left join works",
  "can you review my PR",
  "how do I connect HubSpot",
  "what does MRR mean",
  "what's the status of the Revenue dashboard",
  "the chat keeps typing long messages that disappear",
];

describe("analytics turn classification probe", () => {
  it.each(DATA_ASKS)("treats %j as a data ask", (ask) => {
    expect(isNonDataTurn(ask)).toBe(false);
  });

  it.each(TRIVIAL_ASKS)("skips retrieval and the guard for %j", (ask) => {
    expect(isTrivialTurn(ask)).toBe(true);
    expect(isNonDataTurn(ask)).toBe(true);
  });

  // Retrieval is relevance-gated, so it runs for every substantive turn,
  // including the artifact edits and the data edits no allow-list can list.
  it.each([
    ...DATA_ASKS,
    ...GENERAL_ASKS,
    ...ARTIFACT_ASKS,
    ...DATA_EDIT_ASKS,
    ...PRESENTATION_EDIT_ASKS,
    ...UNLISTED_DATA_EDIT_ASKS,
  ])("runs retrieval for the substantive turn %j", (ask) => {
    expect(isTrivialTurn(ask)).toBe(false);
  });

  it.each(ARTIFACT_ASKS)("treats the artifact ask %j as non-data", (ask) => {
    expect(isNonDataTurn(ask)).toBe(true);
  });

  it.each(DATA_EDIT_ASKS)(
    "treats the data-changing edit %j as a data ask",
    (ask) => {
      expect(isNonDataTurn(ask)).toBe(false);
    },
  );

  it.each(PRESENTATION_EDIT_ASKS)(
    "treats the presentation edit %j as non-data",
    (ask) => {
      expect(isNonDataTurn(ask)).toBe(true);
    },
  );

  it.each(GENERAL_ASKS)("leaves %j to the guard's figure check", (ask) => {
    expect(isNonDataTurn(ask)).toBe(false);
  });

  it("keeps a data ask whose wording merely mentions UI words", () => {
    // The old anywhere-in-the-text negative list ("fix", "code", "style",
    // "layout", "route") dropped these.
    for (const ask of [
      "pull the code usage for the promo code campaign last month",
      "what's the layout of our NRR by cohort, last 6 months",
    ]) {
      expect(isNonDataTurn(ask)).toBe(false);
    }
  });

  it("keeps the real-data marker authoritative over the UI-edit denylist", () => {
    expect(
      isNonDataTurn("change it. REAL_DATA_REQUIRED: signups by plan"),
    ).toBe(false);
    expect(
      isNonDataTurn("delete the old dashboard. REAL_DATA_REQUIRED: signups"),
    ).toBe(false);
    expect(isTrivialTurn("REAL_DATA_REQUIRED")).toBe(false);
  });

  it("ignores framework-injected screen context when classifying the ask", () => {
    expect(
      isNonDataTurn(
        "open the revenue dashboard\n\n<current-screen>\nRevenue by region, last 90 days\n</current-screen>",
      ),
    ).toBe(true);
    expect(
      isTrivialTurn(
        "thanks!\n\n<current-screen>\nRevenue by region, last 90 days\n</current-screen>",
      ),
    ).toBe(true);
  });
});

describe("draftClaimsAnalyticsMetrics qualitative verdicts", () => {
  it("ignores fenced code but detects unsupported claims in surrounding prose", () => {
    const sql = "```sql\nSELECT COUNT(*) AS signups FROM events\n```";
    expect(draftClaimsAnalyticsMetrics(sql)).toBe(false);
    expect(draftClaimsAnalyticsMetrics(`Signups rose last week.\n${sql}`)).toBe(
      true,
    );
    expect(draftClaimsAnalyticsMetrics(`${sql}\nSignups were 42.`)).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("~~~sql\nSELECT COUNT(*) FROM events\n~~~"),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics(
        "````sql\n```\nSELECT COUNT(*) FROM events\n```\n````",
      ),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics(
        "```sql\nSELECT COUNT(*) FROM events\n```sql\nSignups were 42.",
      ),
    ).toBe(true);
  });

  it("detects factual claims in non-SQL fences and conservatively handles incomplete SQL", () => {
    for (const draft of [
      "```text\nSignups were 42.\n```",
      "```\nSignups were 42.\n```",
      '```json\n{"signups": 42}\n```',
      "```text\n```sql\nSELECT COUNT(*) FROM events\n```\nSignups were 42.\n```",
      "```sql\nSELECT COUNT(*) FROM events\nSignups were 42.",
    ]) {
      expect(draftClaimsAnalyticsMetrics(draft)).toBe(true);
    }
  });

  it("detects claims in SQL comments and literal result projections", () => {
    for (const draft of [
      "```sql\nSELECT COUNT(*) FROM events; -- Signups were 42.\n```",
      "```sql\n/* Signups were 42. */ SELECT COUNT(*) FROM events\n```",
      "```sql\nSELECT 42 AS signups\n```",
      "```sql\nSELECT 42 AS total\n```",
      "```sql\nSELECT 42\n```",
      "```sql\nSELECT 42 AS `signups`\n```",
      "```sql\nSELECT 'Signups were 42.'\n```",
    ])
      expect(draftClaimsAnalyticsMetrics(draft)).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics(
        "```sql\nSELECT COUNT(*) AS signups FROM events",
      ),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics(
        "````sql\n```\nSELECT COUNT(*) FROM events\n```\n````",
      ),
    ).toBe(false);
  });

  it("does not mistake grouping and ordering ordinals for returned figures", () => {
    for (const sql of [
      "SELECT category, COUNT(*) AS signups FROM events GROUP BY 1 ORDER BY 1, 2",
      "SELECT category, COUNT(*) AS signups FROM events GROUP BY 1, 2 ORDER BY 1, 2 DESC",
    ])
      expect(draftClaimsAnalyticsMetrics(`\`\`\`sql\n${sql}\n\`\`\``)).toBe(
        false,
      );
    expect(
      draftClaimsAnalyticsMetrics(
        "```sql\nSELECT category, COUNT(*) FROM events GROUP BY 1 ORDER BY 1, 2 -- 42 users\n```",
      ),
    ).toBe(true);
  });

  it.each([
    "WITH params AS (SELECT 1 AS threshold) SELECT COUNT(*) AS signups FROM events",
    "SELECT COUNT(*) AS total FROM events WHERE value = $1",
    "SELECT revenue + 42 AS adjusted FROM events",
    "SELECT 100 * revenue / total AS ratio FROM events",
    "SELECT CAST(revenue AS NUMERIC) FROM events",
    "SELECT CAST(revenue AS NUMERIC(10,2)) AS signups FROM events",
    "SELECT revenue::decimal(12, 4) FROM events",
    "SELECT NULL::numeric(10,2) AS missing",
    "SELECT COUNT(*) FROM events WHERE value > (SELECT 1)",
    "SELECT COUNT(*) FILTER (WHERE value > (SELECT 1)) FROM events",
    "SELECT category FROM events GROUP BY category HAVING COUNT(*) > (SELECT 2)",
    "SELECT a.id FROM a JOIN b ON b.id = a.id AND b.count > (SELECT 0)",
    "SELECT category FROM events WHERE category IN (1, 2, 3)",
    "SELECT COALESCE(value, 2, 3) AS value FROM events",
    "SELECT IF(category IN (1, 2), COALESCE(value, 3), 4) FROM events",
    "SELECT 1 IN (1, 2) AS matches FROM events",
    "SELECT category FROM events WHERE value IN (SELECT value FROM events WHERE category IN (1, 2))",
    "SELECT category FROM events WHERE EXISTS (SELECT 1 FROM events)",
    "SELECT category FROM events WHERE value IN (SELECT 1 UNION ALL SELECT 2)",
    "SELECT category /* outer /* SELECT 42 AS value */ SELECT 99 AS value */ FROM events",
    "SELECT category FROM events /* outer /* inner */ SELECT 42 AS value */",
    "SELECT 100 * revenue / amount AS ratio FROM events",
    "SELECT (100 * revenue / amount) AS ratio FROM events",
    "SELECT 'text, 42' AS label FROM events",
    "SELECT 'isn''t SELECT 42' AS label FROM events",
    "SELECT E'quoted \\' SELECT 42' AS label FROM events",
    "SELECT 'quoted \\' SELECT 42' AS label FROM events",
    "SELECT 'note \\' , 42 -- example' AS value",
    "SELECT COALESCE(value, 2, 3) FROM events WHERE category IN (1, 2) AND label = 'quoted \\' text'",
    "SELECT (SELECT COALESCE(value, 42) FROM events) AS value",
    "SELECT 42 + amount AS value FROM events",
    "SELECT $tag$SELECT 42$tag$ AS label FROM events",
    'SELECT "select, 42" FROM events',
    "SELECT `select, 42` FROM events",
    "SELECT category /* select 42, */ FROM events",
    "SELECT category FROM events -- select 42,\nWHERE value IN (1, 2)",
  ])(
    "does not treat SQL arguments, predicates, strings or comments as projections: %s",
    (sql) => {
      expect(draftClaimsAnalyticsMetrics(`\`\`\`sql\n${sql}\n\`\`\``)).toBe(
        false,
      );
    },
  );

  it.each([
    "SELECT 42::int AS signups",
    "SELECT CAST(42 AS INT64) AS signups",
    "SELECT CAST(42 AS NUMERIC(10,2)) AS signups",
    "SELECT 42::numeric(10,2) AS signups",
    "SELECT (20 + 22)::decimal(12, 3) signups",
    "SELECT COUNT(*) FROM events WHERE value > (SELECT 1) UNION ALL SELECT 42::numeric(10,2)",
    "SELECT CAST(42 AS NUMERIC(10)) AS signups FROM events WHERE value > (SELECT 1)",
    "SELECT DISTINCT ON (category) 42 AS signups FROM events",
    "SELECT 42 & 15 AS signups",
    "SELECT 0x2 AS signups",
    "SELECT CASE WHEN TRUE THEN 42 ELSE 0 END AS signups",
    "SELECT payload #- '{key}', 42 AS signups FROM events",
    "WITH a AS (SELECT 42 AS n), b AS (SELECT n AS x FROM a) SELECT x FROM b",
    "SELECT DISTINCT 42 AS value",
    "SELECT ALL -1.5e+3 AS value",
    "SELECT 1e3 AS value",
    "SELECT category, .5E-2 AS value FROM events",
    "SELECT category, ((42)) AS value FROM events",
    "SELECT 42 + 0 AS value",
    "SELECT (42 + 0) * -2 AS value",
    "SELECT '\\', 42 AS value",
    "SELECT 'quoted \\' text', 42 AS value",
    "SELECT E'quoted \\' text', 42 AS value",
    "SELECT (SELECT COALESCE(value, 42) FROM (SELECT 1e3 AS value)) AS value",
    "WITH sample AS (SELECT 42 AS value) SELECT value FROM sample",
    "SELECT value FROM (SELECT DISTINCT 1e3 AS value)",
    "SELECT (SELECT 42) AS value",
    'SELECT 42 "signups"',
    "SELECT 42 `signups`",
    "SELECT payload #>> '{plan}' AS plan, 42 AS x FROM events",
    "SELECT category, 42 AS value FROM events WHERE category IN (1, 2)",
    "SELECT category FROM events UNION ALL SELECT 42 AS category",
  ])("detects numeric SQL result projections: %s", (sql) => {
    expect(draftClaimsAnalyticsMetrics(`\`\`\`sql\n${sql}\n\`\`\``)).toBe(true);
  });

  it("treats an unterminated dollar quote as opaque even with many distinct tags", () => {
    const tags = Array.from(
      { length: 1000 },
      (_, index) => `$tag${index}$`,
    ).join(" ");
    expect(
      draftClaimsAnalyticsMetrics(
        `\`\`\`sql\nSELECT ${tags} SELECT 42\n\`\`\``,
      ),
    ).toBe(false);
  });

  it.each(["postgres", "postgresql", "psql", "bigquery"])(
    "distinguishes %s examples from claimed results",
    (dialect) => {
      const fence = (sql: string) => "~~~" + dialect + "\n" + sql + "\n~~~";
      expect(
        draftClaimsAnalyticsMetrics(
          fence("SELECT COUNT(*) AS total FROM events"),
        ),
      ).toBe(false);
      expect(draftClaimsAnalyticsMetrics(fence("SELECT 42 AS total"))).toBe(
        true,
      );
      expect(
        draftClaimsAnalyticsMetrics(
          fence("SELECT 1 FROM events WHERE FALSE -- 42 users"),
        ),
      ).toBe(true);
    },
  );

  it("preserves factual claims in SQL comments and surrounding prose", () => {
    for (const draft of [
      "```sql\nSELECT value FROM events WHERE value IN (1, 2) -- 42 users\n```",
      "```sql\nSELECT value FROM events /* Signups were 42. */\n```",
      "```sql\nSELECT 100 * revenue / total AS ratio FROM events -- signups rose\n```",
      "Signups were 42.\n```sql\nSELECT value FROM events WHERE value IN (1, 2)\n```",
    ]) {
      expect(draftClaimsAnalyticsMetrics(draft)).toBe(true);
    }
  });

  it("treats a qualitative verdict about a metric as a claim", () => {
    expect(
      draftClaimsAnalyticsMetrics("Signup conversion was strong last week."),
    ).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("Signups performed poorly this week."),
    ).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("Revenue spiked after the launch."),
    ).toBe(true);
    expect(draftClaimsAnalyticsMetrics("Signups rose last week.")).toBe(true);
    expect(draftClaimsAnalyticsMetrics("Sessions went up this month.")).toBe(
      true,
    );
    expect(draftClaimsAnalyticsMetrics("Revenue is down.")).toBe(true);
    expect(draftClaimsAnalyticsMetrics("Signups up 12% this week.")).toBe(true);
  });

  it("treats ordinary evaluative adjectives about a metric as a claim", () => {
    expect(
      draftClaimsAnalyticsMetrics("Signup conversion was excellent last week."),
    ).toBe(true);
    expect(draftClaimsAnalyticsMetrics("Retention looks healthy.")).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("The signups dashboard looks solid now."),
    ).toBe(false);
  });

  it("does not treat a chart position edit as an up/down trend claim", () => {
    expect(
      draftClaimsAnalyticsMetrics("I moved the sessions chart up 2 rows."),
    ).toBe(false);
  });

  it("treats a metric stated before its figure as a claim", () => {
    expect(
      draftClaimsAnalyticsMetrics("The week before that, signups were 480."),
    ).toBe(true);
    expect(draftClaimsAnalyticsMetrics("Conversion: 4.2")).toBe(true);
  });

  it("does not treat an edit summary with the same verbs as a claim", () => {
    expect(
      draftClaimsAnalyticsMetrics(
        "I improved the dashboard layout and saved it.",
      ),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics(
        "The signup dashboard was improved and saved.",
      ),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics("Set the sessions panel at 3 columns."),
    ).toBe(false);
    expect(
      draftClaimsAnalyticsMetrics(
        "Confirmed — this is the agreed instrumentation specification, not a live analytics result.",
      ),
    ).toBe(false);
  });
});

describe("draftRestatesPriorEvidence", () => {
  const prior = {
    toolResults: [
      {
        name: "bigquery",
        content: '{"rows":[{"signups":1234,"week":"2026-08-24"}]}',
      },
    ],
    text: 'SELECT COUNT(*) AS signups FROM events WHERE week = "2026-08-24"\n{"rows":[{"signups":1234,"week":"2026-08-24"}]}\nSignups for the week of 2026-08-24 were 1,234.',
  };

  it("accepts a draft whose figures and metrics all come from the prior turn, across comma formatting", () => {
    expect(
      draftRestatesPriorEvidence(
        "So 1,234 signups in the week of 2026-08-24.",
        prior,
      ),
    ).toBe(true);
  });

  it("rejects a draft that states a figure the results never produced", () => {
    expect(
      draftRestatesPriorEvidence("The week before was 980 signups.", prior),
    ).toBe(false);
  });

  it("rejects a prior figure re-attributed to a metric that turn never named", () => {
    expect(
      draftRestatesPriorEvidence(
        "Paying customers were 1,234 this month.",
        prior,
      ),
    ).toBe(false);
  });

  it("rejects a draft with no figures rather than passing it vacuously", () => {
    expect(draftRestatesPriorEvidence("Signups were higher.", prior)).toBe(
      false,
    );
  });

  it("ignores figures that only appear in failed results", () => {
    expect(
      draftRestatesPriorEvidence("Signups were 980.", {
        toolResults: [
          { name: "bigquery", isError: true, content: '{"error":"980 rows"}' },
        ],
        text: "signups 980",
      }),
    ).toBe(false);
  });
});

describe("coverage-sensitive analytics request classification", () => {
  const broadProviderQuestion =
    'Find any closed won deal in HubSpot where products = "fusion", then for all those deals look through all Gong call transcripts after close and let me know if you surface anything around Figma MCP.';

  it("flags broad provider searches where absence matters", () => {
    expect(
      looksLikeCoverageSensitiveAnalyticsRequest(broadProviderQuestion),
    ).toBe(true);
    expect(
      looksLikeCoverageSensitiveAnalyticsRequest(
        "Search all Pylon tickets and Gong transcripts for any examples of customers asking for a deeper Figma integration.",
      ),
    ).toBe(true);
  });

  it("does not flag ordinary bounded metric questions as coverage-sensitive", () => {
    expect(
      looksLikeCoverageSensitiveAnalyticsRequest(
        "Show weekly signup trends for the last 30 days.",
      ),
    ).toBe(false);
  });

  it("keeps metadata-only questions out of coverage-sensitive handling", () => {
    expect(
      looksLikeCoverageSensitiveAnalyticsRequest(
        "What Gong and HubSpot tables are available?",
      ),
    ).toBe(false);
  });

  it("distinguishes bounded convenience reads from corpus-capable workflows", () => {
    expect(
      hasCorpusWorkflowAttempt([
        { name: "hubspot-deals" },
        { name: "gong-calls" },
      ]),
    ).toBe(false);
    expect(hasCorpusWorkflowAttempt([{ name: "provider-api-request" }])).toBe(
      true,
    );
    expect(hasCorpusWorkflowAttempt([{ name: "provider-corpus-job" }])).toBe(
      true,
    );
    expect(hasCorpusWorkflowAttempt([{ name: "query-staged-dataset" }])).toBe(
      true,
    );
    expect(hasCorpusWorkflowAttempt([{ name: "run-code" }])).toBe(false);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content:
            'bridgeToolsUsed: provider-api-request\n\nstdout:\n{"rows":10}',
        },
      ]),
    ).toBe(true);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content:
            'bridgeToolsUsed: query-staged-dataset\n\nstdout:\n{"rows":10}',
        },
      ]),
    ).toBe(true);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content:
            'const calls = await providerFetchAll("gong", "/calls", { pagination: { maxPages: 20 } });',
        },
      ]),
    ).toBe(false);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content:
            'const rows = await appAction("query-staged-dataset", { datasetId });',
        },
      ]),
    ).toBe(false);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content: "Processed rows from hubspot-deals and gong-calls.",
        },
      ]),
    ).toBe(false);
    expect(
      hasCorpusWorkflowAttempt([{ name: "mcp__gong__search_transcripts" }]),
    ).toBe(true);
    expect(
      hasCorpusWorkflowAttempt([
        {
          name: "run-code",
          content: "bridgeToolsUsed: mcp__gong__search_transcripts",
        },
      ]),
    ).toBe(true);
  });

  it("requires a corpus workflow for coverage-sensitive answers unless partial coverage is explicit", () => {
    const shortcutOnly = [{ name: "hubspot-deals" }, { name: "gong-calls" }];

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText: "I found zero mentions of Figma MCP in the transcripts.",
        toolResults: shortcutOnly,
      }),
    ).toBe(true);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "Partial coverage: I only inspected the first 19 calls and found zero mentions.",
        toolResults: shortcutOnly,
      }),
    ).toBe(false);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "This is a partial answer based on the first 20 calls; I found zero mentions.",
        toolResults: shortcutOnly,
      }),
    ).toBe(false);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText: "Partial coverage. I found zero mentions.",
        toolResults: shortcutOnly,
      }),
    ).toBe(true);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "I need a provider API/corpus workflow, or I need to label the answer as partial with exact inspected counts and gaps.",
        toolResults: shortcutOnly,
      }),
    ).toBe(true);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText: "I fetched the full cohort and found one mention.",
        toolResults: [
          { name: "hubspot-deals" },
          { name: "provider-corpus-job" },
        ],
      }),
    ).toBe(false);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText: "I fetched the full cohort and found one mention.",
        toolResults: [
          { name: "hubspot-deals" },
          { name: "provider-api-request" },
          { name: "run-code" },
        ],
      }),
    ).toBe(false);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "I checked the shortcut results with code and found nothing.",
        toolResults: [
          { name: "hubspot-deals" },
          { name: "gong-calls" },
          { name: "run-code" },
        ],
      }),
    ).toBe(true);

    expect(
      needsCorpusWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText: "I fetched provider pages in code and found one mention.",
        toolResults: [
          { name: "hubspot-deals" },
          {
            name: "run-code",
            content:
              'bridgeToolsUsed: provider-api-request\n\nstdout:\n{"searched":1000}',
          },
        ],
      }),
    ).toBe(false);
  });

  it("does not let container metadata satisfy requested source-record body searches", () => {
    const metadataCorpusResult = {
      name: "provider-corpus-job",
      content: JSON.stringify({
        job: { status: "completed" },
        source: {
          provider: "gong",
          mode: "paginated-search",
          request: { method: "GET", path: "/calls" },
          pagination: { itemsPath: "calls" },
          search: { textPaths: ["title", "content.brief"] },
        },
        coverage: { itemsProcessed: 13_885, totalHits: 0 },
      }),
    };

    expect(
      hasRequestedSourceRecordEvidence(broadProviderQuestion, [
        metadataCorpusResult,
      ]),
    ).toBe(false);
    expect(
      needsSourceRecordBodyWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "No mentions were found in any Gong transcripts across the full available corpus.",
        toolResults: [metadataCorpusResult],
      }),
    ).toBe(true);
  });

  it("accepts raw source-record body corpus evidence for coverage-sensitive claims", () => {
    const transcriptCorpusResult = {
      name: "provider-corpus-job",
      content: JSON.stringify({
        job: { status: "completed" },
        source: {
          provider: "gong",
          mode: "batch-search",
          request: { method: "POST", path: "/calls/transcript" },
          batch: {
            itemBodyPath: "filter.callIds",
            responseItemsPath: "callTranscripts",
          },
          search: { textPaths: ["transcript"], idPaths: ["callId"] },
        },
        coverage: { itemsProcessed: 1_100, totalHits: 214 },
        sampleHits: [{ id: "call-1", path: "transcript.sentences.0.text" }],
      }),
    };

    expect(
      hasRequestedSourceRecordEvidence(broadProviderQuestion, [
        transcriptCorpusResult,
      ]),
    ).toBe(true);
    expect(
      needsSourceRecordBodyWorkflowForCoverageSensitiveRequest({
        userText: broadProviderQuestion,
        finalText:
          "I found 214 hits in 183 Gong transcripts across the full available corpus.",
        toolResults: [transcriptCorpusResult],
      }),
    ).toBe(false);
  });
});

describe("metadata and data-dictionary questions (should NOT force a provider call)", () => {
  it("does not flag 'what tables are available' as a data request", () => {
    expect(
      looksLikeAnalyticsDataRequest("what tables are available in BigQuery?"),
    ).toBe(false);
  });

  it("does not flag 'which sources are connected' as a data request", () => {
    expect(looksLikeAnalyticsDataRequest("which sources are connected?")).toBe(
      false,
    );
  });

  it("does not flag metric definition questions as data requests", () => {
    expect(
      looksLikeAnalyticsDataRequest("what does conversion rate mean?"),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "how is revenue defined in the data dictionary?",
      ),
    ).toBe(false);
  });

  it("does not flag schema inspection as a data request", () => {
    expect(
      looksLikeAnalyticsDataRequest("describe the events table schema"),
    ).toBe(false);
    expect(looksLikeAnalyticsDataRequest("list the columns in dim_deals")).toBe(
      false,
    );
  });

  it("does not flag source availability questions as data requests", () => {
    expect(
      looksLikeAnalyticsDataRequest("which providers are configured?"),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest("show me available data sources"),
    ).toBe(false);
  });

  it("still flags real metric queries that happen to mention tables", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "how many signups happened last week in the signups table?",
      ),
    ).toBe(true);
  });

  it("flags provider payment questions as live analytics requests", () => {
    expect(
      looksLikeAnalyticsDataRequest("what were our Stripe payments last week?"),
    ).toBe(true);
  });

  it("does not flag payment connection setup as a live analytics request", () => {
    expect(
      looksLikeAnalyticsDataRequest("how do I connect Stripe payments?"),
    ).toBe(false);
  });

  it("does not classify provider configuration help as a live analytics request", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "How do I configure revenue reports in Stripe?",
      ),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "Can you check my Stripe payment settings?",
      ),
    ).toBe(false);
  });
});

describe("isGenericNoDataFallback", () => {
  it("matches the exact canned fallback sentence", () => {
    expect(isGenericNoDataFallback(GENERIC_NO_DATA_FALLBACK_MESSAGE)).toBe(
      true,
    );
  });

  it("matches case-insensitively and ignores surrounding whitespace", () => {
    expect(
      isGenericNoDataFallback(
        `  ${GENERIC_NO_DATA_FALLBACK_MESSAGE.toUpperCase()}  `,
      ),
    ).toBe(true);
  });

  it("does not match unrelated safe no-data responses", () => {
    expect(
      isGenericNoDataFallback(
        "I can't retrieve this data right now because BigQuery credentials are not configured.",
      ),
    ).toBe(false);
  });
});

describe("safe no-data analytics responses", () => {
  it("allows explicit unavailable-source answers without forcing another retry", () => {
    expect(
      isSafeNoDataAnalyticsResponse(
        "I can't retrieve this data right now because BigQuery credentials are not configured.",
      ),
    ).toBe(true);
  });

  it("allows clarification questions without unsupported result claims", () => {
    expect(
      isSafeNoDataAnalyticsResponse(
        "Which data source should I use for signups: GA4 or BigQuery?",
      ),
    ).toBe(true);
  });

  it("does not let the generic guard fallback bypass a source-query retry", () => {
    expect(
      isSafeNoDataAnalyticsResponse(
        "I can't provide a grounded analytics result yet because no real data-source query ran successfully. Tell me which source to use or connect the missing source, and I'll run it before giving numbers or source-record conclusions.",
      ),
    ).toBe(false);
  });

  it("blocks unsupported metric claims", () => {
    expect(
      isSafeNoDataAnalyticsResponse("The data shows 42 signups last week."),
    ).toBe(false);
  });
});

describe("incomplete evidence detection", () => {
  it("detects aborted and timed-out data source reads", () => {
    expect(
      hasIncompleteDataEvidence([
        {
          name: "gong-calls",
          content: "Error running gong-calls: Run aborted",
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          isError: true,
          content: "Tool call timed out",
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            response: {
              status: 429,
              ok: false,
              headers: { "retry-after": "3600" },
              json: { errors: ["Access key API calls limit exceeded"] },
            },
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            response: {
              json: {
                calls: [{ id: 1 }],
                records: { cursor: "page-2" },
              },
            },
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            response: {
              json: {
                calls: [{ id: 1, cursor: "speaker-cursor" }],
              },
            },
          }),
        },
      ]),
    ).toBe(false);
  });

  it("reads a complete result's truncated: false as complete", () => {
    expect(
      hasIncompleteDataEvidence([
        {
          name: "query-dbt-semantic-metric",
          content: JSON.stringify({
            status: "success",
            metricName: "builder_signups",
            rows: [{ BUILDER_SIGNUPS: 1234 }],
            rowCount: 1,
            truncated: false,
            queryId: "query-1",
            source: "dbt-semantic-layer",
          }),
        },
      ]),
    ).toBe(false);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "run-code",
          content: JSON.stringify({
            ok: false,
            error: "Error running gong-calls: Run aborted",
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({ status: 429, message: "quota exhausted" }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            error: { code: 429, message: "Quota exceeded" },
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "bigquery",
          content: JSON.stringify({ rows: [{ status: 429, requests: 12 }] }),
        },
      ]),
    ).toBe(false);
  });

  it("detects structured truncation and pagination hints", () => {
    expect(
      hasIncompleteDataEvidence([
        {
          name: "run-code",
          content: JSON.stringify({
            ok: true,
            rows: [{ id: 1 }],
            truncated: true,
          }),
        },
      ]),
    ).toBe(true);
    expect(
      hasIncompleteDataEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            response: {
              json: {
                data: [{ id: 1 }],
                nextCursor: "abc",
              },
            },
          }),
        },
      ]),
    ).toBe(true);
  });

  it("treats BigQuery warning rows as partial evidence", () => {
    const toolResults = [
      {
        name: "bigquery",
        content: JSON.stringify({
          rows: [{ count: 42 }],
          partial: true,
          warnings: [{ reason: "other", message: "One shard was unavailable" }],
        }),
      },
    ];

    expect(hasPartialBigQueryResult(toolResults)).toBe(true);
    expect(hasIncompleteDataEvidence(toolResults)).toBe(true);
    expect(
      hasPartialBigQueryResult([
        {
          name: "bigquery",
          content: JSON.stringify({ rows: [{ count: 42 }], partial: false }),
        },
      ]),
    ).toBe(false);
    expect(
      hasPartialBigQueryResult([
        {
          name: "bigquery",
          content: JSON.stringify({ rows: [{ count: 42 }], truncated: true }),
        },
      ]),
    ).toBe(true);
    const truncatedResult = {
      name: "bigquery",
      content:
        '{"rows":[{"value":"large synthetic row"}],"partial":true\n\n...[truncated — full result was 200\u202f000 chars; only first 50\u202f000 shown]',
    };
    expect(hasPartialBigQueryResult([truncatedResult])).toBe(true);
    expect(
      hasBigQueryPartialDisclosure(
        "The BigQuery tool output was truncated, so displayed rows may omit results and the reported count is partial.",
        [truncatedResult],
      ),
    ).toBe(true);
    expect(
      hasBigQueryPartialDisclosure("BigQuery returned 42 rows.", [
        truncatedResult,
      ]),
    ).toBe(false);
  });

  it("requires every meaningful BigQuery warning to be disclosed", () => {
    const toolResults = [
      {
        name: "bigquery",
        content: JSON.stringify({
          rows: [{ count: 42 }],
          partial: true,
          warnings: [
            { reason: "other", message: "One shard was unavailable" },
            {
              reason: "resourcesExceeded",
              message: "A regional partition was skipped due to quota",
            },
          ],
        }),
      },
    ];

    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result and warned that one shard was unavailable.",
        toolResults,
      ),
    ).toBe(false);
    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result and warned about the shard.",
        toolResults,
      ),
    ).toBe(false);
    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result. Warning: one shard was returned, and the retry details are in the quota dashboard.",
        [
          {
            name: "bigquery",
            content: JSON.stringify({
              partial: true,
              warnings: [
                {
                  reason: "other",
                  message:
                    "One shard was unavailable; retry after quota failure",
                },
              ],
            }),
          },
        ],
      ),
    ).toBe(false);
    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result. Warning: one shard was unavailable; a regional partition was skipped due to quota.",
        toolResults,
      ),
    ).toBe(true);
    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result. Warning: one shard was unavailable; a regional partition was skipped due to quota. The returned total is complete.",
        toolResults,
      ),
    ).toBe(false);

    const malformedWarningResults = [
      {
        name: "bigquery",
        content: JSON.stringify({
          partial: true,
          warnings: [
            { reason: "other", message: "One shard was unavailable" },
            { reason: "other" },
          ],
        }),
      },
    ];
    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result with a warning; the row cap may omit additional rows. One shard was unavailable.",
        malformedWarningResults,
      ),
    ).toBe(false);

    expect(
      hasBigQueryPartialDisclosure(
        "BigQuery returned a partial result; the row cap may omit additional rows.",
        [
          {
            name: "bigquery",
            content: JSON.stringify({ partial: true, warnings: [] }),
          },
        ],
      ),
    ).toBe(true);
  });

  it("recognizes strong coverage claims but allows explicit partial wording", () => {
    expect(
      looksLikeStrongCoverageClaim("I found zero mentions in the transcripts."),
    ).toBe(true);
    expect(
      looksLikeStrongCoverageClaim("I reviewed every call in the cohort."),
    ).toBe(true);
    expect(
      looksLikeStrongCoverageClaim(
        "The dbt metric query did not complete, so there is no owner-approved figure for active accounts yet.",
      ),
    ).toBe(false);
    expect(
      looksLikeStrongCoverageClaim(
        "We checked the complete cohort of records.",
      ),
    ).toBe(true);
    expect(
      hasExplicitPartialDisclosure(
        "This is partial: I only inspected the first 20 calls.",
      ),
    ).toBe(true);
    expect(
      hasExplicitPartialDisclosure(
        "I reviewed 10 of 25 accounts; the remaining accounts are not covered.",
      ),
    ).toBe(true);
    expect(
      hasExplicitPartialDisclosure(
        "I limited the query to closed won Fusion deals and found zero mentions.",
      ),
    ).toBe(false);
    expect(
      hasExplicitPartialDisclosure(
        "The coverage is limited to the first 20 calls.",
      ),
    ).toBe(true);
    expect(
      hasExplicitPartialDisclosure("The dataset is not yet complete."),
    ).toBe(true);
    expect(
      hasExplicitPartialDisclosure("The review is not yet complete."),
    ).toBe(false);
  });

  it("detects failed corpus workflows and overstated full-coverage confidence", () => {
    expect(
      hasFailedCorpusWorkflowEvidence([
        {
          name: "run-code",
          content: "exitCode: 1\n\nstderr:\nUnhandled error: fetch failed",
        },
      ]),
    ).toBe(true);
    expect(
      hasFailedCorpusWorkflowEvidence([
        {
          name: "provider-api-request",
          content: "Error running provider-api-request: fetch failed",
        },
      ]),
    ).toBe(true);
    expect(
      hasFailedCorpusWorkflowEvidence([
        {
          name: "provider-api-request",
          content: JSON.stringify({
            response: {
              status: 429,
              ok: false,
              json: { errors: ["Too Many Requests"] },
            },
          }),
        },
      ]),
    ).toBe(true);

    expect(
      hasOverstatedCoverageConfidenceClaim(
        "No mentions were found in any Gong transcripts across the full available corpus. This is a defensible absence claim.",
      ),
    ).toBe(true);
    expect(
      hasOverstatedCoverageConfidenceClaim(
        "Partial coverage: I found 0 matches in the 200 calls inspected; this is not exhaustive.",
      ),
    ).toBe(false);
    expect(
      hasOverstatedCoverageConfidenceClaim(
        "Partial coverage: I found 0 matches in the 200 calls inspected; this is a defensible interim read.",
      ),
    ).toBe(false);
    expect(
      hasOverstatedCoverageConfidenceClaim(
        "I reviewed the complete cohort, but the review is not yet complete.",
      ),
    ).toBe(true);
  });

  it("treats a Company A template clone for Company B as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a new dashboard for Company B using the Company A User Usage Analytics dashboard as a template",
      ),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        "Use the same source data as Company A, filter for Company B",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Replicate the DevRel Leaderboard dashboard for the sales team",
      ),
    ).toBe(true);
  });

  it("does not read a ruled-out write as a dashboard build", () => {
    for (const request of [
      "Read-only. Don't create, edit or duplicate any dashboard. Which data sources are connected for this workspace right now?",
      "Read-only follow-up to a failed task. Please run the SELECT below exactly once more. If jobComplete is false, poll that same job; do not submit a new job. Don't run any other query, and don't save or create any dashboard, analysis, panel or staged dataset.\n\n```sql\nSELECT source, COUNT(DISTINCT user_id) AS users FROM signups WHERE DATE(createdDate) >= '2026-09-21' GROUP BY source\n```",
      "Do not save, create, edit or duplicate any dashboard, analysis, or panel. Return every result row verbatim.",
      "Without saving or creating a dashboard, count signups by week for October.",
      "Never edit DevRel Leaderboard v3 or any dashboard Jason or Steve own. Count signups by source.",
      "You don't have to create a dashboard; just tell me which sources are connected.",
      "Do not use a dashboard template; just list the connected sources.",
      "You can't create a dashboard; just list the connected sources.",
      "I don't want you to create or edit any dashboard. Which sources are connected?",
      "You won't need to edit any dashboard. Count signups by week.",
      "No dashboard template needed. Count signups by plan.",
      "Don't create or edit any dashboard; just copy the numbers into your reply.",
      "Don't create a dashboard; just refresh the numbers.",
      "Don't create a dashboard; just copy it into your reply.",
      "Don't create a dashboard; just make it a short table.",
      "Don't create a dashboard; just make a copy of the revenue numbers into your reply.",
      "Don't create a dashboard; just make one table with the numbers.",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    }
  });

  it("keeps a dashboard build stated beside a ruled-out write", () => {
    for (const request of [
      "Don't create a new dashboard, just update the Revenue dashboard to show signups by plan",
      "Don't make a new dashboard; update the Revenue dashboard to show signups by plan",
      "Don't edit the Growth dashboard and build a new Sales dashboard instead",
      "Without changing the layout, build a copy of the Revenue dashboard for EMEA",
      "Build a signups dashboard without editing the existing Growth dashboard",
      "Create a dashboard for signups and don't include test accounts",
      "Don't touch the existing one: build a new Sales dashboard for EMEA",
      "Avoid duplicating the Revenue dashboard — create a new Sales dashboard",
      "Avoid duplicating the Revenue dashboard - create a new Sales dashboard",
      "Don't build it from scratch, use the Revenue dashboard as a template",
      "Don't create a dashboard. Build one instead",
      "Don't edit the Revenue dashboard but build one for Sales",
      "Don't edit the Revenue dashboard; duplicate it for EMEA",
      "Don't change the Revenue dashboard, make a copy for EMEA",
      "Don't create a dashboard, I want you to build a new Sales dashboard",
      "Don't edit the Growth dashboard, we'd like you to create one for Sales",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    }
  });

  it("does not treat an automation targeting a dashboard as dashboard construction", () => {
    const request =
      "Create an automation for the Revenue dashboard and run it every morning";

    expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
    expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
  });

  it("does not treat dashboard-triggered automations as dashboard construction", () => {
    for (const request of [
      "Create a workflow triggered by dashboard changes",
      "Create an automation when the dashboard changes",
    ]) {
      expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    }
  });

  it("keeps automation terms in dashboard metrics from suppressing construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a dashboard showing automation conversion rate",
      ),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a dashboard for cron job success rates",
      ),
    ).toBe(true);
  });

  it("preserves dashboard construction in compound dashboard and automation requests", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a dashboard for the sales team and schedule an automation to email it every morning",
      ),
    ).toBe(true);
  });

  it("preserves elliptical dashboard clauses beside an automation", () => {
    for (const request of [
      "Create an automation, then a dashboard",
      "Create an automation plus a dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
    }
  });

  it("does not treat dashboard automation compounds as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Build a dashboard automation to email it every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest("Update the dashboard automation"),
    ).toBe(false);
    expect(
      looksLikeAnalyticsDataRequest(
        "Create a dashboard automation to refresh the Revenue dashboard every morning",
      ),
    ).toBe(false);
  });

  it("keeps automation-themed dashboards as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Build an automation dashboard tracking Zapier failure rates",
      ),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest("Create a workflow dashboard"),
    ).toBe(true);
  });

  it("preserves a separate dashboard request beside dashboard automation", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a sales dashboard and a dashboard automation to email it each morning",
      ),
    ).toBe(true);
  });

  it("preserves explicit dashboard construction beside a scheduled refresh", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a Sales dashboard with a scheduled refresh",
      ),
    ).toBe(true);
  });

  it("preserves dashboard clauses after nested automation actions", () => {
    for (const request of [
      "Create an automation to refresh the Revenue dashboard, build a Sales dashboard",
      "Create an automation to refresh the Revenue dashboard and build a Sales dashboard",
      "Create an automation to refresh Revenue dashboard plus build Sales dashboard",
      "Create an automation to refresh the Revenue dashboard but build a Sales dashboard",
      "Create an automation for dashboard refresh and build a Sales dashboard",
      "Create an automation for dashboard refresh, then build a Sales dashboard",
      "Create an automation for dashboard refresh, but build a Sales dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    }
  });

  it("does not treat dashboard-targeting automation names as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation for our dashboard",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a daily lead summary automation for the Sales dashboard",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a Revenue dashboard email automation",
      ),
    ).toBe(false);
  });

  it("keeps qualified automation subjects as dashboard construction", () => {
    for (const request of [
      "Create a workflow performance dashboard",
      "Build an automation health dashboard",
      "Create a cron job reliability dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    }
  });

  it("preserves template-based dashboard construction beside automation", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Use the existing dashboard as a template and update the dashboard automation",
      ),
    ).toBe(true);
  });

  it("does not treat nested dashboard actions as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation to refresh the Revenue dashboard every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a job that refreshes the dashboard",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation to clone the Revenue dashboard template every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a dashboard automation to clone the Revenue dashboard template",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation using the Revenue dashboard template every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation for the Revenue dashboard using a template",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation to build a dashboard with a scheduled refresh",
      ),
    ).toBe(false);
  });

  it("preserves long and automation-first dashboard construction requests", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a quarterly revenue retention forecast dashboard and schedule an automation to email it",
      ),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation and a dashboard",
      ),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation, build a sales dashboard",
      ),
    ).toBe(true);
  });

  it("does not treat bare cron automation requests as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a cron to email the Revenue dashboard daily",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Set up cron to refresh the Revenue dashboard daily",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Schedule the Revenue dashboard refresh via cron",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Refresh the Revenue dashboard via cron every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Run the Revenue dashboard refresh on a cron schedule",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest("Schedule a dashboard refresh"),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Schedule a dashboard refresh every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Schedule the dashboard to refresh daily",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Schedule a refresh of the Revenue dashboard every morning",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Schedule a daily refresh of the dashboard",
      ),
    ).toBe(false);
    for (const request of [
      "Could you schedule a dashboard refresh every morning?",
      "Can you schedule the Revenue dashboard to refresh daily?",
      "Create a scheduled refresh of the Revenue dashboard",
      "Configure a scheduled refresh for the Revenue dashboard",
      "Update the Revenue dashboard on a cron schedule",
      "Create a dashboard refresh job",
      "Create a dashboard refresh schedule",
      "Create a job to refresh the dashboard",
      "Set up a job for the dashboard",
      "Create a job for the dashboard",
      "Create a job that refreshes the dashboard",
      "Create a dashboard scheduled refresh",
      "Create a recurring dashboard refresh",
      "Refresh the dashboard every morning",
      "Have the dashboard refresh every morning",
      "Run the dashboard refresh every morning",
      "Refresh the dashboard every 15 minutes",
      "Run the dashboard refresh hourly",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    }
  });

  it("classifies dashboard refresh jobs and schedules as automation requests", () => {
    for (const request of [
      "Create a dashboard refresh job",
      "Create a dashboard refresh schedule",
      "Create a job to refresh the dashboard",
      "Set up a job for the dashboard",
      "Create a schedule for the dashboard",
      "Create a job that refreshes the dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
    }
    expect(
      looksLikeDashboardConstructionRequest("Create a scheduled dashboard"),
    ).toBe(true);
  });

  it("keeps refresh-rate questions as analytics requests", () => {
    for (const request of [
      "What is the dashboard refresh rate via cron?",
      "Show the dashboard refresh rate via cron for the past week.",
      "What is the refresh rate of the dashboard?",
      "Show the refresh rate of the dashboard",
      "What is the dashboard refresh frequency?",
      "What is the widget refresh frequency?",
      "What is the dashboard update rate?",
      "What is the update rate of the dashboard?",
      "How frequently does the dashboard refresh?",
      "What is the dashboard refresh interval?",
      "How often does the dashboard update?",
      "What is the refresh frequency of the dashboard?",
      "What is the update frequency of the dashboard?",
      "How often is the dashboard refreshed?",
      "What is the dashboard’s refresh frequency?",
      "What is the frequency of dashboard refreshes?",
      "What is the frequency of dashboard updates?",
      "Tell me the dashboard refresh rate",
      "How often does the Revenue dashboard refresh?",
      "What is the refresh frequency for my dashboard?",
      "What is the refresh interval for our dashboard?",
      "Tell me the refresh frequency of our dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("keeps schedule dimensions as analytics requests", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Show the conversion rate by schedule for our automations",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "What is the schedule and conversion rate for our workflows?",
      ),
    ).toBe(true);
  });

  it("keeps dashboard automation analytics questions as data requests", () => {
    for (const request of [
      "Show me the dashboard automation conversion rate",
      "How many dashboard automation runs failed?",
      "What is the dashboard automation run count?",
      "Show dashboard automation run count",
      "How many dashboard automation executions occurred?",
      "How many dashboard automations ran?",
      "What is the run count for dashboard automations?",
      "How many dashboard automation job counts are there?",
      "What is the number of dashboard automations?",
      "How many dashboard automations are scheduled?",
      "How many scheduled dashboard automations are there?",
      "Are scheduled dashboard automations active?",
      "Show active dashboard automations",
      "List paused dashboard automations",
      "Show active automations for the Sales dashboard",
      "List paused workflows for the dashboard",
      "How many dashboard automations are there?",
      "How many automation dashboards exist?",
      "What is the status of dashboard automations?",
      "Show dashboard automation status",
      "Tell me the dashboard automation status",
      "Are dashboard automations active?",
      "Create a report showing dashboard automation status",
      "Create a report showing the number of dashboard automations",
      "Build a chart of dashboard automation executions",
      "Build a chart of dashboard automation conversion rates",
      "Create a metric for dashboard automation conversion rate",
      "Create a report showing dashboard automation failure rates",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("keeps automation-first dashboard questions on the analytics path", () => {
    for (const request of [
      "How many automations are scheduled for the dashboard?",
      "How many automations run the Sales dashboard?",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("keeps dashboard refresh job counts on the analytics path", () => {
    const request = "How many failed dashboard refresh jobs are there?";

    expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
  });

  it("does not treat bare dashboard status as analytics", () => {
    for (const request of [
      "What is the status of the dashboard?",
      "What is the state of the Revenue dashboard?",
    ]) {
      expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
    }
    expect(
      looksLikeAnalyticsDataRequest(
        "What is the status of the Revenue dashboard automation?",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "What is the status of the dashboard? Show revenue",
      ),
    ).toBe(true);
  });

  it("keeps report framing as analytics intent around workflow terms", () => {
    expect(
      looksLikeAnalyticsDataRequest(
        "Create a report showing conversion rate by workflow",
      ),
    ).toBe(true);
    expect(
      looksLikeAnalyticsDataRequest(
        "Create a report of automation conversion rates",
      ),
    ).toBe(true);
  });

  it("keeps report-framed refresh-rate requests as analytics requests", () => {
    for (const request of [
      "Create a report showing the dashboard refresh rate",
      "Create a report of the dashboard refresh rate for the past week.",
      "Create a report of the refresh rate of the dashboard",
      "Create a chart showing the refresh rate of the dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("preserves a following dashboard build after a refresh-rate report", () => {
    const request =
      "Create a report showing the dashboard refresh rate, then build a Sales dashboard";

    expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
  });

  it("preserves a preceding dashboard build beside a refresh-rate query", () => {
    for (const request of [
      "Build a Sales dashboard and show the dashboard refresh rate",
      "Build a Sales dashboard, then show the dashboard refresh rate",
      "Build a Sales dashboard. What is the dashboard refresh rate?",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("preserves a dashboard build after a semicolon refresh-rate report", () => {
    const request =
      "Create a report showing the dashboard refresh rate; build a Sales dashboard";

    expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
  });

  it("preserves analytics intent in a clause after an automation request", () => {
    for (const request of [
      "Create an automation to send the weekly summary. What was the conversion rate last week?",
      "Create an automation and show the conversion rate last week",
      "Create an automation, then show the conversion rate last week",
      "What was the conversion rate last week? Then create an automation to send it",
      "Create an automation to send the weekly summary and tell me the revenue",
    ]) {
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("preserves a later dashboard build after a sentence-boundary refresh-rate question", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "What is the refresh rate of the dashboard? Then build a Sales dashboard",
      ),
    ).toBe(true);
  });

  it("preserves modified follow-up dashboard builds after refresh-rate questions", () => {
    for (const request of [
      "What is the dashboard refresh rate and also build a Sales dashboard",
      "What is the dashboard refresh rate and then please build a Sales dashboard",
      "What is the dashboard refresh rate? Please build a Sales dashboard",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(true);
    }
  });

  it("preserves an elliptical dashboard target after a refresh-rate report", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a report showing the dashboard refresh rate and a Sales dashboard",
      ),
    ).toBe(true);
  });

  it("does not treat analytics dashboard follow-ups as construction", () => {
    for (const request of [
      "What is the dashboard refresh rate and dashboard performance?",
      "Show the dashboard refresh rate and dashboard metrics",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
      expect(looksLikeAnalyticsDataRequest(request)).toBe(true);
    }
  });

  it("does not treat a dashboard template input as dashboard construction", () => {
    for (const request of [
      "Use a dashboard template to create an automation",
      "Use the dashboard template for an automation",
      "Use the existing dashboard template for an automation",
    ]) {
      expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    }
  });

  it("masks compound actions inside an automation", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation to refresh and update the Revenue dashboard",
      ),
    ).toBe(false);
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a workflow to update, refresh, and rename the Revenue dashboard",
      ),
    ).toBe(false);
  });

  it("bounds long automation classifier inputs", () => {
    const request = `Create an automation to ${"refresh ".repeat(10_000)}finish`;

    expect(looksLikeDashboardConstructionRequest(request)).toBe(false);
    expect(looksLikeAnalyticsDataRequest(request)).toBe(false);
  });

  it("keeps automation dashboards that use a template as construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create an automation dashboard using a template",
      ),
    ).toBe(true);
  });

  it("keeps named dashboards as dashboard construction", () => {
    expect(
      looksLikeDashboardConstructionRequest(
        "Create a dashboard called Automation Health",
      ),
    ).toBe(true);
  });

  it("still treats a plain numeric analytics question as a data request, not construction", () => {
    expect(
      looksLikeAnalyticsDataRequest("What was our conversion rate last week?"),
    ).toBe(true);
    expect(
      looksLikeDashboardConstructionRequest(
        "What was our conversion rate last week?",
      ),
    ).toBe(false);
  });

  it("accepts dashboard reference and inspection actions as construction progress", () => {
    expect(
      hasDashboardConstructionAttempt([
        { name: "get-sql-dashboard", content: '{"id":"company-a-analysis"}' },
      ]),
    ).toBe(true);
    expect(
      hasDashboardConstructionAttempt([
        {
          name: "get-explorer-dashboard",
          content: '{"id":"company-a-explorer"}',
        },
      ]),
    ).toBe(true);
    expect(
      hasDashboardConstructionAttempt([
        { name: "search-dashboard-references", content: "[]" },
      ]),
    ).toBe(true);
    expect(
      hasDashboardConstructionAttempt([
        { name: "get-extension", content: "{}" },
      ]),
    ).toBe(true);
    expect(hasDashboardConstructionAttempt([{ name: "bigquery" }])).toBe(false);
    expect(hasDashboardConstructionAttempt([])).toBe(false);
  });

  it("recognizes catalog/dashboard-reference discovery as a search attempt", () => {
    expect(
      hasCatalogSearchAttempt([
        { name: "search-analytics-query-catalog", content: "[]" },
      ]),
    ).toBe(true);
    expect(
      hasCatalogSearchAttempt([
        { name: "search-dashboard-references", content: "[]" },
      ]),
    ).toBe(true);
    expect(
      hasCatalogSearchAttempt([
        {
          name: "search-analytics-query-catalog",
          isError: true,
          content: "boom",
        },
      ]),
    ).toBe(false);
    expect(hasCatalogSearchAttempt([{ name: "bigquery" }])).toBe(false);
    expect(hasCatalogSearchAttempt([])).toBe(false);
    expect(hasCatalogSearchAttempt(undefined)).toBe(false);
  });

  it("does not treat authoring/saving a dashboard or extension alone as construction progress", () => {
    expect(
      hasDashboardConstructionAttempt([
        { name: "update-dashboard", content: "{}" },
      ]),
    ).toBe(false);
    expect(
      hasDashboardConstructionAttempt([
        { name: "mutate-dashboard", content: "{}" },
      ]),
    ).toBe(false);
    expect(
      hasDashboardConstructionAttempt([
        { name: "create-extension", content: "{}" },
      ]),
    ).toBe(false);
    expect(
      hasDashboardConstructionAttempt([
        { name: "update-extension", content: "{}" },
      ]),
    ).toBe(false);
    expect(
      hasDashboardConstructionAttempt([
        { name: "get-extension", content: "{}" },
        { name: "update-dashboard", content: "{}" },
      ]),
    ).toBe(true);
    expect(
      hasDashboardConstructionAttempt([
        { name: "get-sql-dashboard", content: "{}" },
        { name: "create-extension", content: "{}" },
      ]),
    ).toBe(true);
  });

  it("still blocks inventing metrics without a data query", () => {
    expect(draftClaimsAnalyticsMetrics("Company B has 12,450 users")).toBe(
      true,
    );
    expect(
      draftClaimsAnalyticsMetrics("Company B signups increased last week"),
    ).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("Company B had zero signups last week"),
    ).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics(
        "I've cloned the Company A extension for Company B. What org id should I filter on?",
      ),
    ).toBe(false);
  });

  it("treats a qualitative trend claim as a claim, not just an explicit number", () => {
    expect(draftClaimsAnalyticsMetrics("signups increased last week")).toBe(
      true,
    );
    expect(draftClaimsAnalyticsMetrics("traffic dropped this week")).toBe(true);
    expect(
      draftClaimsAnalyticsMetrics("sessions are trending up recently"),
    ).toBe(true);
    expect(draftClaimsAnalyticsMetrics("usage is higher than last month")).toBe(
      true,
    );
    expect(draftClaimsAnalyticsMetrics("churn was lower than expected")).toBe(
      true,
    );
    expect(draftClaimsAnalyticsMetrics("what's the trend for signups?")).toBe(
      false,
    );
  });
});
