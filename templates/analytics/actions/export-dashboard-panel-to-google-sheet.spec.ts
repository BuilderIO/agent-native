import { AgentConnectionRequiredError } from "@agent-native/core/action";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCredentialContext: vi.fn(),
  getDashboard: vi.fn(),
  builtin: vi.fn(),
  normalizeDashboardPanelQuery: vi.fn(),
  resolveAnalyticsPanelSource: vi.fn(),
  exportDashboardPanelToGoogleSheet: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getCredentialContext: mocks.getCredentialContext,
}));

vi.mock("../server/lib/dashboard-panel-query", () => ({
  isDashboardPanelSource: (value: unknown) =>
    value === "bigquery" || value === "first-party",
  normalizeDashboardPanelQuery: mocks.normalizeDashboardPanelQuery,
}));

vi.mock("../server/lib/dashboard-panel-source-resolver", () => ({
  resolveAnalyticsPanelSource: mocks.resolveAnalyticsPanelSource,
}));

vi.mock("../server/lib/open-dashboard", () => ({
  openDashboard: async (id: string, scope: unknown) => {
    const builtin = await mocks.builtin(id, scope);
    if (builtin) return { builtin };
    const saved = await mocks.getDashboard(id, scope);
    return saved ? { saved } : null;
  },
}));

vi.mock("../server/lib/google-sheets-export", () => ({
  exportDashboardPanelToGoogleSheet: mocks.exportDashboardPanelToGoogleSheet,
}));

const { default: exportDashboardPanelToGoogleSheet } =
  await import("./export-dashboard-panel-to-google-sheet");

