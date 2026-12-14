import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  executeProviderApiRequest: vi.fn(),
}));

vi.mock("./provider-api", () => ({
  executeProviderApiRequest: mocks.executeProviderApiRequest,
}));

import { exportDashboardPanelToGoogleSheet } from "./google-sheets-export";

describe("google-sheets-export", () => {
  beforeEach(() => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce({
        response: {
          ok: true,
          status: 200,
          json: {
            spreadsheetId: "sheet-1",
            spreadsheetUrl:
              "https://docs.google.com/spreadsheets/d/sheet-1/edit",
            sheets: [{ properties: { title: "Revenue - Recent orders" } }],
          },
        },
      })
      .mockResolvedValueOnce({
        response: {
          ok: true,
          status: 200,
          json: { updatedRows: 2, updatedColumns: 2, updatedCells: 4 },
        },
      });
  });

  it("creates a sheet through google_sheets OAuth and writes schema plus rows", async () => {
    const result = await exportDashboardPanelToGoogleSheet({
      dashboardId: "dashboard-1",
      dashboardTitle: "Revenue",
      panelId: "table-1",
      panelTitle: "Recent orders",
      source: "bigquery",
      rows: [
        {
          order_id: "order-1",
          total: 42,
          tags: ["new", "paid"],
          details: { region: "US" },
        },
        { order_id: "order-2", total: null, tags: [], details: null },
      ],
      schema: [
        { name: "order_id", type: "string" },
        { name: "total", type: "number" },
        { name: "tags", type: "string" },
        { name: "details", type: "string" },
      ],
      chartType: "table",
      bytesProcessed: 2048,
    });

    expect(mocks.executeProviderApiRequest).toHaveBeenNthCalledWith(1, {
      provider: "google_sheets",
      method: "POST",
      path: "https://sheets.googleapis.com/v4/spreadsheets",
      query: {
        fields:
          "spreadsheetId,spreadsheetUrl,properties.title,sheets.properties",
      },
      body: {
        properties: { title: "Revenue - Recent orders" },
        sheets: [
          {
            properties: { gridProperties: { rowCount: 3, columnCount: 4 } },
          },
        ],
      },
    });
    expect(mocks.executeProviderApiRequest).toHaveBeenNthCalledWith(2, {
      provider: "google_sheets",
      method: "PUT",
      path: "https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/'Revenue%20-%20Recent%20orders'!A1",
      query: { valueInputOption: "RAW" },
      body: {
        range: "'Revenue - Recent orders'!A1",
        majorDimension: "ROWS",
        values: [
          ["order_id", "total", "tags", "details"],
          ["order-1", 42, '["new","paid"]', '{"region":"US"}'],
          ["order-2", "", "[]", ""],
        ],
      },
    });
    expect(result).toEqual({
      spreadsheetUrl: "https://docs.google.com/spreadsheets/d/sheet-1/edit",
      spreadsheetId: "sheet-1",
      rowCount: 2,
      metadata: {
        dashboardId: "dashboard-1",
        dashboardTitle: "Revenue",
        panelId: "table-1",
        panelTitle: "Recent orders",
        source: "bigquery",
        chartType: "table",
        sheetTitle: "Revenue - Recent orders",
        columns: ["order_id", "total", "tags", "details"],
        columnCount: 4,
        bytesProcessed: 2048,
        provider: "google_sheets",
        updatedCells: 4,
      },
    });
  });

  it("does not send an invalid values request for an empty result with no columns", async () => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest.mockResolvedValue({
      response: {
        ok: true,
        status: 200,
        json: { spreadsheetId: "empty-sheet", sheets: [] },
      },
    });

    await expect(
      exportDashboardPanelToGoogleSheet({
        dashboardId: "dashboard-1",
        dashboardTitle: "Revenue",
        panelId: "table-1",
        panelTitle: "Empty",
        source: "first-party",
        chartType: "table",
        rows: [],
        schema: [],
      }),
    ).resolves.toMatchObject({
      spreadsheetId: "empty-sheet",
      rowCount: 0,
      metadata: { columns: [], updatedCells: null },
    });
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(1);
  });

  it("fails without masking provider HTTP errors", async () => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest.mockResolvedValue({
      response: { ok: false, status: 403, statusText: "Forbidden" },
    });

    await expect(
      exportDashboardPanelToGoogleSheet({
        dashboardId: "dashboard-1",
        dashboardTitle: "Revenue",
        panelId: "table-1",
        panelTitle: "Recent orders",
        source: "bigquery",
        chartType: "table",
        rows: [],
        schema: [],
      }),
    ).rejects.toThrow("Google Sheet creation failed HTTP 403 Forbidden");
  });

  it("writes a large export in batches that continue where the last one ended", async () => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce({
        response: {
          ok: true,
          status: 200,
          json: {
            spreadsheetId: "big-sheet",
            sheets: [{ properties: { title: "Sheet1" } }],
          },
        },
      })
      .mockImplementation(async ({ body }) => ({
        response: {
          ok: true,
          status: 200,
          json: { updatedCells: body.values.length },
        },
      }));
    const rows = Array.from({ length: 30_000 }, (_, index) => ({
      // Multi-byte text: each "é" is one UTF-16 unit but two UTF-8 bytes.
      note: `row ${index} ${"é".repeat(80)}`,
    }));

    const result = await exportDashboardPanelToGoogleSheet({
      dashboardId: "dashboard-1",
      dashboardTitle: "Revenue",
      panelId: "bar-1",
      panelTitle: "Notes",
      source: "bigquery",
      chartType: "bar",
      rows,
      schema: [{ name: "note", type: "string" }],
    });

    expect(
      mocks.executeProviderApiRequest.mock.calls[0]?.[0].body.sheets,
    ).toEqual([
      {
        properties: { gridProperties: { rowCount: 30_001, columnCount: 1 } },
      },
    ]);
    const writes = mocks.executeProviderApiRequest.mock.calls
      .slice(1)
      .map(([request]) => request.body);
    expect(writes.length).toBeGreaterThan(1);
    let nextRow = 1;
    for (const write of writes) {
      expect(write.range).toBe(`'Sheet1'!A${nextRow}`);
      expect(
        Buffer.byteLength(JSON.stringify(write.values)),
      ).toBeLessThanOrEqual(2_000_001);
      nextRow += write.values.length;
    }
    expect(nextRow).toBe(30_002);
    const lastWrite = writes[writes.length - 1];
    expect(lastWrite?.values[lastWrite.values.length - 1]).toEqual([
      rows[rows.length - 1]?.note,
    ]);
    expect(result.metadata).toMatchObject({
      chartType: "bar",
      updatedCells: 30_001,
    });
  });

  it("names the incomplete sheet when a write fails on the network", async () => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce({
        response: {
          ok: true,
          status: 200,
          json: {
            spreadsheetId: "big-sheet",
            sheets: [{ properties: { title: "Sheet1" } }],
          },
        },
      })
      .mockRejectedValueOnce(new Error("socket hang up"));

    await expect(
      exportDashboardPanelToGoogleSheet({
        dashboardId: "dashboard-1",
        dashboardTitle: "Revenue",
        panelId: "bar-1",
        panelTitle: "Notes",
        source: "bigquery",
        chartType: "bar",
        rows: [{ note: "one" }],
        schema: [{ name: "note", type: "string" }],
      }),
    ).rejects.toThrow(
      /socket hang up.*incomplete sheet stays at https:\/\/docs\.google\.com\/spreadsheets\/d\/big-sheet\/edit/,
    );
  });

  it("fails loudly when a later batch is rejected", async () => {
    mocks.executeProviderApiRequest.mockReset();
    mocks.executeProviderApiRequest
      .mockResolvedValueOnce({
        response: {
          ok: true,
          status: 200,
          json: {
            spreadsheetId: "big-sheet",
            sheets: [{ properties: { title: "Sheet1" } }],
          },
        },
      })
      .mockResolvedValueOnce({
        response: { ok: true, status: 200, json: { updatedCells: 1 } },
      })
      .mockResolvedValueOnce({
        response: { ok: false, status: 429, statusText: "Too Many Requests" },
      });

    await expect(
      exportDashboardPanelToGoogleSheet({
        dashboardId: "dashboard-1",
        dashboardTitle: "Revenue",
        panelId: "bar-1",
        panelTitle: "Notes",
        source: "bigquery",
        chartType: "bar",
        rows: Array.from({ length: 30_000 }, (_, index) => ({
          note: `row ${index} ${"x".repeat(80)}`,
        })),
        schema: [{ name: "note", type: "string" }],
      }),
    ).rejects.toThrow(
      /values update at row \d+ failed HTTP 429.*incomplete sheet stays at https:\/\/docs\.google\.com\/spreadsheets\/d\/big-sheet\/edit/,
    );
  });
});
