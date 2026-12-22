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

const RULE_OPS: ReadonlySet<unknown> = new Set([
  ">",
  ">=",
  "<",
  "<=",
  "=",
  "!=",
]);
const RULE_TONES: ReadonlySet<unknown> = new Set([
  "positive",
  "negative",
  "warning",
]);

// Frozen captures keep the same rules (analytics-panel-capture.ts in core):
// change these limits in both places.
const MAX_RULES = 20;
const MAX_RULE_TEXT = 200;

// Config comes from saved JSON the agent writes. A rule with an unknown
// op or tone would otherwise win a match and paint nothing.
function isRule(candidate: unknown): candidate is ConditionalFormatRule {
  if (candidate === null || typeof candidate !== "object") return false;
  const { op, value, tone } = candidate as Record<string, unknown>;
  return (
    RULE_OPS.has(op) &&
    RULE_TONES.has(tone) &&
    ((typeof value === "number" && Number.isFinite(value)) ||
      (typeof value === "string" && value.length <= MAX_RULE_TEXT))
  );
}

function ruleMatches(value: unknown, rule: ConditionalFormatRule): boolean {
  // An empty cell is missing data, never a match: "!= 0" must not paint it.
  if (value === null || value === undefined || String(value).trim() === "") {
    return false;
  }
  const cell = tableQuantity(value);
  const target =
    typeof rule.value === "number" ? rule.value : tableQuantity(rule.value);
  if (rule.op === "=" || rule.op === "!=") {
    // A text value is an exact match, so ids like "001" and "1" stay apart.
    const equal =
      typeof rule.value === "number"
        ? cell === rule.value
        : String(value).trim() === rule.value.trim();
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
  const rules: unknown[] = Array.isArray(format.rules)
    ? format.rules.slice(0, MAX_RULES)
    : [];
  const rule = rules.find(
    (candidate): candidate is ConditionalFormatRule =>
      isRule(candidate) && ruleMatches(value, candidate),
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
