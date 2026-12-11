import { dateInstant, isDateAxis } from "./chart-axis-labels.js";
import type {
  ExtendedChartType,
  SqlPanelConfig,
} from "./sql-dashboard-types.js";

/**
 * Rows a chart can't draw, and why. The renderer says so under the chart and
 * the agent reads it from the plan: a dropped row is never silent.
 */
export interface SkippedRows {
  count: number;
  reason:
    | "non-numeric-point"
    | "non-positive-value"
    | "self-link"
    | "cycle-link"
    | "non-numeric-value"
    | "missing-endpoint";
}

export interface ScatterPoint {
  x: number;
  y: number;
  size?: number;
  /** Index into the plan's rows, for drill-down. */
  rowIndex: number;
}

export interface ScatterData {
  kind: "scatter";
  xKey: string;
  yKey: string;
  sizeKey?: string;
  seriesKey?: string;
  /** The x column holds dates, plotted as epoch milliseconds. */
  xIsDate: boolean;
  series: { name: string; points: ScatterPoint[] }[];
}

export interface HierarchyNode {
  name: string;
  /** The category was SQL null, which `name` alone can't tell from ''. */
  isNull?: true;
  value: number;
  children?: HierarchyNode[];
}

export interface HierarchyData {
  kind: "hierarchy";
  pathKeys: string[];
  valueKey: string;
  nodes: HierarchyNode[];
}

export interface SankeyData {
  kind: "sankey";
  sourceKey: string;
  targetKey: string;
  valueKey: string;
  nodes: { name: string }[];
  links: { source: number; target: number; value: number }[];
}

export interface WaterfallStep {
  label: string;
  /** The step's change; the total bar's is its end value. */
  delta: number;
  /** [low, high] of the drawn bar. */
  range: [number, number];
  end: number;
  kind: "increase" | "decrease" | "total";
  /** Index into the plan's rows; absent on the total bar. */
  rowIndex?: number;
}

export interface WaterfallData {
  kind: "waterfall";
  xKey: string;
  yKey: string;
  steps: WaterfallStep[];
  /** The rows were point-limited, so the last bar is a subtotal of the shown steps. */
  partial: boolean;
}

export type ExtendedChartData = (
  | ScatterData
  | HierarchyData
  | SankeyData
  | WaterfallData
) & {
  skipped: SkippedRows[];
};

export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** Why a size value can't be drawn: text that isn't a number, or a missing or non-positive one. */
function sizeProblem(
  value: unknown,
): "non-numeric-value" | "non-positive-value" | null {
  const number = toNumber(value);
  if (number !== null) return number > 0 ? null : "non-positive-value";
  return value == null || value === ""
    ? "non-positive-value"
    : "non-numeric-value";
}

function label(value: unknown): string {
  if (value == null) return "";
  return typeof value === "string" ? value : String(value);
}

function columns(rows: Record<string, unknown>[]): string[] {
  const first = rows.at(0);
  return first ? Object.keys(first) : [];
}

/**
 * A column's first non-blank value, so leading nulls (a result sorted with
 * nulls first) don't decide its type. Rows are already point-limited.
 */
function sampleValue(rows: Record<string, unknown>[], key: string): unknown {
  for (const row of rows) {
    const value = row[key];
    if (value != null && value !== "") return value;
  }
  return undefined;
}

function numericColumns(rows: Record<string, unknown>[]): string[] {
  return columns(rows).filter(
    (key) => toNumber(sampleValue(rows, key)) !== null,
  );
}

function textColumns(rows: Record<string, unknown>[]): string[] {
  return columns(rows).filter((key) => {
    const value = sampleValue(rows, key);
    return typeof value === "string" && toNumber(value) === null;
  });
}

function present(rows: Record<string, unknown>[], key: string | undefined) {
  return key && columns(rows).includes(key) ? key : undefined;
}

function skippedList(
  counts: Partial<Record<SkippedRows["reason"], number>>,
): SkippedRows[] {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => ({
      reason: reason as SkippedRows["reason"],
      count,
    }));
}

