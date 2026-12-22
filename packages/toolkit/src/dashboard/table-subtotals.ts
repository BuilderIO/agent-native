/**
 * A rollup row's level from `config.subtotalKey`: 0 for a detail row, and for
 * a subtotal the number of grouping columns it rolls up, as the SQL
 * `GROUPING(a) + GROUPING(b)` gives it. The highest level is the grand total.
 */
export function subtotalLevel(
  row: Record<string, unknown>,
  key: string,
): number {
  const level = Number(row[key]);
  return Number.isFinite(level) && level > 0 ? level : 0;
}

function isEmptyCell(value: unknown): boolean {
  return value === null || value === undefined || String(value).trim() === "";
}

/**
 * Rollup rows leave their rolled-up columns empty; the first empty one, in
 * column order, reads `label` so a subtotal says what it is. Detail rows come
 * back as they were.
 */
export function labelSubtotalRows(
  rows: readonly Record<string, unknown>[],
  subtotalKey: string,
  columnKeys: readonly string[],
  label: string,
): Record<string, unknown>[] {
  return rows.map((row) => {
    if (subtotalLevel(row, subtotalKey) === 0) return row;
    const key = columnKeys.find((column) => isEmptyCell(row[column]));
    return key === undefined ? row : { ...row, [key]: label };
  });
}
