import type { SqlPanel } from "@agent-native/toolkit/dashboard/sql-dashboard-types";

import { stripSqlComments } from "../../../../shared/sql-comments";
import { parseDayCount } from "./filter-vars";
import { serializePanelSql } from "./panel-sql";

function escapeSqlValue(value: string): string {
  return value.replace(/'/g, "''");
}

// GoogleSQL has no doubled-quote escape: 'o''brien' is a syntax error, and an
// unescaped backslash would swallow the closing quote.
function escapeGoogleSqlValue(value: string): string {
  const escapes: Record<string, string> = {
    "\\": "\\\\",
    "'": "\\'",
    '"': '\\"',
    "\n": "\\n",
    "\r": "\\r",
    "\t": "\\t",
    "\b": "\\b",
    "\f": "\\f",
  };
  return value.replace(
    /[\\'"\x00-\x1f\x7f]/g,
    (character) =>
      escapes[character] ??
      `\\x${character.charCodeAt(0).toString(16).padStart(2, "0")}`,
  );
}

export interface InterpolateOptions {
  failClosedTimeVariables?: boolean;
  customDateRangeSupport?: boolean;
  googleSqlValues?: boolean;
}

// ponytail: daily date spines cap custom ranges at roughly ten years; use per-query budgets if wider history becomes a supported need.
const MAX_CUSTOM_DATE_RANGE_DAYS = 3660;
const DAY_MILLISECONDS = 86_400_000;

export function interpolateDashboardPanelSql(
  sql: string | undefined | null,
  vars: Record<string, string>,
  panel: { source?: unknown; config?: unknown },
): string {
  const config =
    typeof panel.config === "object" &&
    panel.config !== null &&
    !Array.isArray(panel.config)
      ? (panel.config as Record<string, unknown>)
      : {};
  return interpolate(sql, vars, {
    failClosedTimeVariables: true,
    customDateRangeSupport:
      (panel.source === "bigquery" || panel.source === "first-party") &&
      config.timeScope !== "fixed-window" &&
      config.timeScope !== "cohort-history" &&
      config.timeScope !== "all-time",
    // First-party panels are PostgreSQL SQL that the BigQuery binder re-quotes.
    googleSqlValues: panel.source === "bigquery",
  });
}

/**
 * The dates a panel's query covers under the dashboard's time filters: the
 * `{{timeRange}}` preset, or a filter's `{{<id>Start}}` and `{{<id>End}}`
 * such as a date range's. "days" runs from `start` up to `end`, both midnight UTC;
 * "all" has no bound. "absent" when the panel's SQL reads no time filter that
 * is set; "unreadable" for a value none of the SQL's branches reads, a range
 * without a valid start and end, or SQL that reads more than one range, as
 * the chart's dates could follow either.
 */
export type PanelTimeRange =
  | { kind: "days"; start: number; end: number }
  | { kind: "all" }
  | { kind: "absent" }
  | { kind: "unreadable" };

/**
 * As the dashboard's SQL reads its time filters. A panel's own time range is
 * already in `vars`, as its SQL gets it.
 */
export function panelTimeRange(
  panel: { sql: SqlPanel["sql"]; source?: SqlPanel["source"] },
  vars: Record<string, string>,
  now: number = Date.now(),
): PanelTimeRange {
  // A placeholder in a comment doesn't bound the query.
  const sql = stripSqlComments(serializePanelSql(panel.sql), {
    hashComments: panel.source === "bigquery",
  });
  if (sql === null) return { kind: "unreadable" };
  const readsPreset =
    vars.timeRange !== undefined && sql.includes("{{timeRange}}");
  const ranges = [
    ...(readsPreset ? [presetTimeRange(vars.timeRange, vars, now)] : []),
    ...boundedFilterNames(sql, vars)
      // The preset's own bounds describe the same range as its value.
      .filter((name) => !(readsPreset && name === "timeRange"))
      .map((name) => datesRange(vars[`${name}Start`], vars[`${name}End`])),
  ];
  if (ranges.length === 0) return { kind: "absent" };
  return ranges.length === 1 ? ranges[0] : { kind: "unreadable" };
}

/**
 * "Nd" from N days before today through today, by the UTC day CURRENT_DATE
 * counts, "custom" from timeRangeStart through timeRangeEnd, and "all" or ""
 * every date.
 */
function presetTimeRange(
  value: string,
  vars: Record<string, string>,
  now: number,
): PanelTimeRange {
  if (value === "" || value === "all") return { kind: "all" };
  if (value === "custom") {
    return datesRange(vars.timeRangeStart, vars.timeRangeEnd);
  }
  const days = parseDayCount(value);
  if (days === null) return { kind: "unreadable" };
  const tomorrow = (Math.floor(now / DAY_MILLISECONDS) + 1) * DAY_MILLISECONDS;
  return {
    kind: "days",
    start: tomorrow - (days + 1) * DAY_MILLISECONDS,
    end: tomorrow,
  };
}

/** Filters whose `{{<id>Start}}` and `{{<id>End}}` the SQL reads and `vars` set. */
function boundedFilterNames(sql: string, vars: Record<string, string>) {
  const names = new Set<string>();
  for (const [, name] of sql.matchAll(/\{\{(\w+)Start\}\}/g)) {
    if (
      sql.includes(`{{${name}End}}`) &&
      vars[`${name}Start`] !== undefined &&
      vars[`${name}End`] !== undefined
    ) {
      names.add(name);
    }
  }
  return [...names];
}

/** From `start` through `end`, as `date <= '{{...End}}'` includes the last day. */
function datesRange(
  start: string | undefined,
  end: string | undefined,
): PanelTimeRange {
  return isValidDate(start) && isValidDate(end) && start <= end
    ? {
        kind: "days",
        start: Date.parse(start),
        end: Date.parse(end) + DAY_MILLISECONDS,
      }
    : { kind: "unreadable" };
}

function isTimeVariable(name: string): boolean {
  return name === "timeRange" || /(?:Start|End)$/.test(name);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isValidDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

// ponytail: support the BigQuery and Postgres preset predicates in Analytics; extend when a new range shape is added.
function addCustomDateRange(
  sql: string,
  name: string,
): { sql: string; supported: boolean } {
  if (sql.includes(`{{${name}Start}}`) && sql.includes(`{{${name}End}}`)) {
    return { sql, supported: true };
  }

  const variable = `\\{\\{${escapeRegExp(name)}\\}\\}`;
  let replacements = 0;
  let result = sql;
  for (const [dateExpr, startExpr, endExpr] of [
    [
      `DATE_SUB\\(CURRENT_DATE\\(\\),\\s*INTERVAL\\s+365\\s+DAY\\)`,
      `DATE('{{${name}Start}}')`,
      `DATE('{{${name}End}}')`,
    ],
    [
      `to_char\\(CURRENT_DATE\\s*-\\s*INTERVAL\\s+'365 days',\\s*'YYYY-MM-DD'\\)`,
      `to_char('{{${name}Start}}'::date, 'YYYY-MM-DD')`,
      `to_char('{{${name}End}}'::date, 'YYYY-MM-DD')`,
    ],
  ]) {
    const branch = new RegExp(
      `\\(\\s*'${variable}'\\s*=\\s*'365d'\\s+AND\\s+((?:[\\w.]+|substr\\([\\w.]+,\\s*\\d+,\\s*\\d+\\)))\\s*>=\\s*${dateExpr}\\s*\\)(?=\\s*\\))`,
      "gi",
    );
    result = result.replace(branch, (match, column: string) => {
      replacements += 1;
      return `${match} OR ('{{${name}}}' = 'custom' AND ${column} >= ${startExpr} AND ${column} <= ${endExpr})`;
    });
  }

  if (replacements === 0) {
    return { sql: result, supported: !sql.includes(`{{${name}}}`) };
  }

  if (
    result.includes("AS start_date") &&
    result.includes("FROM signups") &&
    /UNNEST\(GENERATE_DATE_ARRAY\(start_date,\s*CURRENT_DATE\(\)\)\)/.test(
      result,
    )
  ) {
    const bounds = new RegExp(
      `(bounds\\s+AS\\s*\\(\\s*SELECT\\s+COALESCE\\(\\s*MIN\\(event_date\\),\\s*CASE\\s*)WHEN\\s*'${variable}'\\s*=\\s*'7d'`,
      "i",
    );
    result = result.replace(
      bounds,
      `$1WHEN '{{${name}}}' = 'custom' THEN DATE('{{${name}Start}}')\n      WHEN '{{${name}}}' = '7d'`,
    );
    result = result.replace(
      /UNNEST\(GENERATE_DATE_ARRAY\(start_date,\s*CURRENT_DATE\(\)\)\)/,
      `UNNEST(GENERATE_DATE_ARRAY(start_date, IF('{{${name}}}' = 'custom', LEAST(DATE('{{${name}End}}'), CURRENT_DATE()), CURRENT_DATE())))`,
    );
  }

  return { sql: result, supported: true };
}

const CONDITIONAL_BLOCK = /\{\{\?(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
const PLACEHOLDER = /\{\{(\w+)(:list)?\}\}/g;

/** Every variable name `interpolate` reads from `text`. */
export function placeholderNames(text: string): Set<string> {
  const names = new Set<string>();
  for (const [, name] of text.matchAll(CONDITIONAL_BLOCK)) {
    if (name) names.add(name);
  }
  for (const [, name] of text.matchAll(PLACEHOLDER)) {
    if (name) names.add(name);
  }
  return names;
}

export function interpolate(
  sql: string | undefined | null,
  vars: Record<string, string> = {},
  options: InterpolateOptions = {},
): string {
  if (typeof sql !== "string") return "";

  let sourceSql = sql;
  if (options.customDateRangeSupport) {
    for (const [name, value] of Object.entries(vars)) {
      if (value !== "custom") continue;
      const hasStart = Object.prototype.hasOwnProperty.call(
        vars,
        name + "Start",
      );
      const hasEnd = Object.prototype.hasOwnProperty.call(vars, name + "End");
      if (!hasStart && !hasEnd && name !== "timeRange") continue;
      if (!hasStart || !hasEnd) return "SELECT __invalid_custom_date_range__";
      const start = vars[name + "Start"];
      const end = vars[name + "End"];
      if (!isValidDate(start) || !isValidDate(end) || start > end) {
        return "SELECT __invalid_custom_date_range__";
      }
      if (
        /generate_series|generate_date_array|\bwith\s+recursive\b/i.test(
          sourceSql,
        ) &&
        (Date.parse(`${end}T00:00:00.000Z`) -
          Date.parse(`${start}T00:00:00.000Z`)) /
          DAY_MILLISECONDS +
          1 >
          MAX_CUSTOM_DATE_RANGE_DAYS
      ) {
        return "SELECT __invalid_custom_date_range__";
      }
      const customRange = addCustomDateRange(sourceSql, name);
      if (!customRange.supported)
        return "SELECT __unsupported_custom_date_range__";
      sourceSql = customRange.sql;
    }
  }

  const withConditionals = sourceSql.replace(
    CONDITIONAL_BLOCK,
    (_match, name, body) => {
      const value = vars[name];
      return value && value.length > 0 ? body : "";
    },
  );

  const escapeValue = options.googleSqlValues
    ? escapeGoogleSqlValue
    : escapeSqlValue;
  // A placeholder can name a variable that `vars` doesn't set.
  const lookup: Partial<Record<string, string>> = vars;
  // One pass, so a value that itself contains "{{x}}" is never re-expanded.
  return withConditionals.replace(PLACEHOLDER, (_match, name, list) => {
    const value = lookup[name];
    if (list) {
      // Multi-select values are comma-joined in the URL, so an option value containing "," splits into two items.
      const items = (value ?? "").split(",").filter(Boolean);
      if (items.length === 0) return "__empty_list_filter__";
      return items.map((item) => `'${escapeValue(item)}'`).join(", ");
    }
    if (
      options.failClosedTimeVariables &&
      isTimeVariable(name) &&
      (value == null || value.length === 0)
    ) {
      return "__missing_dashboard_time_filter__";
    }
    if (value == null) return "";
    return escapeValue(String(value));
  });
}
