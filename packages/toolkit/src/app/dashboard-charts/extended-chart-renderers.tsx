import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useCallback, useMemo, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  Sankey,
  Scatter,
  ScatterChart,
  SunburstChart,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

import type {
  ExtendedChartData,
  HierarchyNode,
  SkippedRows,
  WaterfallStep,
} from "../../dashboard/extended-charts.js";
import { percentStackApplies } from "../../dashboard/panel-render-contract.js";
import type {
  ChartValueFormatter,
  ExtendedChartType,
  SqlPanel,
} from "../../dashboard/sql-dashboard-types.js";
import {
  BAR_TOOLTIP_CURSOR_PROPS,
  CHART_TOOLTIP_PROPS,
  ChartBrush,
  ChartFrame,
  ChartResponsiveContainer,
  ChartTooltip,
  chartSeriesClickProps,
  EMPTY_DRILLDOWN_SERIES,
  errorBar,
  formatSeriesLabelForPanel,
  formatXLabel,
  formatYValue,
  rowDatum,
  shouldShowLegend,
  stringifyValue,
  useBrushWindow,
  useChartDrilldownItems,
  useChartXValue,
  useSeriesVisibility,
  Y_AXIS_BASE_PROPS,
  type ChartDatum,
  type DatumClickHandler,
} from "./panel-chart.js";

const AXIS_TICK_PROPS = {
  stroke: "hsl(var(--muted-foreground))",
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;

const POLAR_TICK = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };
const GRID_STROKE = "hsl(var(--border))";
const NODE_LABEL_FILL = "hsl(var(--foreground))";

// Waterfall bars carry meaning, so they keep these colors unless
// config.colors names increase, decrease and total in that order.
const WATERFALL_COLORS = {
  increase: "var(--brand-teal)",
  decrease: "var(--brand-red)",
  total: "var(--brand-blue)",
};

const SKIPPED_REASON_KEYS: Record<SkippedRows["reason"], string> = {
  "non-numeric-point": "sqlDashboard.rowsNotDrawnNonNumericPoint",
  "non-positive-value": "sqlDashboard.rowsNotDrawnNonPositiveValue",
  "self-link": "sqlDashboard.rowsNotDrawnSelfLink",
  "cycle-link": "sqlDashboard.rowsNotDrawnCycleLink",
  "non-numeric-value": "sqlDashboard.rowsNotDrawnNonNumericValue",
  "missing-endpoint": "sqlDashboard.rowsNotDrawnMissingEndpoint",
};

function colorAt(colors: readonly string[], index: number): string {
  return colors.at(index % Math.max(colors.length, 1)) ?? "currentColor";
}

function useSeriesName(panel: SqlPanel) {
  return useCallback(
    (name: string) => formatSeriesLabelForPanel(panel, name),
    [panel],
  );
}

function useValueFormatter(formatter: ChartValueFormatter | undefined) {
  return useCallback(
    (value: number) => formatYValue(value, formatter),
    [formatter],
  );
}

/** Says which rows a chart leaves out, so a smaller chart never looks complete. */
export function SkippedRowsNote({ skipped }: { skipped: SkippedRows[] }) {
  const t = useT();
  const formatters = useFormatters();
  if (skipped.length === 0) return null;
  return (
    <div data-chart-skipped-rows className="mt-1 space-y-0.5">
      {skipped.map(({ reason, count }) => (
        <p key={reason} className="text-[11px] leading-4 text-muted-foreground">
          {t(SKIPPED_REASON_KEYS[reason], {
            count,
            formattedCount: formatters.formatNumber(count),
          })}
        </p>
      ))}
    </div>
  );
}

export interface ExtendedChartRendererProps {
  chartType: ExtendedChartType;
  /** Rows the chart draws, already point-limited. */
  rows: Record<string, unknown>[];
  xKey: string;
  yKeys: string[];
  extended: ExtendedChartData | null;
  colors: string[];
  seriesColors: string[];
  panel: SqlPanel;
  onDatumClick?: DatumClickHandler | undefined;
}