describe("export-dashboard-panel-to-google-sheet", () => {
  const context = { userEmail: "alice@example.com", orgId: "org-1" };
  const dashboard = {
    id: "dashboard-1",
    kind: "sql",
    title: "Revenue",
    config: {
      panels: [
        {
          id: "table-1",
          title: "Recent orders",
          sql: "SELECT * FROM orders",
          source: "bigquery",
          chartType: "table",
        },
      ],
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCredentialContext.mockReturnValue(context);
    mocks.getDashboard.mockResolvedValue(dashboard);
    mocks.normalizeDashboardPanelQuery.mockReturnValue("normalized-query");
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: [{ order_id: "order-1", total: 42 }],
      schema: [
        { name: "order_id", type: "string" },
        { name: "total", type: "number" },
      ],
      truncated: false,
    });
    mocks.exportDashboardPanelToGoogleSheet.mockResolvedValue({
      spreadsheetUrl: "https://docs.google.com/spreadsheets/d/sheet-1/edit",
      spreadsheetId: "sheet-1",
      rowCount: 1,
      metadata: { panelId: "table-1" },
    });
  });

  it("exports a code-backed builtin table without a saved dashboard row", async () => {
    mocks.builtin.mockResolvedValueOnce({
      ...dashboard,
      version: "builtin-v2",
    });
    await exportDashboardPanelToGoogleSheet.run({
      dashboardId: "builtin-risk-meeting",
      panelId: "table-1",
    });
    expect(mocks.exportDashboardPanelToGoogleSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        dashboardId: "builtin-risk-meeting",
        dashboardTitle: "Revenue",
      }),
    );
  });

  it("checks dashboard access, reuses the panel resolver, and exports structured results", async () => {
    const result = await exportDashboardPanelToGoogleSheet.run({
      dashboardId: "dashboard-1",
      panelId: "table-1",
    });

    expect(mocks.getDashboard).toHaveBeenCalledWith("dashboard-1", {
      email: "alice@example.com",
      orgId: "org-1",
    });
    expect(mocks.normalizeDashboardPanelQuery).toHaveBeenCalledWith(
      "bigquery",
      "SELECT * FROM orders",
    );
    expect(mocks.resolveAnalyticsPanelSource).toHaveBeenCalledWith(
      { source: "bigquery", query: "normalized-query" },
      context,
    );
    expect(mocks.exportDashboardPanelToGoogleSheet).toHaveBeenCalledWith({
      dashboardId: "dashboard-1",
      dashboardTitle: "Revenue",
      panelId: "table-1",
      panelTitle: "Recent orders",
      source: "bigquery",
      chartType: "table",
      rows: [{ order_id: "order-1", total: 42 }],
      schema: [
        { name: "order_id", type: "string" },
        { name: "total", type: "number" },
      ],
      bytesProcessed: undefined,
    });
    expect(result).toEqual({
      spreadsheetUrl: "https://docs.google.com/spreadsheets/d/sheet-1/edit",
      spreadsheetId: "sheet-1",
      rowCount: 1,
      metadata: { panelId: "table-1" },
    });
  });

  it("applies the dashboard's current filter variables before querying", async () => {
    mocks.getDashboard.mockResolvedValue({
      ...dashboard,
      config: {
        panels: [
          {
            ...dashboard.config.panels[0],
            sql: "SELECT * FROM orders WHERE region = '{{region}}'",
          },
        ],
      },
    });

    await exportDashboardPanelToGoogleSheet.run({
      dashboardId: "dashboard-1",
      panelId: "table-1",
      filters: { region: "US" },
    });

    expect(mocks.normalizeDashboardPanelQuery).toHaveBeenCalledWith(
      "bigquery",
      "SELECT * FROM orders WHERE region = 'US'",
    );
  });

  it("rejects inaccessible or non-SQL dashboards", async () => {
    mocks.getDashboard.mockResolvedValue(null);

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "private-dashboard",
        panelId: "table-1",
      }),
    ).rejects.toMatchObject({
      message: "Dashboard not found",
      statusCode: 404,
    });
  });

  it("exports a chart panel's raw query rows", async () => {
    mocks.getDashboard.mockResolvedValue({
      ...dashboard,
      config: {
        panels: [{ ...dashboard.config.panels[0], chartType: "bar" }],
      },
    });

    await exportDashboardPanelToGoogleSheet.run({
      dashboardId: "dashboard-1",
      panelId: "table-1",
    });

    expect(mocks.exportDashboardPanelToGoogleSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        chartType: "bar",
        rows: [{ order_id: "order-1", total: 42 }],
      }),
    );
  });

  it.each([{ truncated: true }, { partial: true }])(
    "refuses to write a sheet from an incomplete result (%o)",
    async (incomplete) => {
      mocks.resolveAnalyticsPanelSource.mockResolvedValue({
        rows: [{ order_id: "order-1", total: 42 }],
        schema: [{ name: "order_id", type: "string" }],
        ...incomplete,
      });

      await expect(
        exportDashboardPanelToGoogleSheet.run({
          dashboardId: "dashboard-1",
          panelId: "table-1",
        }),
      ).rejects.toThrow("returned only part of its rows");
      expect(mocks.exportDashboardPanelToGoogleSheet).not.toHaveBeenCalled();
    },
  );

  it("counts row keys toward the cell cap when the schema is empty", async () => {
    const wideRow = Object.fromEntries(
      Array.from({ length: 30 }, (_, column) => [`c${column}`, column]),
    );
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      // 50,000 rows x 30 keys is past the 1,000,000-cell cap.
      rows: Array.from({ length: 50_000 }, () => wideRow),
      schema: [],
    });

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toThrow("too wide to export");
    expect(mocks.exportDashboardPanelToGoogleSheet).not.toHaveBeenCalled();
  });

  it("refuses results past the row cap before creating a sheet", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      rows: Array.from({ length: 100_001 }, (_, index) => ({ id: index })),
      schema: [{ name: "id", type: "number" }],
    });

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toThrow("more than 100,000 rows");
    expect(mocks.exportDashboardPanelToGoogleSheet).not.toHaveBeenCalled();
  });

  it("surfaces missing source credentials without creating a sheet", async () => {
    mocks.resolveAnalyticsPanelSource.mockResolvedValue({
      error: "missing_api_key",
      message: "Connect your BigQuery account to see this data",
    });

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toThrow("Connect your BigQuery account");
    expect(mocks.exportDashboardPanelToGoogleSheet).not.toHaveBeenCalled();
  });

  it("tells the UI to connect Google Sheets when the user has no Sheets connection", async () => {
    mocks.exportDashboardPanelToGoogleSheet.mockRejectedValue(
      new AgentConnectionRequiredError(
        "google_sheets requires an available workspace connection.",
        { provider: "google_sheets", reason: "connect" },
      ),
    );

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toMatchObject({
      errorCode: "google_sheets_not_connected",
      statusCode: 409,
      details: { reason: "connect" },
    });
  });

  it("tells the UI to reconnect Google Sheets when its authorization lapsed", async () => {
    mocks.exportDashboardPanelToGoogleSheet.mockRejectedValue(
      new AgentConnectionRequiredError(
        "Google Sheets needs to be reconnected.",
        {
          provider: "google_sheets",
          reason: "reauthorize",
        },
      ),
    );

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toMatchObject({
      errorCode: "google_sheets_not_connected",
      message: expect.stringContaining("reconnected"),
      details: { reason: "reauthorize" },
    });
  });

  it("leaves another provider's connection error unchanged", async () => {
    const error = new AgentConnectionRequiredError("Connect BigQuery.", {
      provider: "bigquery",
    });
    mocks.exportDashboardPanelToGoogleSheet.mockRejectedValue(error);

    await expect(
      exportDashboardPanelToGoogleSheet.run({
        dashboardId: "dashboard-1",
        panelId: "table-1",
      }),
    ).rejects.toBe(error);
  });

  it("requires approval and keeps arbitrary provider writes out of extensions", () => {
    expect(exportDashboardPanelToGoogleSheet.needsApproval).toBe(true);
    expect(exportDashboardPanelToGoogleSheet.toolCallable).toBe(false);
  });
});
