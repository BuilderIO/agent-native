import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";
import { preparePromptComposerAgentHandoff } from "@agent-native/toolkit/app/chat";
import { useSendToAgentChat } from "@agent-native/toolkit/app/chat";
import {
  PromptComposer,
  type PromptComposerSubmitOptions,
  type Reference,
} from "@agent-native/toolkit/app/chat/composer/index";
import {
  clampDashboardColumns,
  clampPanelWidth,
  DEFAULT_DASHBOARD_COLUMNS,
  MAX_DASHBOARD_COLUMNS,
  PANEL_CHART_TYPES,
  type ChartType,
  type DataSourceType,
  type SqlPanel,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import { IconAlertTriangle, IconAlignLeft } from "@tabler/icons-react";
import {
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { useAnalyticsComposerMenuItems } from "@/components/AnalyticsComposerContext";
import { SqlEditor } from "@/components/SqlEditor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { canFormatPanelSql, formatPanelSql } from "@/lib/format-sql";

import { dashboardExtensionSlotId } from "./extension-slot";

const CHART_TYPES: { value: ChartType; labelKey: string }[] = [
  { value: "line", labelKey: "panelEditor.chartTypeLine" },
  { value: "area", labelKey: "panelEditor.chartTypeArea" },
  { value: "bar", labelKey: "panelEditor.chartTypeBar" },
  { value: "combo", labelKey: "panelEditor.chartTypeCombo" },
  { value: "pie", labelKey: "panelEditor.chartTypePie" },
  { value: "metric", labelKey: "panelEditor.chartTypeMetric" },
  { value: "table", labelKey: "panelEditor.chartTypeTable" },
  { value: "funnel", labelKey: "panelEditor.chartTypeFunnel" },
  { value: "heatmap", labelKey: "panelEditor.chartTypeHeatmap" },
  { value: "callout", labelKey: "panelEditor.chartTypeCallout" },
  { value: "scatter", labelKey: "panelEditor.chartTypeScatter" },
  { value: "radar", labelKey: "panelEditor.chartTypeRadar" },
  { value: "radial-bar", labelKey: "panelEditor.chartTypeRadialBar" },
  { value: "treemap", labelKey: "panelEditor.chartTypeTreemap" },
  { value: "sunburst", labelKey: "panelEditor.chartTypeSunburst" },
  { value: "sankey", labelKey: "panelEditor.chartTypeSankey" },
  { value: "waterfall", labelKey: "panelEditor.chartTypeWaterfall" },
  { value: "section", labelKey: "panelEditor.chartTypeSection" },
  { value: "extension", labelKey: "panelEditor.chartTypeExtension" },
];

const SOURCES: { value: DataSourceType; label: string }[] = [
  { value: "bigquery", label: "BigQuery" },
  { value: "ga4", label: "Google Analytics" }, // i18n-ignore stable provider label
  { value: "amplitude", label: "Amplitude" },
  { value: "first-party", label: "First-party Analytics" }, // i18n-ignore stable source label
  { value: "demo", label: "Demo Prometheus" }, // i18n-ignore stable source label
  { value: "prometheus", label: "Prometheus" },
  { value: "program", label: "Data program" }, // i18n-ignore stable source label
  { value: "postgres", label: "PostgreSQL" },
];

interface DataProgramSummary {
  id: string;
  name: string;
  title: string;
  description: string;
  archivedAt: string | null;
}

export interface ExtensionSummary {
  id: string;
  name: string;
}

export function extensionOptionsWithSelectedFallback(
  extensions: ExtensionSummary[],
  selectedId: string,
): ExtensionSummary[] {
  const id = selectedId.trim();
  if (!id || extensions.some((extension) => extension.id === id)) {
    return extensions;
  }
  return [{ id, name: id }, ...extensions];
}

function parseProgramDescriptor(sql: string): {
  programId: string;
  paramsText: string;
} {
  if (!sql.trim()) return { programId: "", paramsText: "" };
  if (/^dp_[A-Za-z0-9]+$/.test(sql.trim())) {
    return { programId: sql.trim(), paramsText: "" };
  }
  try {
    const parsed = JSON.parse(sql) as { programId?: unknown; params?: unknown };
    const programId =
      typeof parsed.programId === "string" ? parsed.programId : "";
    const paramsText = parsed.params
      ? JSON.stringify(parsed.params, null, 2)
      : "";
    return { programId, paramsText };
  } catch {
    return { programId: "", paramsText: "" };
  }
}

function serializeProgramDescriptor(
  programId: string,
  paramsText: string,
): string {
  const trimmedParams = paramsText.trim();
  if (!trimmedParams) return JSON.stringify({ programId });
  let params: unknown;
  try {
    params = JSON.parse(trimmedParams);
  } catch {
    throw new Error("Params must be valid JSON.");
  }
  return JSON.stringify({ programId, params });
}

function generatePanelId(title: string): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "panel";
  return `${slug}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface PanelFormValues {
  title: string;
  chartType: ChartType;
  source: DataSourceType;
  width: number;
  columns: number;
  sql: string;
  description: string;
  extensionMode: "shared" | "slot";
  extensionId: string;
  extensionSlotId: string;
}

export function panelToForm(panel: SqlPanel | null): PanelFormValues {
  if (!panel) {
    return {
      title: "",
      chartType: "line",
      source: "bigquery",
      width: 1,
      columns: DEFAULT_DASHBOARD_COLUMNS,
      sql: "",
      description: "",
      extensionMode: "shared",
      extensionId: "",
      extensionSlotId: "",
    };
  }
  return {
    title: panel.title,
    chartType: panel.chartType,
    source: panel.source,
    width: clampPanelWidth(panel.width, MAX_DASHBOARD_COLUMNS),
    columns: clampDashboardColumns(panel.columns ?? DEFAULT_DASHBOARD_COLUMNS),
    sql: panel.sql,
    description: panel.config?.description ?? "",
    extensionMode: panel.config?.extensionSlotId ? "slot" : "shared",
    extensionId: panel.config?.extensionId ?? "",
    extensionSlotId: panel.config?.extensionSlotId ?? "",
  };
}

export function formToPanel(
  form: PanelFormValues,
  existing: SqlPanel | null,
  untitledPanel: string,
  dashboardId: string,
): SqlPanel {
  const id = existing?.id ?? generatePanelId(form.title);
  const description = form.description.trim();
  const existingConfig = existing?.config ?? {};
  const config = { ...existingConfig };
  if (description) {
    config.description = description;
  } else {
    delete config.description;
  }
  const isExtension = form.chartType === "extension";
  if (isExtension && form.extensionMode === "slot") {
    delete config.extensionId;
    delete config.customBlock;
    config.extensionSlotId =
      form.extensionSlotId.trim() || dashboardExtensionSlotId(dashboardId, id);
  } else if (isExtension) {
    config.extensionId = form.extensionId.trim();
    delete config.extensionSlotId;
  } else {
    delete config.extensionId;
    delete config.extensionSlotId;
    delete config.customBlock;
  }
  const isSection = form.chartType === "section";
  return {
    id,
    title: form.title.trim() || untitledPanel,
    sql: isExtension ? "" : form.sql,
    source: form.source,
    chartType: form.chartType,
    width: clampPanelWidth(form.width, MAX_DASHBOARD_COLUMNS),
    ...(!isSection && existing?.height !== undefined
      ? { height: existing.height }
      : null),
    ...(isSection
      ? { columns: clampDashboardColumns(form.columns) }
      : existing?.columns !== undefined
        ? { columns: existing.columns }
        : null),
    config: Object.keys(config).length > 0 ? config : undefined,
  };
}

interface PanelEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel: SqlPanel | null;
  onSave: (panel: SqlPanel) => Promise<void>;
  dashboardId: string;
  existingPanelTitles: string[];
}

function EditorFooter({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col-reverse gap-2 sm:flex-row sm:justify-end ${className}`}
    >
      {children}
    </div>
  );
}