function configuredValueKey(
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
  exclude: readonly string[],
): string {
  return (
    present(rows, config?.yKey) ??
    present(
      rows,
      Array.isArray(config?.yKeys) ? config.yKeys.at(0) : undefined,
    ) ??
    numericColumns(rows).find((key) => !exclude.includes(key)) ??
    ""
  );
}

/** x and y are numbers (or x dates); `seriesKey` splits points into colored groups. */
export function buildScatterData(
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
): ExtendedChartData {
  const dateColumns = columns(rows).filter((key) =>
    isDateAxis(rows.map((row) => row[key])),
  );
  // `20260101` parses as a number too; a date column is never a measure.
  const measures = numericColumns(rows).filter(
    (key) => !dateColumns.includes(key),
  );
  const configuredY =
    present(rows, config?.yKey) ??
    present(
      rows,
      Array.isArray(config?.yKeys) ? config.yKeys.at(0) : undefined,
    );
  // x is never the y column. Two measures plot against each other; one plots
  // over time.
  const xCandidates = measures.filter((key) => key !== configuredY);
  const pairsMeasures = xCandidates.length >= (configuredY ? 1 : 2);
  const xKey =
    present(rows, config?.xKey) ??
    (pairsMeasures
      ? xCandidates.at(0)
      : (dateColumns.at(0) ?? xCandidates.at(0))) ??
    "";
  const yKey =
    configuredY ?? configuredValueKey(rows, config, [xKey, ...dateColumns]);
  const sizeKey = present(rows, config?.sizeKey);
  const seriesKey = present(rows, config?.seriesKey);
  const xIsDate = dateColumns.includes(xKey);

  const groups = new Map<string, ScatterPoint[]>();
  let nonNumeric = 0;
  rows.forEach((row, rowIndex) => {
    const x = xIsDate ? dateInstant(row[xKey]) : toNumber(row[xKey]);
    const y = toNumber(row[yKey]);
    if (x === null || y === null) {
      nonNumeric += 1;
      return;
    }
    const size = sizeKey ? toNumber(row[sizeKey]) : null;
    const name = seriesKey ? label(row[seriesKey]) : yKey;
    const point: ScatterPoint = { x, y, rowIndex };
    if (size !== null) point.size = size;
    const group = groups.get(name);
    if (group) group.push(point);
    else groups.set(name, [point]);
  });

  return {
    kind: "scatter",
    xKey,
    yKey,
    ...(sizeKey ? { sizeKey } : {}),
    ...(seriesKey ? { seriesKey } : {}),
    xIsDate,
    series: Array.from(groups, ([name, points]) => ({ name, points })),
    skipped: skippedList({ "non-numeric-point": nonNumeric }),
  };
}

/**
 * Nests rows by `pathKeys` (outermost level first) and sums the value column
 * into every level. Without `pathKeys`, each row's `xKey` is one leaf.
 */
export function buildHierarchyData(
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
  fallbackXKey: string,
): ExtendedChartData {
  const configured = Array.isArray(config?.pathKeys)
    ? config.pathKeys.filter((key) => present(rows, key))
    : [];
  const pathKeys = configured.length
    ? configured
    : [
        present(rows, config?.xKey) ??
          (fallbackXKey || textColumns(rows).at(0)),
      ].filter((key): key is string => Boolean(key));
  const valueKey = configuredValueKey(rows, config, pathKeys);

  const root: HierarchyNode = { name: "", value: 0, children: [] };
  const counts: Partial<Record<SkippedRows["reason"], number>> = {};
  for (const row of rows) {
    const problem = sizeProblem(row[valueKey]);
    const value = toNumber(row[valueKey]);
    if (problem || value === null) {
      const reason = problem ?? "non-numeric-value";
      counts[reason] = (counts[reason] ?? 0) + 1;
      continue;
    }
    let node = root;
    node.value += value;
    for (const key of pathKeys) {
      const isNull = row[key] == null;
      const name = label(row[key]);
      node.children ??= [];
      let child = node.children.find(
        (item) => item.name === name && (item.isNull === true) === isNull,
      );
      if (!child) {
        child = isNull ? { name, isNull: true, value: 0 } : { name, value: 0 };
        node.children.push(child);
      }
      child.value += value;
      node = child;
    }
  }

  return {
    kind: "hierarchy",
    pathKeys,
    valueKey,
    nodes: root.children ?? [],
    skipped: skippedList(counts),
  };
}

