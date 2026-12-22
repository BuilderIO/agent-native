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

describe("query-dashboard-panel rejected first-party SQL", () => {
  it.each([
    [
      "unsupported_function",
      "First-party analytics queries cannot call unapproved SQL function approx_quantiles",
    ],
    [
      "invalid_shape",
      "Reading beta traffic needs a start date on analytics_event_daily_rollups",
    ],
  ] as const)("says what to change for %s", async (code, message) => {
    mocks.getCredentialContext.mockReturnValue({ userEmail: "a@example.com" });
    mocks.normalizeDashboardPanelQuery.mockReturnValue("SELECT 1");
    mocks.resolveAnalyticsPanelSource.mockRejectedValue(
      new FirstPartyAnalyticsValidationError(code, message),
    );

    await expect(
      queryDashboardPanel.run({ source: "first-party", query: "SELECT 1" }),
    ).rejects.toMatchObject({
      errorCode: "panel_sql_rejected",
      statusCode: 422,
      message,
    });
  });
});
