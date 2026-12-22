import type { PanelDrilldown } from "./panel-drilldown.js";
import type { PanelBreakdown } from "./row-breakdown.js";

export type DataSourceType =
  | "bigquery"
  | "ga4"
  | "amplitude"
  | "first-party"
  | "demo"
  | "prometheus"
  | "program"
  | "postgres";

/** Chart types drawn by `ExtendedChartRenderer`; each reads its own columns. */
export const EXTENDED_CHART_TYPES = [
  "scatter",
  "radar",
  "radial-bar",
  "treemap",
  "sunburst",
  "sankey",
  "waterfall",
] as const;

export type ExtendedChartType = (typeof EXTENDED_CHART_TYPES)[number];

export function isExtendedChartType(
  chartType: string,
): chartType is ExtendedChartType {
  return (EXTENDED_CHART_TYPES as readonly string[]).includes(chartType);
}

export const PANEL_CHART_TYPES = [
  "line",
  "area",
  "bar",
  "combo",
  "metric",
  "table",
  "pie",
  "section",
  "funnel",
  "heatmap",
  "callout",
  "extension",
  ...EXTENDED_CHART_TYPES,
] as const;

export const BAR_ORIENTATIONS = ["vertical", "horizontal"] as const;
export const STACK_MODES = ["normal", "percent"] as const;
export const LINE_CURVES = ["smooth", "linear", "step"] as const;

export type ChartType = (typeof PANEL_CHART_TYPES)[number];

export type FilterType =
  | "date"
  | "date-range"
  | "select"
  | "multi-select"
  | "toggle"
  | "text"
  | "toggle-date";

export interface FilterOption {
  value: string;
  label: string;
}

// A named selection of a multi-select filter's option values.
export interface FilterPreset {
  label: string;
  values: string[];
}

// A change Edit mode makes to one filter's presets.
export type FilterPresetEdit =
  | { kind: "add"; preset: FilterPreset }
  | { kind: "rename"; label: string; newLabel: string }
  | { kind: "delete"; label: string };

export interface DashboardFilter {
  id: string;
  label: string;
  type: FilterType;
  default?: string;
  options?: FilterOption[];
  presets?: FilterPreset[];
  // On a select filter: show a date range only when "custom" is chosen, and
  // clear it when another option is picked (as preset date filters do for
  // "30d"-style options). For selects whose options are periods the SQL
  // resolves itself, such as "this" / "last" quarter.
  customRange?: boolean;
}

export type ColumnFormat =
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "link"
  | "text"
  | "delta"
  /** A number of seconds, shown as "16 min" or "7.4 hours". */
  | "duration";

/** How chart values, axis ticks and metric tiles show a number. */
export const CHART_VALUE_FORMATTERS = [
  "number",
  "currency",
  "percent",
  // A number of seconds, shown as "16 min" or "7.4 hours".
  "duration",
] as const;

export type ChartValueFormatter = (typeof CHART_VALUE_FORMATTERS)[number];

/** How a matched or scaled table cell is tinted. */
export type ConditionalTone = "positive" | "negative" | "warning";

export interface ConditionalFormatRule {
  /**
   * Comparisons read the cell as the query returned it ("$1,200" and
   * durations included), not as the column format displays it: a percent
   * column holding 0.12 compares as 0.12. "=" and "!=" also match text.
   */
  op: ">" | ">=" | "<" | "<=" | "=" | "!=";
  value: number | string;
  tone: ConditionalTone;
}

/** Table only: tint a column's cells by their value. */
export interface ColumnConditionalFormat {
  /** Checked in order; the first rule that matches tints the cell. */
  rules?: ConditionalFormatRule[];
  /**
   * Tints every number from the column's lowest to its highest value. Rules
   * win over the scale for the cells they match.
   */
  scale?: "higher-is-better" | "lower-is-better";
}

export interface TableColumnConfig {
  key: string;
  label?: string;
  format?: ColumnFormat;
  linkKey?: string;
  hidden?: boolean;
  width?: number;
  conditionalFormat?: ColumnConditionalFormat | undefined;
}

export interface PivotConfig {
  xKey: string;
  seriesKey: string;
  valueKey: string;
  /** Series values drawn first, in this order; unlisted series follow. */
  seriesOrder?: string[];
}

/**
 * Funnel only: result columns that split each stage's count (`yKey`, the
 * people shown the stage) by what those people did there.
 */
export interface FunnelOutcomesConfig {
  completedKey: string;
  leftKey: string;
  skippedKey?: string;
  /** A boolean column; true marks a stage people may skip. */
  optionalKey?: string;
}

/**
 * Metric only: compares the tile's value with the period before. The previous
 * value and the period's name are columns of the same row.
 */
