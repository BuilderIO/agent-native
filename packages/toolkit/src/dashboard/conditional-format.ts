import type {
  ColumnConditionalFormat,
  ConditionalFormatRule,
  ConditionalTone,
} from "./sql-dashboard-types.js";
import { tableQuantity } from "./table-columns.js";

/** A tinted cell: its tone and, for a scale, how strongly (1 or 2). */
export interface ConditionalCellTint {
  tone: ConditionalTone;
  strength: 1 | 2;
}

/** The lowest and highest number in a column, or null with fewer than two. */
export interface ColumnRange {
  min: number;
  max: number;
}

export function conditionalColumnRange(
  rows: readonly Record<string, unknown>[],
  key: string,
): ColumnRange | null {
  let min = Infinity;
  let max = -Infinity;
  let count = 0;
  for (const row of rows) {
    const value = tableQuantity(row[key]);
    if (value === null) continue;
    count += 1;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return count >= 2 ? { min, max } : null;
}

function ruleMatches(value: unknown, rule: ConditionalFormatRule): boolean {
  const cell = tableQuantity(value);
  const target =
    typeof rule.value === "number" ? rule.value : tableQuantity(rule.value);
  if (rule.op === "=" || rule.op === "!=") {
    const equal =
      cell !== null && target !== null
        ? cell === target
        : value !== null &&
          value !== undefined &&
          String(value).trim() === String(rule.value).trim();
    return rule.op === "=" ? equal : !equal;
  }
  if (cell === null || target === null) return false;
  switch (rule.op) {
    case ">":
      return cell > target;
    case ">=":
      return cell >= target;
    case "<":
      return cell < target;
    case "<=":
      return cell <= target;
  }
}

/**
 * The tint for one cell, or null for none. Rules come first; a scale splits
 * the column's range into five bands, so the middle band stays plain.
 */
export function conditionalCellTint(
  value: unknown,
  format: ColumnConditionalFormat | undefined,
  range: ColumnRange | null,
): ConditionalCellTint | null {
  if (!format) return null;
  // Config comes from saved JSON the agent writes, so skip malformed rules.
  const rules: unknown[] = Array.isArray(format.rules) ? format.rules : [];
  const rule = rules.find(
    (candidate): candidate is ConditionalFormatRule =>
      candidate !== null &&
      typeof candidate === "object" &&
      ruleMatches(value, candidate as ConditionalFormatRule),
  );
  if (rule) return { tone: rule.tone, strength: 2 };
  if (
    (format.scale !== "higher-is-better" &&
      format.scale !== "lower-is-better") ||
    !range ||
    range.max === range.min
  ) {
    return null;
  }
  const cell = tableQuantity(value);
  if (cell === null) return null;
  const position = (cell - range.min) / (range.max - range.min);
  const goodness =
    format.scale === "higher-is-better" ? position : 1 - position;
  if (goodness >= 0.8) return { tone: "positive", strength: 2 };
  if (goodness >= 0.6) return { tone: "positive", strength: 1 };
  if (goodness < 0.2) return { tone: "negative", strength: 2 };
  if (goodness < 0.4) return { tone: "negative", strength: 1 };
  return null;
}