/**
 * One link per source → target pair, summed. A row with a blank endpoint, a
 * flow to itself, or a flow that would close a loop is dropped and counted.
 */
export function buildSankeyData(
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
): ExtendedChartData {
  const text = textColumns(rows);
  const sourceKey = present(rows, config?.sourceKey) ?? text.at(0) ?? "";
  const targetKey =
    present(rows, config?.targetKey) ??
    text.find((key) => key !== sourceKey) ??
    "";
  const valueKey = configuredValueKey(rows, config, [sourceKey, targetKey]);
  if (!sourceKey || !targetKey || sourceKey === targetKey) {
    // Without two endpoint columns every flow would end at a blank node.
    return {
      kind: "sankey",
      sourceKey,
      targetKey,
      valueKey,
      nodes: [],
      links: [],
      skipped: skippedList({ "missing-endpoint": rows.length }),
    };
  }

  const nodeIndex = new Map<string, number>();
  const nodes: { name: string }[] = [];
  const indexOf = (name: string) => {
    let index = nodeIndex.get(name);
    if (index === undefined) {
      index = nodes.length;
      nodeIndex.set(name, index);
      nodes.push({ name });
    }
    return index;
  };

  const counts: Partial<Record<SkippedRows["reason"], number>> = {};
  const skip = (reason: SkippedRows["reason"], rowCount = 1) => {
    counts[reason] = (counts[reason] ?? 0) + rowCount;
  };
  const flows = new Map<
    string,
    { source: number; target: number; value: number; rows: number }
  >();
  for (const row of rows) {
    const problem = sizeProblem(row[valueKey]);
    const value = toNumber(row[valueKey]);
    if (problem || value === null) {
      skip(problem ?? "non-numeric-value");
      continue;
    }
    const sourceName = label(row[sourceKey]).trim();
    const targetName = label(row[targetKey]).trim();
    if (!sourceName || !targetName) {
      skip("missing-endpoint");
      continue;
    }
    if (sourceName === targetName) {
      skip("self-link");
      continue;
    }
    const source = indexOf(sourceName);
    const target = indexOf(targetName);
    const id = `${source}\u0000${target}`;
    const flow = flows.get(id);
    if (flow) {
      flow.value += value;
      flow.rows += 1;
    } else {
      flows.set(id, { source, target, value, rows: 1 });
    }
  }

  // Recharts' Sankey loops forever on a cycle. Keeping the biggest flows first
  // drops the same, smallest, loop-closing flow whatever order SQL returns rows in.
  const next = new Map<number, Set<number>>();
  const reaches = (from: number, to: number): boolean => {
    const seen = new Set<number>();
    const stack = [from];
    while (stack.length > 0) {
      const node = stack.pop() as number;
      if (node === to) return true;
      if (seen.has(node)) continue;
      seen.add(node);
      for (const target of next.get(node) ?? []) stack.push(target);
    }
    return false;
  };
  const byName = (index: number) => nodes.at(index)?.name ?? "";
  const ranked = Array.from(flows.values()).sort(
    (a, b) =>
      b.value - a.value ||
      byName(a.source).localeCompare(byName(b.source)) ||
      byName(a.target).localeCompare(byName(b.target)),
  );
  const keptFlows = new Set<(typeof ranked)[number]>();
  for (const flow of ranked) {
    if (reaches(flow.target, flow.source)) {
      skip("cycle-link", flow.rows);
      continue;
    }
    keptFlows.add(flow);
    const targets = next.get(flow.source) ?? new Set<number>();
    targets.add(flow.target);
    next.set(flow.source, targets);
  }

  const links = Array.from(flows.values()).filter((flow) =>
    keptFlows.has(flow),
  );
  const linked = new Set(links.flatMap((link) => [link.source, link.target]));
  // A node whose every link was dropped would float unconnected.
  const kept = nodes.map((_, index) => linked.has(index));
  const remap = new Map<number, number>();
  const keptNodes = nodes.filter((_node, index) => {
    if (!kept.at(index)) return false;
    remap.set(index, remap.size);
    return true;
  });

  return {
    kind: "sankey",
    sourceKey,
    targetKey,
    valueKey,
    nodes: keptNodes,
    links: links.flatMap((link) => {
      const source = remap.get(link.source);
      const target = remap.get(link.target);
      return source === undefined || target === undefined
        ? []
        : [{ source, target, value: link.value }];
    }),
    skipped: skippedList(counts),
  };
}