export interface MetricComparisonConfig {
  /** Column with the previous period's value. Default "previous_value". */
  previousKey?: string;
  /** Column naming the previous period, e.g. "the 7 days before". Default "period". */
  periodKey?: string;
  /** Names the previous period when the row has no period column. */
  label?: string;
  /** Which way is good. Default "higher"; "neither" leaves the change uncolored. */
  better?: "higher" | "lower" | "neither";
}

export type DashboardTimeScope =
  | "dashboard"
  | "fixed-window"
  | "cohort-history"
  | "all-time";

export interface PanelEvent {
  /** Calendar date in the event's own time zone, "YYYY-MM-DD". */
  date: string;
  /** Optional 24-hour time of day, "HH:MM". */
  time?: string;
  /** IANA zone for `time`, e.g. "America/New_York"; UTC when omitted. */
  timeZone?: string;
  label: string;
  /** Optional SVG-safe hex color: #RGB, #RGBA, #RRGGBB, or #RRGGBBAA. */
  color?: string;
}

export interface SqlPanelConfig {
  timeScope?: DashboardTimeScope;
  events?: PanelEvent[];
  xKey?: string;
  yKey?: string;
  yKeys?: string[];
  color?: string;
  colors?: string[];
  yFormatter?: ChartValueFormatter;
  rightYKeys?: string[];
  rightYFormatter?: ChartValueFormatter;
  barKeys?: string[];
  seriesLabels?: Record<string, string>;
  description?: string;
  pivot?: PivotConfig;
  funnelOutcomes?: FunnelOutcomesConfig;
  stacked?: boolean;
  legend?: boolean;
  valueLabels?: Record<string, string>;
  comparison?: MetricComparisonConfig;
  sortable?: boolean;
  /**
   * Table only: a column holding each row's rollup level, such as
   * `GROUPING(region) + GROUPING(product)` from a `GROUP BY ROLLUP` query.
   * Rows above 0 draw as subtotals in query order, the highest as the grand
   * total; the column itself is hidden and header sorting is off.
   */
  subtotalKey?: string;
  columns?: TableColumnConfig[];
  /** Table only: columns a clicked row can be split by in the side panel. */
  breakdowns?: PanelBreakdown[];
  /** Record query for a clicked chart point or metric tile; uses drillX, drillXIsNull and drillSeries variables. */
  drilldown?: PanelDrilldown | null;
  limit?: number;
  /** Bar only: "horizontal" draws a bar per category from the left axis. */
  orientation?: (typeof BAR_ORIENTATIONS)[number];
  /** Bar and area: "percent" stacks every series to 100%; implies stacked. */
  stackMode?: (typeof STACK_MODES)[number];
  /** Line and area: how a series joins its points. Default "smooth". */
  curve?: (typeof LINE_CURVES)[number];
  /** Pie only: draws a ring instead of a disc. */
  donut?: boolean;
  /** Line, area and bar: a range slider under the chart to zoom into the x axis. */
  brush?: boolean;
  /** Line and bar: a series' column of ± error, drawn as error bars, keyed by its yKeys entry. */
  errorKeys?: Record<string, string>;
  /** Scatter only: a number column that sizes each point, making a bubble chart. */
  sizeKey?: string;
  /** Scatter only: a column whose values split points into colored series. */
  seriesKey?: string;
  /** Treemap and sunburst: columns naming each level, outermost first. */
  pathKeys?: string[];
  /** Sankey only: the column naming where each flow starts. */
  sourceKey?: string;
  /** Sankey only: the column naming where each flow ends. */
  targetKey?: string;
  /** Radial bar only: the value a full ring stands for; the largest value by default. */
  maxValue?: number;
  extensionId?: string;
  extensionSlotId?: string;
  customBlock?: {
    authoredBy: "agent" | "user";
    intent: "one-off";
    scope: "dashboard";
    nativeGapReason:
      | "custom-visualization"
      | "custom-interaction"
      | "custom-layout"
      | "other";
  };
}

export interface SqlPanel {
  id: string;
  title: string;
  sql: string;
  source: DataSourceType;
  chartType: ChartType;
  width: number;
  /** Optional fixed height in 180px units; missing panels keep content height. */
  height?: number;
  columns?: number;
  config?: SqlPanelConfig;
  tab?: string;
}

export interface DashboardCertification {
  status: "certified";
  certifiedAt: string;
  certifiedBy: string;
  certifiedForUpdatedAt: string;
}

export interface SqlDashboardConfig {
  name: string;
  description?: string;
  certification?: DashboardCertification;
  parentId?: string;
  catalog?: {
    templateId?: string;
    templateVersion?: string;
    installedAt?: string;
  };
  demo?: {
    id: string;
    version?: string;
    installedAt?: string;
  };
  filters?: DashboardFilter[];
  variables?: Record<string, string>;
  columns?: number;
  panels: SqlPanel[];
  annotations?: DashboardAnnotations;
  /** Panels the repair already delivered; a removed one stays removed only while this survives whole-config saves. */
  introducedPanels?: string[];
}

