import { csvCell } from "@agent-native/toolkit/dashboard/csv";

/**
 * A chart's query rows as CSV, every column any row has, in first-seen order.
 * `incompleteNote` becomes a last line, so a file cut short by the query never
 * reads as the whole result.
 */
export function buildChartCsv(
  rows: Record<string, unknown>[],
  incompleteNote?: string,
): string {
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (seen.has(key)) continue;
      seen.add(key);
      columns.push(key);
    }
  }
  return [
    columns.map((column) => csvCell(column)).join(","),
    ...rows.map((row) =>
      columns.map((column) => csvCell(row[column])).join(","),
    ),
    ...(incompleteNote
      ? [[csvCell(incompleteNote), ...columns.slice(1).map(() => "")].join(",")]
      : []),
  ].join("\n");
}

export function downloadCsvFile(fileName: string, csv: string): void {
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8;" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
