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

describe("query-dashboard-panel column type errors", () => {
  it.each([
    "function date_trunc(unknown, text) does not exist",
    "operator does not exist: text >= timestamp without time zone",
  ])(
    "returns a clear panel error for PostgreSQL SQLSTATE 42883: %s",
    async (message) => {
      const context = { userEmail: "alice@example.com", orgId: "org-1" };
      const query =
        "SELECT date_trunc('week', timestamp) FROM analytics_events";
      mocks.getCredentialContext.mockReturnValue(context);
      mocks.normalizeDashboardPanelQuery.mockReturnValue(query);
      mocks.resolveAnalyticsPanelSource.mockRejectedValue(
        Object.assign(new Error(message), { code: "42883" }),
      );

      const result = queryDashboardPanel.run({
        source: "first-party",
        query,
      });
      await expect(result).rejects.toMatchObject({
        errorCode: "invalid_panel_sql",
        statusCode: 422,
      });
      await expect(result).rejects.toThrow(
        /^Panel SQL is invalid for the selected data source\.$/,
      );
      expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledWith(
        { source: "first-party", query },
        context,
      );
    },
  );
});