/** Dashboard-level settings for key dates and data notes; per-panel `events` stay in panel config. */
export interface DashboardAnnotations {
  /** Key-date sets this dashboard leaves off its charts. Every other set shows on every time chart. */
  hiddenKeyDateSets?: string[];
  /** Data notes this dashboard leaves off one chart each. */
  hiddenDataNotes?: { noteId: string; panelId: string }[];
}

export const MIN_DASHBOARD_COLUMNS = 1;
export const MAX_DASHBOARD_COLUMNS = 6;
export const DEFAULT_DASHBOARD_COLUMNS = 2;
export const MIN_PANEL_HEIGHT = 1;
export const MAX_PANEL_HEIGHT = 6;
export const PANEL_HEIGHT_UNIT_PX = 180;

export function clampDashboardColumns(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_DASHBOARD_COLUMNS;
  }
  const integer = Math.floor(value);
  if (integer < MIN_DASHBOARD_COLUMNS) return MIN_DASHBOARD_COLUMNS;
  if (integer > MAX_DASHBOARD_COLUMNS) return MAX_DASHBOARD_COLUMNS;
  return integer;
}

export function clampPanelWidth(value: unknown, gridColumns: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  const integer = Math.floor(value);
  if (integer < 1) return 1;
  if (integer > gridColumns) return gridColumns;
  return integer;
}

export function clampPanelHeight(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return MIN_PANEL_HEIGHT;
  }
  const integer = Math.floor(value);
  if (integer < MIN_PANEL_HEIGHT) return MIN_PANEL_HEIGHT;
  if (integer > MAX_PANEL_HEIGHT) return MAX_PANEL_HEIGHT;
  return integer;
}

function isPanelRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function samePanelValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => samePanelValue(value, right[index]))
    );
  }
  if (!isPanelRecord(left) || !isPanelRecord(right)) return false;
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key, index) =>
        key === rightKeys[index] && samePanelValue(left[key], right[key]),
    )
  );
}

function mergeEditedRecord(
  edited: Record<string, unknown>,
  baseline: Record<string, unknown>,
  current: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...current };
  const keys = new Set([...Object.keys(baseline), ...Object.keys(edited)]);
  for (const key of keys) {
    const hadBaseline = Object.prototype.hasOwnProperty.call(baseline, key);
    const hasEdited = Object.prototype.hasOwnProperty.call(edited, key);
    if (
      hadBaseline === hasEdited &&
      samePanelValue(edited[key], baseline[key])
    ) {
      continue;
    }
    if (!hasEdited) {
      delete merged[key];
      continue;
    }
    const editedValue = edited[key];
    const baselineValue = baseline[key];
    const currentValue = merged[key];
    merged[key] =
      isPanelRecord(editedValue) &&
      isPanelRecord(baselineValue) &&
      isPanelRecord(currentValue)
        ? mergeEditedRecord(editedValue, baselineValue, currentValue)
        : editedValue;
  }
  return merged;
}

export function mergeUnchangedPanelFields(
  editedPanel: SqlPanel,
  basePanel: SqlPanel | null,
  currentPanel: SqlPanel | null,
): SqlPanel {
  const merged = { ...editedPanel };
  if (!currentPanel || currentPanel.id !== editedPanel.id) return merged;
  if (!basePanel) {
    merged.width = currentPanel.width;
    if (currentPanel.height === undefined) delete merged.height;
    else merged.height = currentPanel.height;
    if (editedPanel.chartType === "section") delete merged.height;
    return merged;
  }

  const keys = new Set([
    ...Object.keys(basePanel),
    ...Object.keys(editedPanel),
    ...Object.keys(currentPanel),
  ]);
  for (const key of keys) {
    if (key === "config") continue;
    const hasEdited = Object.prototype.hasOwnProperty.call(editedPanel, key);
    const hasBaseline = Object.prototype.hasOwnProperty.call(basePanel, key);
    if (
      hasEdited !== hasBaseline ||
      !samePanelValue(
        editedPanel[key as keyof SqlPanel],
        basePanel[key as keyof SqlPanel],
      )
    ) {
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(currentPanel, key)) {
      Object.assign(merged, { [key]: currentPanel[key as keyof SqlPanel] });
    } else {
      delete (merged as unknown as Record<string, unknown>)[key];
    }
  }

  const mergedConfig = mergeEditedRecord(
    isPanelRecord(editedPanel.config) ? editedPanel.config : {},
    isPanelRecord(basePanel.config) ? basePanel.config : {},
    isPanelRecord(currentPanel.config) ? currentPanel.config : {},
  );
  if (Object.keys(mergedConfig).length > 0) {
    merged.config = mergedConfig as SqlPanel["config"];
  } else {
    delete merged.config;
  }

  if (editedPanel.chartType === "section") {
    delete merged.height;
  }
  return merged;
}
