import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCredentialContext: vi.fn(),
  normalizeDashboardPanelQuery: vi.fn(),
  resolveAnalyticsPanelSource: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getCredentialContext: mocks.getCredentialContext,
}));

vi.mock("../server/lib/dashboard-panel-query", () => ({
  DASHBOARD_PANEL_SOURCES: ["bigquery", "demo", "first-party", "program"],
  normalizeDashboardPanelQuery: mocks.normalizeDashboardPanelQuery,
}));

vi.mock("../server/lib/dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolveAnalyticsPanelSource,
}));

const { default: queryDashboardPanel } =
  await import("./query-dashboard-panel");
const { FirstPartyAnalyticsValidationError } =
  await import("../server/lib/first-party-analytics-errors.js");

describe("query-dashboard-panel first-party SQL validation", () => {
  it("returns a typed panel error for unsupported SQL functions", async () => {
    const context = { userEmail: "alice@example.com", orgId: "org-1" };
    const query =
      "SELECT APPROX_QUANTILES(event_count, 100) FROM analytics_event_daily_rollups";
    mocks.getCredentialContext.mockReturnValue(context);
    mocks.normalizeDashboardPanelQuery.mockReturnValue(query);
    mocks.resolveAnalyticsPanelSource.mockRejectedValue(
      new FirstPartyAnalyticsValidationError(
        "unsupported_function",
        "First-party analytics queries cannot call unapproved SQL function approx_quantiles",
      ),
    );

    await expect(
      queryDashboardPanel.run({ source: "first-party", query }),
    ).rejects.toMatchObject({
      errorCode: "invalid_panel_sql",
      statusCode: 422,
      message: "Panel SQL is invalid for the selected data source.",
    });
    expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledWith(
      { source: "first-party", query },
      context,
    );
  });
});