function PanelEditorContent({
  open,
  onOpenChange,
  panel,
  onSave,
  dashboardId,
  existingPanelTitles,
}: PanelEditorDialogProps) {
  const t = useT();
  const contextMenuItems = useAnalyticsComposerMenuItems();
  const [form, setForm] = useState<PanelFormValues>(() => panelToForm(panel));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"describe" | "manual">("describe");
  const { send, isGenerating } = useSendToAgentChat();

  useEffect(() => {
    if (open) {
      setForm(panelToForm(panel));
      setError(null);
      setSaving(false);
      setTab(panel ? "manual" : "describe");
    }
  }, [open, panel]);

  const isEdit = !!panel;
  const isExtensionPanel = form.chartType === "extension";
  const isSectionPanel = form.chartType === "section";
  const isProgramSource = form.source === "program";
  const { programId, paramsText: initialParamsText } = useMemo(
    () =>
      isProgramSource
        ? parseProgramDescriptor(form.sql)
        : { programId: "", paramsText: "" },
    // Only re-derive when switching into program mode or loading a new panel;
    // subsequent edits are tracked in local state below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, panel],
  );
  const [selectedProgramId, setSelectedProgramId] = useState(programId);
  const [programParamsText, setProgramParamsText] = useState(initialParamsText);
  useEffect(() => {
    if (open) {
      setSelectedProgramId(programId);
      setProgramParamsText(initialParamsText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, panel]);

  const { data: programsData, isLoading: programsLoading } = useActionQuery<{
    programs: DataProgramSummary[];
  }>("list-data-programs", undefined, { enabled: isProgramSource });
  const availablePrograms = (programsData?.programs ?? []).filter(
    (p) => !p.archivedAt,
  );
  const { data: extensionsData, isLoading: extensionsLoading } =
    useActionQuery<{
      ok: boolean;
      count: number;
      extensions: ExtensionSummary[];
    }>("list-extensions", { limit: 100 }, { enabled: isExtensionPanel });
  const availableExtensions = extensionsData?.extensions ?? [];
  const extensionOptions = extensionOptionsWithSelectedFallback(
    availableExtensions,
    form.extensionId,
  );

  const canSave = isExtensionPanel
    ? form.title.trim().length > 0 &&
      (form.extensionMode === "slot" || form.extensionId.trim().length > 0)
    : isSectionPanel
      ? form.title.trim().length > 0
      : isProgramSource
        ? form.title.trim().length > 0 && selectedProgramId.trim().length > 0
        : form.title.trim().length > 0 && form.sql.trim().length > 0;
  const canFormat =
    !isExtensionPanel && !isSectionPanel && canFormatPanelSql(form.source);

  const handleSubmit = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      let sqlForSave = form.sql;
      if (isProgramSource && !isSectionPanel) {
        try {
          sqlForSave = serializeProgramDescriptor(
            selectedProgramId,
            programParamsText,
          );
        } catch (err) {
          throw err instanceof Error
            ? err
            : new Error(t("panelEditor.failedToSavePanel"));
        }
      }
      await onSave(
        formToPanel(
          { ...form, sql: sqlForSave },
          panel,
          t("panelEditor.untitledPanel"),
          dashboardId,
        ),
      );
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("panelEditor.failedToSavePanel");
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDescribe = async (
    text: string,
    files: File[],
    references: Reference[],
    options: PromptComposerSubmitOptions,
  ) => {
    const trimmed = text.trim();
    const message =
      trimmed || (files.length > 0 ? ATTACHMENT_ONLY_MESSAGE : "");
    if (!message || isGenerating) return;
    const titlesLine = existingPanelTitles.length
      ? `Existing panels on this dashboard: ${existingPanelTitles.join(", ")}.`
      : "This dashboard has no panels yet.";
    const firstPartyTimeFilter =
      "event_date <= to_char(CURRENT_DATE, 'YYYY-MM-DD') AND ('{{timeRange}}' IN ('', 'all') OR ('{{timeRange}}' = '7d' AND event_date >= to_char(CURRENT_DATE - INTERVAL '7 days', 'YYYY-MM-DD')) OR ('{{timeRange}}' = '30d' AND event_date >= to_char(CURRENT_DATE - INTERVAL '30 days', 'YYYY-MM-DD')) OR ('{{timeRange}}' = '90d' AND event_date >= to_char(CURRENT_DATE - INTERVAL '90 days', 'YYYY-MM-DD')) OR ('{{timeRange}}' = '180d' AND event_date >= to_char(CURRENT_DATE - INTERVAL '180 days', 'YYYY-MM-DD')) OR ('{{timeRange}}' = '365d' AND event_date >= to_char(CURRENT_DATE - INTERVAL '365 days', 'YYYY-MM-DD')) OR ('{{timeRange}}' = 'custom' AND event_date >= '{{timeRangeStart}}' AND event_date <= '{{timeRangeEnd}}'))";
    const handoff = await preparePromptComposerAgentHandoff(
      files,
      options,
      t("composerSources.uploadFailed"),
    );
    send({
      ...handoff,
      references,
      model: options.model,
      engine: options.engine,
      effort: options.effort,
      message,
      context:
        `The user wants to add a new panel to SQL dashboard "${dashboardId}". ${titlesLine} ` +
        `REAL_DATA_REQUIRED: before saving or answering with a data panel, run at least one real data-source query action for this panel; \`data-source-status\`, \`list-data-dictionary\`, \`update-dashboard\`, \`mutate-dashboard\`, and dry-run validation do not count as data queries. Embedding an existing extension without presenting new data does not require a data-source query. ` +
        `The \`demo\` source is reserved for the built-in Node Exporter demo and does not satisfy REAL_DATA_REQUIRED unless the user explicitly asks to work on that demo dashboard. ` +
        `If no source can answer, report the exact unavailable/error result instead of saving a panel with guessed schema or metrics. ` +
        `Inspect the dashboard's declared filters and use their exact ids in first-party SQL. The seeded dashboard uses \`{{timeRange}}\`, with \`{{timeRangeStart}}\` and \`{{timeRangeEnd}}\` for the custom range. ` +
        `Use the \`mutate-dashboard\` action with one structured operation like {op:"insertPanel",panel:{id:"new-panel",title:"New Panel",source:"first-party",chartType:"metric",width:1,config:{timeScope:"dashboard"},sql:"SELECT COUNT(*) AS value FROM analytics_events WHERE ${firstPartyTimeFilter}"},position:"bottom"}. The width must be a JSON integer from 1 to 6, never a string. ` + // i18n-ignore i18n-copy-ignore: Internal agent context is not displayed as UI copy.
        `For placement, use position, index, beforePanelId, afterPanelId, nextToPanelId, rowNumber, or rowPosition. Prefer nextToPanelId or rowNumber for visible row placement requests; they keep the chart in the intended rendered row and expand/rebalance that row when needed. ` +
        `Panel shape: { id (unique slug), title, sql, source ('bigquery'|'ga4'|'amplitude'|'first-party'|'demo'|'prometheus'|'program'|'postgres'), chartType (${PANEL_CHART_TYPES.map((type) => `'${type}'`).join("|")}), width (legacy integer 1..6; set to 1 unless editing existing data), tab? (use 'Group / Tab' for grouped tabs), columns? (section panels only - 1..6 max panels per row for panels following this section), config? }. ` +
        `Visible layout auto-fits by row: one panel in a row spans the row, two split it, three split it into thirds, up to the section column limit. ` +
        `For amplitude panels, sql is a JSON descriptor: {"event":"event name","groupBy":"property","days":30}. ` +
        `For first-party panels, sql is read-only SQL over analytics_events only; use source 'first-party' and do not call db-query for this datasource. ` +
        `For demo panels, sql uses the same Prometheus JSON descriptor shape as source 'prometheus': {"promql":"rate(http_requests_total[5m])","mode":"range","range":"1h","step":"30s"}. ` +
        `For prometheus panels, sql is a JSON descriptor: {"promql":"rate(http_requests_total[5m])","mode":"range","range":"1h","step":"30s"}. mode defaults to "range"; range defaults to "1h"; step is auto if omitted. Returned rows have shape {timestamp, series, value} — set config.xKey="timestamp", config.yKey="value", and a single series in config.yKeys for clean charting. ` +
        `For program panels (arbitrary provider data joins/cohorts not expressible in the other sources), first save-data-program (or reuse an existing one via list-data-programs), then set sql to a JSON descriptor: {"programId":"<id>","params":{...}}. See the data-programs skill for the emit(rows, schema) contract and the Risk Meeting worked example. ` +
        `Native dashboard panels and Data Programs come first. Add an extension panel only when the user explicitly asks for a genuinely bespoke, one-off Custom Block for this dashboard and native panels cannot represent it faithfully. For a reusable/native capability call connect-builder instead. New agent-authored Custom Blocks use config.extensionId plus config.customBlock={authoredBy:"agent",intent:"one-off",scope:"dashboard",nativeGapReason:"custom-visualization"|"custom-interaction"|"custom-layout"|"other"}; never put prompt/customer text in that metadata. Use config.extensionSlotId only when the user explicitly asks for a personal/per-viewer slot; slot installs are per-user and automated report identities may have no install. ` +
        `Config is optional: { xKey, yKey, yKeys, yFormatter ('number'|'currency'|'percent'|'duration'; duration reads seconds), rightYKeys, rightYFormatter, events (line/area/bar/combo key dates on date or Unix-millisecond timestamp x axes: [{ date: 'YYYY-MM-DD', label, time?: 'HH:MM', timeZone?: IANA zone, color?: SVG-safe hex }]), barKeys, seriesLabels (exact series key -> display label), description, columns, pivot, limit, colors (series colors), stacked, legend, valueLabels, color (heatmap only: the row-dimension column name, never a color), orientation (bar: 'horizontal'), stackMode (bar/area: 'percent' stacks to 100%), curve (line/area: 'smooth'|'linear'|'step'), donut (pie: true), brush (line/area/bar: true adds a zoom slider), errorKeys (line/bar: { yKey: error column }; not drawn on percent stacks), sizeKey and seriesKey (scatter), pathKeys (treemap/sunburst levels, outermost first), sourceKey and targetKey (sankey), maxValue (radial-bar full ring) }. Scatter plots two number columns (xKey, yKey); radar draws each xKey row as a spoke and each yKeys column as a series; radial-bar draws one ring per xKey row; treemap and sunburst size yKey by pathKeys; sankey sums yKey per sourceKey → targetKey flow and drops the smallest flow that would close a loop; waterfall treats each yKey as a change from the running total (put a starting value in the first row), ends with a total bar, and takes colors as [increase, decrease, total]. For funnel panels, use config.xKey for the stage label, config.yKey for the non-negative count/value, and keep the SQL ORDER BY in the intended funnel order. When people can skip a funnel stage, set config.funnelOutcomes { completedKey, leftKey, skippedKey?, optionalKey? } to result columns of per-stage people counts (optionalKey is a boolean column) so each bar splits into completed, skipped, moved on and left the app. ` +
        `For line/area/bar series that share an x-axis but not a unit (a count next to a rate), put the smaller-unit series on a second y-axis with config.rightYKeys (a subset of yKeys) and an optional config.rightYFormatter — do not build an extension for a dual-axis chart. Use chartType 'combo' to render some yKeys as bars and the rest as lines on one chart: set config.barKeys to the subset of yKeys that should render as bars; any yKey not in barKeys renders as a line. Use heatmap, callout, and section panels when their native contracts fit; do not create a Custom Block for a supported native panel. ` +
        `Chart legends render automatically; set config.legend=false only when the user explicitly asks to hide the legend. ` +
        `Use \`get-sql-dashboard.layout.groups[].rows[].rowNumber/panelIds\` to identify and verify visible rows. ` +
        `Discover relevant definitions and dashboard examples with \`find-data\`; open \`list-data-dictionary\` when the user asks to browse entries, then use AGENTS.md, .agents/skills, and connected data-source instructions before writing SQL. ` +
        `Every BigQuery panel is dry-run validated on save — if columns/tables are wrong the save returns a 400 with the BQ error and you must fix the SQL and retry. ` +
        `After the mutation saves, read its \`verified\` flag: that, not panelCount, appliedOps, or insertedPanelIds, is the proof the panel renders. On \`verified: false\` or an error, call \`inspect-dashboard-panel\` before saying the panel renders. The UI refreshes automatically.`,
      submit: true,
    });
    onOpenChange(false);
  };

  const handleFormatSql = () => {
    if (!canFormat) return;
    try {
      setForm((f) => ({ ...f, sql: formatPanelSql(f.sql, f.source) }));
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("panelEditor.failedToFormatSql");
      setError(message);
      toast.error(message);
    }
  };

  const manualForm = (
    <div className="grid gap-4 py-2">
      <div className="grid gap-1.5">
        <Label htmlFor="panel-title">{t("panelEditor.title")}</Label>
        <Input
          id="panel-title"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder={t("panelEditor.titlePlaceholder")}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="panel-chart-type">{t("panelEditor.chartType")}</Label>
          <Select
            value={form.chartType}
            onValueChange={(v: ChartType) =>
              setForm((f) => ({ ...f, chartType: v }))
            }
          >
            <SelectTrigger id="panel-chart-type" className="text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHART_TYPES.map((chartType) => (
                <SelectItem key={chartType.value} value={chartType.value}>
                  {t(chartType.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!isExtensionPanel && !isSectionPanel ? (
          <div className="grid gap-1.5">
            <Label htmlFor="panel-source">{t("panelEditor.source")}</Label>
            <Select
              value={form.source}
              onValueChange={(v: DataSourceType) =>
                setForm((f) => ({ ...f, source: v }))
              }
            >
              <SelectTrigger id="panel-source" className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {form.chartType === "section" ? (
          <div className="grid gap-1.5">
            <Label>{t("panelEditor.sectionColumns")}</Label>
            <ToggleGroup
              type="single"
              value={String(form.columns)}
              onValueChange={(v) => {
                if (!v) return;
                const next = clampDashboardColumns(Number(v));
                setForm((f) => ({ ...f, columns: next }));
              }}
              className="justify-start h-9"
            >
              {Array.from(
                { length: MAX_DASHBOARD_COLUMNS },
                (_, i) => i + 1,
              ).map((n) => (
                <ToggleGroupItem
                  key={n}
                  value={String(n)}
                  className="h-9 w-9 px-0 text-xs"
                >
                  {n}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : null}
      </div>

      {isExtensionPanel ? (
        <div className="grid gap-4 rounded-lg bg-card p-4">
          <div className="grid gap-1.5">
            <Label htmlFor="panel-extension-mode">
              {t("panelEditor.extensionDisplay")}
            </Label>
            <Select
              value={form.extensionMode}
              onValueChange={(value: "shared" | "slot") =>
                setForm((current) => ({
                  ...current,
                  extensionMode: value,
                }))
              }
            >
              <SelectTrigger id="panel-extension-mode" className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="shared">
                  {t("panelEditor.sharedExtension")}
                </SelectItem>
                <SelectItem value="slot">
                  {t("panelEditor.perViewerSlot")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.extensionMode === "shared" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="panel-extension">
                {t("panelEditor.extension")}
              </Label>
              <Select
                value={form.extensionId || undefined}
                onValueChange={(extensionId) =>
                  setForm((current) => ({ ...current, extensionId }))
                }
              >
                <SelectTrigger id="panel-extension" className="text-sm">
                  <SelectValue
                    placeholder={
                      extensionsLoading
                        ? t("panelEditor.loadingExtensions")
                        : t("panelEditor.selectExtension")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {extensionOptions.map((extension) => (
                    <SelectItem key={extension.id} value={extension.id}>
                      {extension.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!extensionsLoading && availableExtensions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t("panelEditor.noExtensions")}
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {t("panelEditor.sharedExtensionHelp")}
              </p>
            </div>
          ) : (
            <div className="grid gap-1.5">
              <Label htmlFor="panel-extension-slot">
                {t("panelEditor.slotIdOptional")}
              </Label>
              <Input
                id="panel-extension-slot"
                value={form.extensionSlotId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    extensionSlotId: event.target.value,
                  }))
                }
                placeholder={dashboardExtensionSlotId(
                  dashboardId,
                  panel?.id ?? "generated-panel-id",
                )}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                {t("panelEditor.perViewerSlotHelp")}
              </p>
            </div>
          )}
        </div>
      ) : isSectionPanel ? null : isProgramSource ? (
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="panel-program">
              {t("panelEditor.dataProgram")}
            </Label>
            <Select
              value={selectedProgramId || undefined}
              onValueChange={(v) => setSelectedProgramId(v)}
            >
              <SelectTrigger id="panel-program" className="text-sm">
                <SelectValue
                  placeholder={
                    programsLoading
                      ? t("panelEditor.loadingDataPrograms")
                      : t("panelEditor.selectDataProgram")
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {availablePrograms.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!programsLoading && availablePrograms.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t("panelEditor.noDataPrograms")}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="panel-program-params">
              {t("panelEditor.programParamsOptionalJson")}
            </Label>
            <Textarea
              id="panel-program-params"
              value={programParamsText}
              onChange={(e) => setProgramParamsText(e.target.value)}
              rows={4}
              placeholder='{"riskStatuses": ["at_risk"]}'
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              {t("panelEditor.programParamsHelp")}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="panel-sql">SQL</Label>
            {canFormat && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleFormatSql}
                disabled={!form.sql.trim()}
                className="h-7 px-2 text-xs"
              >
                <IconAlignLeft className="h-3.5 w-3.5 mr-1" />
                {t("panelEditor.format")}
              </Button>
            )}
          </div>
          <SqlEditor
            id="panel-sql"
            value={form.sql}
            onChange={(e) => setForm((f) => ({ ...f, sql: e.target.value }))}
            rows={10}
            placeholder="SELECT ..."
          />
          <p className="text-xs text-muted-foreground">
            {t("panelEditor.filterInterpolation", {
              example: "{{varName}}",
            })}
          </p>
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="panel-description">
          {t("panelEditor.descriptionOptional")}
        </Label>
        <Input
          id="panel-description"
          value={form.description}
          onChange={(e) =>
            setForm((f) => ({ ...f, description: e.target.value }))
          }
          placeholder={t("panelEditor.descriptionPlaceholder")}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex gap-2 items-start rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <IconAlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="whitespace-pre-wrap break-words font-mono">
            {error}
          </div>
        </div>
      )}
    </div>
  );

  if (isEdit) {
    return (
      <>
        {manualForm}
        <EditorFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t("panelEditor.cancel")}
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!canSave || saving}
          >
            {saving ? t("panelEditor.saving") : t("panelEditor.saveChanges")}
          </Button>
        </EditorFooter>
      </>
    );
  }

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as "describe" | "manual")}>
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="describe">{t("panelEditor.describe")}</TabsTrigger>
        <TabsTrigger value="manual">{t("panelEditor.manual")}</TabsTrigger>
      </TabsList>

      <TabsContent value="describe" className="mt-4">
        <div className="grid gap-3">
          <Label>{t("panelEditor.whatToChart")}</Label>
          <PromptComposer
            contextMenuItems={contextMenuItems}
            inlineTextAttachments={false}
            requireAgentEngine
            disabled={isGenerating}
            placeholder={t("panelEditor.promptPlaceholder")}
            draftScope="analytics:add-panel"
            onSubmit={handleDescribe}
          />
        </div>
        <EditorFooter className="mt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isGenerating}
          >
            {t("panelEditor.cancel")}
          </Button>
        </EditorFooter>
      </TabsContent>

      <TabsContent value="manual" className="mt-2">
        {manualForm}
        <EditorFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t("panelEditor.cancel")}
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!canSave || saving}
          >
            {saving ? t("panelEditor.saving") : t("panelEditor.addPanel")}
          </Button>
        </EditorFooter>
      </TabsContent>
    </Tabs>
  );
}

export function PanelEditorDialog(props: PanelEditorDialogProps) {
  const t = useT();
  if (!props.panel) return null;

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>{t("panelEditor.editPanel")}</DialogTitle>
        </DialogHeader>

        <PanelEditorContent {...props} />
      </DialogContent>
    </Dialog>
  );
}

interface AddPanelPopoverProps {
  children: ReactElement;
  onSave: (panel: SqlPanel) => Promise<void>;
  dashboardId: string;
  existingPanelTitles: string[];
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
}

export function AddPanelPopover({
  children,
  onSave,
  dashboardId,
  existingPanelTitles,
  align = "end",
  side = "bottom",
}: AddPanelPopoverProps) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        sideOffset={8}
        aria-label={t("panelEditor.addPanel")}
        className="w-[calc(100vw-2rem)] sm:w-[640px] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-5"
      >
        <div className="mb-4">
          <h2 className="text-base font-semibold leading-none tracking-tight">
            {t("panelEditor.addPanel")}
          </h2>
        </div>
        <PanelEditorContent
          open={open}
          onOpenChange={setOpen}
          panel={null}
          onSave={onSave}
          dashboardId={dashboardId}
          existingPanelTitles={existingPanelTitles}
        />
      </PopoverContent>
    </Popover>
  );
}