/** Draws every chart type in `EXTENDED_CHART_TYPES`. */
export function ExtendedChartRenderer(props: ExtendedChartRendererProps) {
  const { chartType, extended } = props;
  // A click names one node, and drill-down matches it against xKey. Only one
  // level keyed on xKey says which rows that is; a deeper path would match
  // every row sharing the leaf's name under any parent.
  const hierarchyProps: ExtendedChartRendererProps =
    extended?.kind === "hierarchy" &&
    !(extended.pathKeys.length === 1 && extended.pathKeys.at(0) === props.xKey)
      ? { ...props, onDatumClick: undefined }
      : props;
  let chart: ReactNode = null;
  switch (chartType) {
    case "radar":
      chart = <RadarRenderer {...props} />;
      break;
    case "radial-bar":
      chart = <RadialBarRenderer {...props} />;
      break;
    case "scatter":
      if (extended?.kind === "scatter") {
        chart = <ScatterRenderer {...props} data={extended} />;
      }
      break;
    case "treemap":
      if (extended?.kind === "hierarchy") {
        chart = <TreemapRenderer {...hierarchyProps} nodes={extended.nodes} />;
      }
      break;
    case "sunburst":
      if (extended?.kind === "hierarchy") {
        chart = <SunburstRenderer {...hierarchyProps} nodes={extended.nodes} />;
      }
      break;
    case "sankey":
      if (extended?.kind === "sankey") {
        chart = <SankeyRenderer {...props} data={extended} />;
      }
      break;
    case "waterfall":
      if (extended?.kind === "waterfall") {
        chart = <WaterfallRenderer {...props} data={extended} />;
      }
      break;
  }
  if (!chart) return null;
  const skipped = extended?.skipped ?? [];
  if (skipped.length === 0) return chart;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">{chart}</div>
      <SkippedRowsNote skipped={skipped} />
    </div>
  );
}