/** Each row is a change from the running total; a total bar ends the chart. */
export function buildWaterfallData(
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
  fallbackXKey: string,
  totalLabel: string,
  partial = false,
): ExtendedChartData {
  const xKey = present(rows, config?.xKey) ?? fallbackXKey;
  const yKey = configuredValueKey(rows, config, [xKey]);
  const steps: WaterfallStep[] = [];
  let running = 0;
  let nonNumeric = 0;
  rows.forEach((row, rowIndex) => {
    const delta = toNumber(row[yKey]);
    if (delta === null) {
      nonNumeric += 1;
      return;
    }
    const start = running;
    running += delta;
    steps.push({
      label: label(row[xKey]),
      delta,
      range: [Math.min(start, running), Math.max(start, running)],
      end: running,
      kind: delta < 0 ? "decrease" : "increase",
      rowIndex,
    });
  });
  if (steps.length > 0) {
    steps.push({
      label: totalLabel,
      delta: running,
      range: [Math.min(0, running), Math.max(0, running)],
      end: running,
      kind: "total",
    });
  }
  return {
    kind: "waterfall",
    xKey,
    yKey,
    steps,
    partial,
    skipped: skippedList({ "non-numeric-value": nonNumeric }),
  };
}

/**
 * The drawable data of a chart type that reshapes its rows, or null for a type
 * that draws its rows as they are (radar and radial-bar read xKey and yKeys).
 */
export function buildExtendedChartData(
  chartType: ExtendedChartType,
  rows: Record<string, unknown>[],
  config: SqlPanelConfig | undefined,
  xKey: string,
  /** The rows are a point-limited slice of the result. */
  limited = false,
): ExtendedChartData | null {
  switch (chartType) {
    case "scatter":
      return buildScatterData(rows, config);
    case "treemap":
    case "sunburst":
      return buildHierarchyData(rows, config, xKey);
    case "sankey":
      return buildSankeyData(rows, config);
    case "waterfall":
      return buildWaterfallData(
        rows,
        config,
        xKey,
        limited ? "Subtotal" : "Total",
        limited,
      );
    case "radar":
    case "radial-bar":
      return null;
  }
}

/** True when the data has nothing to draw: the viewer sees "No data". */
export function isExtendedChartEmpty(data: ExtendedChartData): boolean {
  switch (data.kind) {
    case "scatter":
      return data.series.length === 0;
    case "hierarchy":
      return data.nodes.length === 0;
    case "sankey":
      return data.links.length === 0;
    case "waterfall":
      return data.steps.length === 0;
  }
}

const SKIPPED_REASON_TEXT: Record<SkippedRows["reason"], string> = {
  "non-numeric-point": "non-numeric x or y value",
  "non-positive-value": "missing, zero or negative value",
  "self-link": "flow from a node to itself",
  "cycle-link":
    "flow that would close a loop, which a Sankey chart cannot draw",
  "non-numeric-value": "non-numeric value",
  "missing-endpoint":
    "no source and target text columns; set sourceKey and targetKey",
};

/** Plain-English reasons for the agent's panel verification. */
export function describeSkippedRows(skipped: SkippedRows[]): string | null {
  if (skipped.length === 0) return null;
  return skipped
    .map(
      ({ count, reason }) =>
        `${count} ${count === 1 ? "row" : "rows"} not drawn (${SKIPPED_REASON_TEXT[reason]})`,
    )
    .join("; ");
}
