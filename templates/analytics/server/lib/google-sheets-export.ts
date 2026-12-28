import { executeProviderApiRequest } from "./provider-api";

export interface GoogleSheetExportInput {
  dashboardId: string;
  dashboardTitle: string;
  panelId: string;
  panelTitle: string;
  source: string;
  chartType: string | null;
  rows: Record<string, unknown>[];
  schema: { name: string; type: string }[];
  bytesProcessed?: number | undefined;
}

export interface GoogleSheetExportResult {
  spreadsheetUrl: string;
  spreadsheetId: string;
  rowCount: number;
  metadata: {
    dashboardId: string;
    dashboardTitle: string;
    panelId: string;
    panelTitle: string;
    source: string;
    chartType: string | null;
    sheetTitle: string;
    columns: string[];
    columnCount: number;
    bytesProcessed: number | null;
    provider: "google_sheets";
    updatedCells: number | null;
  };
}

type ProviderResponse = {
  ok?: boolean;
  status?: number;
  statusText?: string;
  json?: unknown;
};

function providerResponse(result: unknown, label: string): ProviderResponse {
  const response = (result as { response?: unknown } | null)?.response;
  if (!response || typeof response !== "object") {
    throw new Error(`${label} returned an unexpected response.`);
  }
  const typed = response as ProviderResponse;
  if (!typed.ok) {
    const status = typed.status ? ` HTTP ${typed.status}` : "";
    const statusText = typed.statusText ? ` ${typed.statusText}` : "";
    throw new Error(`${label} failed${status}${statusText}.`);
  }
  return typed;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function sheetCell(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : "";
  try {
    return JSON.stringify(value);
  } catch {
    return typeof value === "string" ? value : (JSON.stringify(value) ?? "");
  }
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

function normalizeSheetTitle(
  dashboardTitle: string,
  panelTitle: string,
): string {
  const title = `${dashboardTitle} - ${panelTitle}`
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim();
  return (title || "Analytics export").slice(0, 100);
}

function sheetColumnCount(
  schema: GoogleSheetExportInput["schema"],
  rows: GoogleSheetExportInput["rows"],
): string[] {
  const names = schema
    .map((column) => column.name.trim())
    .filter((name, index, columns) => name && columns.indexOf(name) === index);
  if (names.length > 0) return names;
  return Object.keys(rows[0] ?? {});
}

// Google advises keeping each Sheets request near 2 MB.
const MAX_WRITE_BYTES = 2_000_000;

type SheetRow = (string | number | boolean)[];

function writeBatches(values: SheetRow[]): SheetRow[][] {
  const batches: SheetRow[][] = [];
  let batch: SheetRow[] = [];
  let bytes = 0;
  for (const row of values) {
    // UTF-8 bytes, plus the comma that joins it to the previous row.
    const rowBytes = Buffer.byteLength(JSON.stringify(row)) + 1;
    if (batch.length > 0 && bytes + rowBytes > MAX_WRITE_BYTES) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(row);
    bytes += rowBytes;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

export async function exportDashboardPanelToGoogleSheet(
  input: GoogleSheetExportInput,
): Promise<GoogleSheetExportResult> {
  const columns = sheetColumnCount(input.schema, input.rows);
  const sheetTitle = normalizeSheetTitle(
    input.dashboardTitle,
    input.panelTitle,
  );
  const createResult = await executeProviderApiRequest({
    provider: "google_sheets",
    method: "POST",
    path: "https://sheets.googleapis.com/v4/spreadsheets",
    query: {
      fields: "spreadsheetId,spreadsheetUrl,properties.title,sheets.properties",
    },
    body: {
      properties: { title: sheetTitle },
      // A new sheet is 1000 x 26; a write past its edge fails, so size the
      // grid to the export up front.
      sheets: [
        {
          properties: {
            gridProperties: {
              rowCount: input.rows.length + 1,
              columnCount: Math.max(columns.length, 1),
            },
          },
        },
      ],
    },
  });
  const createResponse = providerResponse(
    createResult,
    "Google Sheet creation",
  );
  const created = asRecord(createResponse.json);
  const spreadsheetId =
    typeof created.spreadsheetId === "string" ? created.spreadsheetId : "";
  if (!spreadsheetId) {
    throw new Error("Google Sheet creation did not return a spreadsheet id.");
  }

  const sheets = Array.isArray(created.sheets) ? created.sheets : [];
  const firstSheet = asRecord(sheets[0]);
  const firstProperties = asRecord(firstSheet.properties);
  const actualSheetTitle =
    typeof firstProperties.title === "string" && firstProperties.title
      ? firstProperties.title
      : "Sheet1";
  let updatedCells: number | null = null;
  const spreadsheetUrl =
    typeof created.spreadsheetUrl === "string" && created.spreadsheetUrl
      ? created.spreadsheetUrl
      : `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;

  if (columns.length > 0) {
    const values: SheetRow[] = [
      columns,
      ...input.rows.map((row) =>
        columns.map((column) => sheetCell(row[column])),
      ),
    ];
    let startRow = 1;
    let totalCells = 0;
    let countedEveryBatch = true;
    for (const batch of writeBatches(values)) {
      const range = `${quoteSheetTitle(actualSheetTitle)}!A${startRow}`;
      let updateResponse: ProviderResponse;
      try {
        const updateResult = await executeProviderApiRequest({
          provider: "google_sheets",
          method: "PUT",
          path: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
          query: { valueInputOption: "RAW" },
          body: { range, majorDimension: "ROWS", values: batch },
        });
        updateResponse = providerResponse(
          updateResult,
          `Google Sheet values update at row ${startRow}`,
        );
      } catch (error) {
        throw new Error(
          `${error instanceof Error ? error.message : String(error)} The incomplete sheet stays at ${spreadsheetUrl}; delete it before retrying.`,
        );
      }
      const updated = asRecord(updateResponse.json);
      if (typeof updated.updatedCells === "number") {
        totalCells += updated.updatedCells;
      } else {
        countedEveryBatch = false;
      }
      startRow += batch.length;
    }
    updatedCells = countedEveryBatch ? totalCells : null;
  }

  return {
    spreadsheetUrl,
    spreadsheetId,
    rowCount: input.rows.length,
    metadata: {
      dashboardId: input.dashboardId,
      dashboardTitle: input.dashboardTitle,
      panelId: input.panelId,
      panelTitle: input.panelTitle,
      source: input.source,
      chartType: input.chartType,
      sheetTitle: actualSheetTitle,
      columns,
      columnCount: columns.length,
      bytesProcessed: input.bytesProcessed ?? null,
      provider: "google_sheets",
      updatedCells,
    },
  };
}