export function HorizontalBarRenderer({
  rows,
  xKey,
  yKeys,
  colors,
  yFormatter,
  stacked,
  panel,
  onDatumClick,
}: {
  rows: Record<string, unknown>[];
  xKey: string;
  yKeys: string[];
  colors: string[];
  yFormatter?: ChartValueFormatter | undefined;
  stacked: boolean;
  panel: SqlPanel;
  onDatumClick?: DatumClickHandler | undefined;
}) {
  const percent = percentStackApplies("bar", panel.config, rows, yKeys);
  const brush = panel.config?.brush === true;
  const brushWindow = useBrushWindow(rows, brush);
  const xValue = useChartXValue(xKey);
  const seriesName = useSeriesName(panel);
  const valueFormatter = useValueFormatter(yFormatter);
  const categoryLabel = useCallback(
    (value: unknown) => formatXLabel(String(value ?? ""), panel),
    [panel],
  );
  const { hiddenKeys, visibleKeys, toggleSeries, filterSeries } =
    useSeriesVisibility(yKeys);
  const drilldownItems = useChartDrilldownItems(
    rows,
    xKey,
    panel.config?.pivot ? visibleKeys : EMPTY_DRILLDOWN_SERIES,
    categoryLabel,
    seriesName,
    panel.config?.pivot ? [] : visibleKeys,
    valueFormatter,
  );
  const labelWidth = useMemo(() => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, categoryLabel(xValue(row)).length),
      0,
    );
    return Math.min(160, Math.max(48, longest * 7 + 8));
  }, [rows, categoryLabel, xValue]);

  return (
    <ChartFrame
      panel={panel}
      legendKeys={yKeys}
      colors={colors}
      hiddenKeys={hiddenKeys}
      onToggleLegendKey={toggleSeries}
      onFilterLegendKey={filterSeries}
      showCustomLegend
      drilldownItems={rows.length > 0 ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <BarChart
          key={JSON.stringify(yKeys)}
          data={rows}
          layout="vertical"
          {...(percent ? { stackOffset: "expand" as const } : {})}
        >
          <XAxis
            type="number"
            {...AXIS_TICK_PROPS}
            {...(percent ? { domain: [0, 1] } : {})}
            tickFormatter={(value: number) =>
              percent ? `${Math.round(value * 100)}%` : valueFormatter(value)
            }
          />
          <YAxis
            type="category"
            dataKey={xValue}
            {...AXIS_TICK_PROPS}
            width={labelWidth}
            interval={0}
            tickFormatter={categoryLabel}
          />
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={GRID_STROKE}
            horizontal={false}
          />
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            cursor={BAR_TOOLTIP_CURSOR_PROPS}
            content={
              <ChartTooltip
                labelFormatter={categoryLabel}
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
                stacked={stacked}
                seriesOrder={yKeys.map(seriesName)}
              />
            }
          />
          {yKeys.map((key, i) => (
            <Bar
              key={key}
              dataKey={key}
              name={seriesName(key)}
              fill={colorAt(colors, i)}
              radius={
                stacked && i < yKeys.length - 1 ? [0, 0, 0, 0] : [0, 4, 4, 0]
              }
              {...(stacked ? { stackId: "stack" } : {})}
              hide={hiddenKeys.has(key)}
              isAnimationActive={false}
              {...chartSeriesClickProps(
                brushWindow.visibleRows,
                xKey,
                panel.config?.pivot ? key : undefined,
                key,
                onDatumClick,
              )}
            >
              {errorBar(panel, key, "x")}
            </Bar>
          ))}
          {brush ? (
            <ChartBrush
              dataKey={xValue}
              formatLabel={categoryLabel}
              brushWindow={brushWindow}
            />
          ) : null}
        </BarChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

function ScatterRenderer({
  rows,
  data,
  colors,
  panel,
  onDatumClick,
}: ExtendedChartRendererProps & {
  data: Extract<ExtendedChartData, { kind: "scatter" }>;
}) {
  const formatters = useFormatters();
  const seriesName = useSeriesName(panel);
  const yValue = useValueFormatter(panel.config?.yFormatter);
  const names = useMemo(() => data.series.map((item) => item.name), [data]);
  const { hiddenKeys, toggleSeries, filterSeries } = useSeriesVisibility(names);
  const xValue = useCallback(
    (value: number) =>
      data.xIsDate
        ? formatters.formatDate(new Date(value), {
            month: "short",
            day: "numeric",
            year: "numeric",
            // Dates plot as UTC instants; local time would show the day before.
            timeZone: "UTC",
          })
        : value.toLocaleString(),
    [data.xIsDate, formatters],
  );
  const tooltipValue = useCallback(
    (value: number, name?: string | number) =>
      name === data.xKey
        ? xValue(value)
        : name === data.yKey
          ? yValue(value)
          : value.toLocaleString(),
    [data.xKey, data.yKey, xValue, yValue],
  );
  const points = useMemo(
    () =>
      data.series.flatMap((series) =>
        series.points.map((point) => ({ name: series.name, point })),
      ),
    [data],
  );
  // Built from the points, not the rows, so a keyboard pick carries the same
  // series group a click does.
  const drilldownItems = useCallback(
    (offset: number, limit: number) => ({
      total: points.length,
      items: points.slice(offset, offset + limit).flatMap(({ name, point }) => {
        const datum = rowDatum(
          rows,
          point.rowIndex,
          data.xKey,
          data.seriesKey ? name : undefined,
          data.yKey,
        );
        if (!datum) return [];
        const x = xValue(point.x);
        return [
          {
            datum,
            label: data.seriesKey ? `${x} · ${seriesName(name)}` : x,
            valueLabel: yValue(point.y),
          },
        ];
      }),
    }),
    [data, points, rows, seriesName, xValue, yValue],
  );
  const showLegend = data.series.length > 1;

  return (
    <ChartFrame
      panel={panel}
      legendKeys={names}
      colors={colors}
      hiddenKeys={hiddenKeys}
      onToggleLegendKey={toggleSeries}
      onFilterLegendKey={filterSeries}
      showCustomLegend={showLegend}
      drilldownItems={points.length > 0 ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <ScatterChart margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
          <XAxis
            type="number"
            dataKey="x"
            name={data.xKey}
            domain={["auto", "auto"]}
            {...AXIS_TICK_PROPS}
            tickFormatter={xValue}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={data.yKey}
            {...Y_AXIS_BASE_PROPS}
            tickFormatter={yValue}
          />
          {data.sizeKey ? (
            <ZAxis
              type="number"
              dataKey="size"
              name={data.sizeKey}
              range={[30, 400]}
            />
          ) : null}
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            cursor={{ strokeDasharray: "3 3", stroke: GRID_STROKE }}
            content={
              <ChartTooltip
                seriesNameFormatter={seriesName}
                valueFormatter={tooltipValue}
              />
            }
          />
          {data.series.map((series, i) => (
            <Scatter
              key={series.name}
              name={seriesName(series.name)}
              data={series.points}
              fill={colorAt(colors, i)}
              fillOpacity={0.75}
              hide={hiddenKeys.has(series.name)}
              isAnimationActive={false}
              {...(onDatumClick
                ? {
                    style: { cursor: "pointer" },
                    onClick: (_point: unknown, index: number) => {
                      const point = series.points.at(index);
                      const datum = point
                        ? rowDatum(
                            rows,
                            point.rowIndex,
                            data.xKey,
                            data.seriesKey ? series.name : undefined,
                            data.yKey,
                          )
                        : null;
                      if (datum) onDatumClick(datum);
                    },
                  }
                : {})}
            />
          ))}
        </ScatterChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

function RadarRenderer({
  rows,
  xKey,
  yKeys,
  seriesColors,
  panel,
}: ExtendedChartRendererProps) {
  const seriesName = useSeriesName(panel);
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const spokeLabel = useCallback(
    (value: unknown) => formatXLabel(String(value ?? ""), panel),
    [panel],
  );
  const { hiddenKeys, toggleSeries, filterSeries } = useSeriesVisibility(yKeys);
  const fillOpacity = yKeys.length === 1 ? 0.3 : 0.12;

  return (
    <ChartFrame
      panel={panel}
      legendKeys={yKeys}
      colors={seriesColors}
      hiddenKeys={hiddenKeys}
      onToggleLegendKey={toggleSeries}
      onFilterLegendKey={filterSeries}
      showCustomLegend={yKeys.length > 1}
    >
      <ChartResponsiveContainer>
        <RadarChart data={rows} outerRadius="75%">
          <PolarGrid stroke={GRID_STROKE} />
          <PolarAngleAxis
            dataKey={xKey}
            tick={POLAR_TICK}
            tickFormatter={spokeLabel}
          />
          <PolarRadiusAxis
            angle={90}
            tick={{ ...POLAR_TICK, fontSize: 10 }}
            axisLine={false}
            tickFormatter={valueFormatter}
          />
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            content={
              <ChartTooltip
                labelFormatter={spokeLabel}
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
              />
            }
          />
          {yKeys.map((key, i) => (
            <Radar
              key={key}
              dataKey={key}
              name={seriesName(key)}
              stroke={colorAt(seriesColors, i)}
              fill={colorAt(seriesColors, i)}
              fillOpacity={fillOpacity}
              strokeWidth={2}
              hide={hiddenKeys.has(key)}
              isAnimationActive={false}
            />
          ))}
        </RadarChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

function RadialBarRenderer({
  rows,
  xKey,
  yKeys,
  colors,
  panel,
  onDatumClick,
}: ExtendedChartRendererProps) {
  const yKey = yKeys[0] ?? "";
  const seriesName = useSeriesName(panel);
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const label = useCallback(
    (value: unknown) => seriesName(stringifyValue(value)),
    [seriesName],
  );
  const data = useMemo(
    () =>
      rows.map((row, i) => ({
        ...row,
        name: label(row[xKey]),
        fill: colorAt(colors, i),
      })),
    [rows, xKey, colors, label],
  );
  const max = useMemo(() => {
    const configured = panel.config?.maxValue;
    if (typeof configured === "number" && configured > 0) return configured;
    return rows.reduce((largest, row) => {
      const value = Number(row[yKey]);
      return Number.isFinite(value) ? Math.max(largest, value) : largest;
    }, 0);
  }, [panel.config?.maxValue, rows, yKey]);
  const drilldownItems = useChartDrilldownItems(
    rows,
    xKey,
    EMPTY_DRILLDOWN_SERIES,
    label,
    seriesName,
    [yKey],
    valueFormatter,
  );
  const legendKeys = useMemo(
    () => rows.map((row) => stringifyValue(row[xKey])),
    [rows, xKey],
  );

  return (
    <ChartFrame
      panel={panel}
      legendKeys={legendKeys}
      colors={colors}
      showCustomLegend={shouldShowLegend(panel, rows.length)}
      drilldownItems={rows.length > 0 ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <RadialBarChart
          data={data}
          innerRadius="20%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis
            type="number"
            domain={[0, max || 1]}
            tick={false}
            axisLine={false}
          />
          <RadialBar
            dataKey={yKey}
            background={{ fill: "hsl(var(--muted))" }}
            cornerRadius={4}
            isAnimationActive={false}
            {...(onDatumClick
              ? {
                  style: { cursor: "pointer" },
                  onClick: (_entry: unknown, index: number) => {
                    const datum = rowDatum(rows, index, xKey, undefined, yKey);
                    if (datum) onDatumClick(datum);
                  },
                }
              : {})}
          />
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            cursor={false}
            content={
              <ChartTooltip
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
              />
            }
          />
        </RadialBarChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

interface ColoredNode {
  [key: string]: unknown;
  name: string;
  isNull?: true;
  value: number;
  fill: string;
  children?: ColoredNode[];
}

function hierarchyDatum(node: {
  name?: unknown;
  value?: unknown;
  isNull?: unknown;
}): ChartDatum {
  return node.isNull === true
    ? { x: "", xIsNull: true, value: node.value }
    : { x: stringifyValue(node.name), value: node.value };
}

/** The keyboard list for a one-level hierarchy, whose nodes are its rows. */
function useHierarchyDrilldown(
  nodes: HierarchyNode[],
  nodeName: (node: HierarchyNode) => string,
  valueFormatter: (value: number) => string,
) {
  return useCallback(
    (offset: number, limit: number) => ({
      total: nodes.length,
      items: nodes.slice(offset, offset + limit).map((node) => ({
        datum: hierarchyDatum(node),
        label: nodeName(node),
        valueLabel: valueFormatter(node.value),
      })),
    }),
    [nodes, nodeName, valueFormatter],
  );
}

/** A node's display name: a null category reads as "No value", not blank. */
function useHierarchyNodeName(panel: SqlPanel) {
  const t = useT();
  const seriesName = useSeriesName(panel);
  const noValue = t("sqlDashboard.noXValue");
  return useCallback(
    (node: { name: string; isNull?: true }) =>
      node.isNull ? noValue : seriesName(node.name),
    [noValue, seriesName],
  );
}

/** Top-level nodes take the palette; their descendants fade by depth. */
function colorHierarchy(
  nodes: HierarchyNode[],
  colors: string[],
  nodeName: (node: HierarchyNode) => string,
  inherited?: string,
  depth = 0,
): ColoredNode[] {
  return nodes.map((node, index) => {
    const base = inherited ?? colorAt(colors, index);
    const fill =
      depth === 0
        ? base
        : `color-mix(in srgb, ${base} ${Math.max(40, 100 - depth * 20)}%, hsl(var(--card)))`;
    return {
      name: nodeName(node),
      value: node.value,
      fill,
      ...(node.isNull ? { isNull: true as const } : {}),
      ...(node.children
        ? {
            children: colorHierarchy(
              node.children,
              colors,
              nodeName,
              base,
              depth + 1,
            ),
          }
        : {}),
    };
  });
}

interface TreemapCellProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  fill?: string;
  children?: unknown;
  depth?: number;
}

function TreemapCell({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  name,
  fill,
  children,
  depth = 0,
}: TreemapCellProps) {
  const isLeaf = !Array.isArray(children) || children.length === 0;
  const showLabel = isLeaf && width > 44 && height > 20;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={depth > 0 ? 2 : 0}
        fill={isLeaf ? fill : "transparent"}
        stroke="hsl(var(--card))"
        strokeWidth={isLeaf ? 1 : 2}
      />
      {showLabel ? (
        <text
          x={x + 6}
          y={y + 15}
          fontSize={11}
          fill={NODE_LABEL_FILL}
          pointerEvents="none"
        >
          {name && name.length * 6.5 > width - 12
            ? `${name.slice(0, Math.max(1, Math.floor((width - 12) / 6.5) - 1))}…`
            : name}
        </text>
      ) : null}
    </g>
  );
}

function TreemapRenderer({
  nodes,
  colors,
  panel,
  onDatumClick,
}: ExtendedChartRendererProps & { nodes: HierarchyNode[] }) {
  const seriesName = useSeriesName(panel);
  const nodeName = useHierarchyNodeName(panel);
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const data = useMemo(
    () => colorHierarchy(nodes, colors, nodeName),
    [nodes, colors, nodeName],
  );
  const legendKeys = useMemo(() => nodes.map((node) => node.name), [nodes]);
  const nested = nodes.some((node) => node.children?.length);
  const drilldownItems = useHierarchyDrilldown(nodes, nodeName, valueFormatter);

  return (
    <ChartFrame
      panel={panel}
      legendKeys={legendKeys}
      colors={colors}
      showCustomLegend={nested && shouldShowLegend(panel, nodes.length)}
      drilldownItems={onDatumClick ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <Treemap
          data={data}
          dataKey="value"
          nameKey="name"
          aspectRatio={4 / 3}
          isAnimationActive={false}
          content={<TreemapCell />}
          {...(onDatumClick
            ? {
                style: { cursor: "pointer" },
                onClick: (node: {
                  name?: unknown;
                  value?: unknown;
                  isNull?: unknown;
                }) => onDatumClick(hierarchyDatum(node)),
              }
            : {})}
        >
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            content={
              <ChartTooltip
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
              />
            }
          />
        </Treemap>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

function SunburstRenderer({
  nodes,
  colors,
  panel,
  onDatumClick,
}: ExtendedChartRendererProps & { nodes: HierarchyNode[] }) {
  const seriesName = useSeriesName(panel);
  const nodeName = useHierarchyNodeName(panel);
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const data = useMemo(
    () => ({
      name: "",
      value: nodes.reduce((sum, node) => sum + node.value, 0),
      fill: "transparent",
      children: colorHierarchy(nodes, colors, nodeName),
    }),
    [nodes, colors, nodeName],
  );
  const legendKeys = useMemo(() => nodes.map((node) => node.name), [nodes]);
  const drilldownItems = useHierarchyDrilldown(nodes, nodeName, valueFormatter);

  return (
    <ChartFrame
      panel={panel}
      legendKeys={legendKeys}
      colors={colors}
      showCustomLegend={shouldShowLegend(panel, nodes.length)}
      drilldownItems={onDatumClick ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <SunburstChart
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={24}
          stroke="hsl(var(--card))"
          textOptions={{
            fill: NODE_LABEL_FILL,
            fontSize: 10,
            pointerEvents: "none",
          }}
          {...(onDatumClick
            ? {
                style: { cursor: "pointer" },
                onClick: (node: {
                  name?: unknown;
                  value?: unknown;
                  isNull?: unknown;
                }) => onDatumClick(hierarchyDatum(node)),
              }
            : {})}
        >
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            content={
              <ChartTooltip
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
              />
            }
          />
        </SunburstChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

interface SankeyNodeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
  payload?: { name?: string; targetLinks?: unknown[] };
  containerWidth?: number;
  colors: string[];
  formatName: (name: string) => string;
}

function SankeyNodeShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  index = 0,
  payload,
  colors,
  formatName,
}: SankeyNodeProps) {
  // Recharts names a node's outgoing links `targetLinks`. A node with none ends
  // the chart, so its label goes inside, on the left.
  const isSink = !payload?.targetLinks?.length;
  const name = formatName(payload?.name ?? "");
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 1)}
        rx={2}
        fill={colorAt(colors, index)}
      />
      <text
        x={isSink ? x - 6 : x + width + 6}
        y={y + height / 2}
        dy="0.35em"
        textAnchor={isSink ? "end" : "start"}
        fontSize={11}
        fill={NODE_LABEL_FILL}
        pointerEvents="none"
      >
        {name.length > 28 ? `${name.slice(0, 27)}…` : name}
      </text>
    </g>
  );
}

function SankeyRenderer({
  data,
  colors,
  panel,
}: ExtendedChartRendererProps & {
  data: Extract<ExtendedChartData, { kind: "sankey" }>;
}) {
  const seriesName = useSeriesName(panel);
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const sankeyData = useMemo(
    () => ({ nodes: data.nodes, links: data.links }),
    [data],
  );

  return (
    <ChartFrame panel={panel} legendKeys={[]} colors={colors}>
      <ChartResponsiveContainer>
        <Sankey
          data={sankeyData}
          nodePadding={16}
          nodeWidth={10}
          margin={{ top: 8, right: 8, bottom: 8, left: 8 }}
          link={{ stroke: "hsl(var(--muted-foreground))", strokeOpacity: 0.2 }}
          node={<SankeyNodeShape colors={colors} formatName={seriesName} />}
        >
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            content={
              <ChartTooltip
                seriesNameFormatter={seriesName}
                valueFormatter={valueFormatter}
              />
            }
          />
        </Sankey>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}

function WaterfallRenderer({
  rows,
  data: waterfall,
  panel,
  onDatumClick,
}: ExtendedChartRendererProps & {
  data: Extract<ExtendedChartData, { kind: "waterfall" }>;
}) {
  const t = useT();
  const steps = waterfall.steps;
  const configured = panel.config?.colors;
  const palette = {
    increase: configured?.at(0) ?? WATERFALL_COLORS.increase,
    decrease: configured?.at(1) ?? WATERFALL_COLORS.decrease,
    total: configured?.at(2) ?? WATERFALL_COLORS.total,
  };
  const valueFormatter = useValueFormatter(panel.config?.yFormatter);
  const totalLabel = t(
    waterfall.partial
      ? "sqlDashboard.waterfallSubtotal"
      : "sqlDashboard.waterfallTotal",
  );
  const stepLabel = useCallback(
    (step: WaterfallStep) =>
      step.kind === "total" ? totalLabel : formatXLabel(step.label, panel),
    [panel, totalLabel],
  );
  const data = useMemo(
    () => steps.map((step) => ({ ...step, label: stepLabel(step) })),
    [steps, stepLabel],
  );
  const kindName = useCallback(
    (kind: WaterfallStep["kind"]) =>
      t(
        kind === "increase"
          ? "sqlDashboard.waterfallIncrease"
          : kind === "decrease"
            ? "sqlDashboard.waterfallDecrease"
            : waterfall.partial
              ? "sqlDashboard.waterfallSubtotal"
              : "sqlDashboard.waterfallTotal",
      ),
    [t, waterfall.partial],
  );
  const stepDatum = useCallback(
    (step: WaterfallStep | undefined) =>
      step?.rowIndex === undefined
        ? null
        : rowDatum(
            rows,
            step.rowIndex,
            waterfall.xKey,
            undefined,
            waterfall.yKey,
          ),
    [rows, waterfall.xKey, waterfall.yKey],
  );
  // The drawn steps, not the rows: a row with no number has no bar to pick.
  const drawnSteps = useMemo(
    () => steps.filter((step) => step.kind !== "total"),
    [steps],
  );
  const drilldownItems = useCallback(
    (offset: number, limit: number) => ({
      total: drawnSteps.length,
      items: drawnSteps.slice(offset, offset + limit).flatMap((step) => {
        const datum = stepDatum(step);
        return datum
          ? [
              {
                datum,
                label: stepLabel(step),
                valueLabel: valueFormatter(step.delta),
              },
            ]
          : [];
      }),
    }),
    [drawnSteps, stepDatum, stepLabel, valueFormatter],
  );

  return (
    <ChartFrame
      panel={panel}
      legendKeys={[]}
      colors={[]}
      drilldownItems={drawnSteps.length > 0 ? drilldownItems : undefined}
      onDatumClick={onDatumClick}
    >
      <ChartResponsiveContainer>
        <BarChart data={data}>
          <XAxis dataKey="label" {...AXIS_TICK_PROPS} interval={0} />
          <YAxis {...Y_AXIS_BASE_PROPS} tickFormatter={valueFormatter} />
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={GRID_STROKE}
            vertical={false}
          />
          <Tooltip
            {...CHART_TOOLTIP_PROPS}
            cursor={BAR_TOOLTIP_CURSOR_PROPS}
            content={(props) => {
              const step = props.payload.at(0)?.payload as
                | (WaterfallStep & { label: string })
                | undefined;
              return (
                <ChartTooltip
                  active={props.active}
                  coordinate={props.coordinate}
                  label={step?.label}
                  payload={
                    step
                      ? [
                          {
                            name: kindName(step.kind),
                            value: step.delta,
                            color: palette[step.kind],
                          },
                        ]
                      : []
                  }
                  valueFormatter={valueFormatter}
                />
              );
            }}
          />
          <Bar
            dataKey="range"
            radius={[3, 3, 3, 3]}
            isAnimationActive={false}
            {...(onDatumClick
              ? {
                  style: { cursor: "pointer" },
                  onClick: (_entry: unknown, index: number) => {
                    const datum = stepDatum(steps.at(index));
                    if (datum) onDatumClick(datum);
                  },
                }
              : {})}
          >
            {steps.map((step, index) => (
              <Cell key={index} fill={palette[step.kind]} />
            ))}
          </Bar>
        </BarChart>
      </ChartResponsiveContainer>
    </ChartFrame>
  );
}
