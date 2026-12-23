import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { useActionMutation, useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { DashboardPanelDescription } from "@agent-native/toolkit/app/dashboard-charts/DashboardPanelDescription";
import { readPanelColumns } from "@agent-native/toolkit/dashboard/panel-columns";
import { timeRangeDays } from "@agent-native/toolkit/dashboard/pivot";
import { isValidPanelBreakdowns } from "@agent-native/toolkit/dashboard/row-breakdown";
import type {
  DashboardFilter,
  SqlPanel,
  TableColumnConfig,
} from "@agent-native/toolkit/dashboard/sql-dashboard-types";
import { useDraggable } from "@dnd-kit/core";
import { dataNoteInRange, type DataNote } from "@shared/data-notes";
import {
  GOOGLE_SHEETS_CONNECT_PATH,
  GOOGLE_SHEETS_NOT_CONNECTED_ERROR_CODE,
} from "@shared/google-sheets-export";
import { isKeyDateChartType } from "@shared/key-dates";
import {
  IconGripVertical,
  IconDotsVertical,
  IconMaximize,
  IconPencil,
  IconRefresh,
  IconTrash,
  IconCode,
  IconDownload,
  IconCopy,
  IconMessageCircle,
  IconBrandGoogle,
  IconArrowUpRight,
  IconLink,
  IconFlag,
  IconEyeOff,
  IconTable,
  IconChartBar,
} from "@tabler/icons-react";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { isPendingAnnotation } from "@/components/dashboard/annotation-mutations";
import {
  useDataNoteActions,
  usePanelDataNotes,
} from "@/components/dashboard/dashboard-annotations-context";
import {
  DataNoteFlag,
  DataNoteLines,
  DataNoteRangeProvider,
  UnplacedDataNotesListener,
} from "@/components/dashboard/data-note-bands";
import type { PanelFreshness } from "@/components/dashboard/panel-freshness";
import { PanelFreshnessClock } from "@/components/dashboard/PanelFreshnessClock";
import {
  ChartFillHeight,
  SqlChart,
  type ChartDatum,
} from "@/components/dashboard/SqlChartQuery";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { SelectDashboardPanelOptions } from "@/hooks/use-dashboard-chat-context";
import { buildCustomBlockPromotionRequest } from "@/lib/custom-block-promotion";
import { usePersonalColumnWidths } from "@/lib/personal-column-widths";
import {
  DASHBOARD_SESSION_LOADING_SCOPE,
  dashboardCacheScope,
} from "@/lib/prefetch-keys";
import { cn } from "@/lib/utils";

import { panelTimeRange } from "./interpolate";
import { serializePanelSql } from "./panel-sql";
import { PanelDrilldownDialog } from "./PanelDrilldownDialog";
import {
  RowBreakdownSheet,
  type RowBreakdownSelection,
} from "./RowBreakdownSheet";
import { ViewSqlPopover } from "./ViewSqlPopover";

const INHERIT_TIME_RANGE = "__inherit__";

function PanelTitle({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <CardTitle className="min-w-0 text-sm font-medium">
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              setOpen(true);
            }}
            className="block max-w-full truncate rounded text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {title}
          </button>
        </TooltipTrigger>
        <TooltipContent>{title}</TooltipContent>
      </Tooltip>
    </CardTitle>
  );
}

export function dashboardTileElementId(panelId: string): string {
  return `dashboard-tile-${panelId}`;
}

interface SqlChartCardProps {
  panel: SqlPanel;
  resolvedSql?: string;
  onRemove: () => void;
  onEdit?: () => void;
  onSaveSql?: (sql: string) => Promise<void>;
  onSaveColumns?: (columns: TableColumnConfig[]) => void;
  editable?: boolean;
  eagerLoad?: boolean;
  reportScreenshot?: boolean;
  isDragSource?: boolean;
  selectedForChat?: boolean;
  highlighted?: boolean;
  onSelectForChat?: (options?: SelectDashboardPanelOptions) => void;
  extensionContext?: Record<string, unknown> | null;
  dashboardId?: string;
  filters?: Record<string, string>;
  timeRangeFilter?: DashboardFilter;
  timeRangeOverride?: string | null;
  onTimeRangeOverrideChange?: (value: string | null) => void;
}

const PanelDragHandle = memo(function PanelDragHandle({
  panelId,
  label,
  className,
  iconClassName,
}: {
  panelId: string;
  label: string;
  className: string;
  iconClassName: string;
}) {
  const { attributes, listeners, setActivatorNodeRef, setNodeRef } =
    useDraggable({
      id: panelId,
    });

  const setHandleRef = useCallback(
    (node: HTMLButtonElement | null) => {
      setNodeRef(node);
      setActivatorNodeRef(node);
    },
    [setActivatorNodeRef, setNodeRef],
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          ref={setHandleRef}
          className={className}
          aria-label={label}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className={iconClassName} />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
});

export function SqlChartCard({
  panel,
  resolvedSql,
  onRemove,
  onEdit,
  onSaveSql,
  onSaveColumns,
  editable = true,
  eagerLoad = false,
  reportScreenshot = false,
  isDragSource = false,
  selectedForChat = false,
  highlighted = false,
  onSelectForChat,
  extensionContext,
  dashboardId,
  filters,
  timeRangeFilter,
  timeRangeOverride,
  onTimeRangeOverrideChange,
}: SqlChartCardProps) {
  const t = useT();
  const navigate = useNavigate();
  const panelDataNotes = usePanelDataNotes(panel);
  const dataNoteActions = useDataNoteActions();
  const timeChart = isKeyDateChartType(panel.chartType);
  const dataNoteRange = useMemo(
    () => panelTimeRange(panel, filters ?? {}),
    [panel.sql, panel.source, filters],
  );
  // Other charts list the notes in their time range under the card. A time
  // chart shades notes over its dates and lists, under its plot, the ones it
  // can't place.
  const listedDataNotes = useMemo(
    () =>
      timeChart
        ? []
        : panelDataNotes.filter((note) => dataNoteInRange(note, dataNoteRange)),
    [timeChart, panelDataNotes, dataNoteRange],
  );
  const [unplacedDataNotes, setUnplacedDataNotes] = useState<
    readonly DataNote[]
  >([]);
  const flaggedDataNotes = timeChart ? unplacedDataNotes : listedDataNotes;
  const timeRange = timeRangeDays(filters?.timeRange);
  const timeRangeOverrideLabel = timeRangeFilter?.options?.find(
    (option) => option.value === timeRangeOverride,
  )?.label;
  const exportToGoogleSheets = useActionMutation(
    "export-dashboard-panel-to-google-sheet",
  );
  // While viewing, dragging a column edge sizes it for this person only. A
  // table offers rename, reorder, and format whenever it gets onSaveColumns,
  // so only edit mode passes it on.
  const configColumns = useMemo(
    () => readPanelColumns(panel.config?.columns),
    [panel.config?.columns],
  );
  const personalColumnWidths = usePersonalColumnWidths(
    dashboardId,
    panel.id,
    configColumns,
  );
  const tableColumnProps = editable
    ? onSaveColumns
      ? { onSaveColumns }
      : {}
    : dashboardId && panel.chartType === "table"
      ? {
          columnWidths: personalColumnWidths.widths,
          onColumnWidthChange: personalColumnWidths.setWidth,
        }
      : {};
  const breakdowns =
    panel.chartType === "table" &&
    !panel.config?.pivot &&
    isValidPanelBreakdowns(panel.config?.breakdowns)
      ? panel.config.breakdowns
      : null;
  const [openBreakdown, setOpenBreakdown] = useState<{
    scope: string;
    selection: RowBreakdownSelection;
  } | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openConfirmAfterMenuClose, setOpenConfirmAfterMenuClose] =
    useState(false);
  const [expanded, setExpanded] = useState(false);
  const [expandedView, setExpandedView] = useState<"chart" | "data">("chart");
  const openExpanded = (view: "chart" | "data") => {
    setExpandedView(view);
    setExpanded(true);
  };
  // The query's own rows, as the CSV export has them. The chart's config is
  // left behind: a pivot would reshape the rows, and chart-only keys would
  // raise config warnings on a table. chartType is not part of the query key,
  // so this reads the chart's cached result instead of running it again.
  const canViewData = panel.chartType !== "table";
  const dataPanel = useMemo<SqlPanel>(() => {
    const { config: _chartConfig, ...rest } = panel;
    return { ...rest, chartType: "table" };
  }, [panel]);
  const [extRefreshKey, setExtRefreshKey] = useState(0);
  const [exportCsv, setExportCsv] = useState<(() => void) | null>(null);
  const [copyTable, setCopyTable] = useState<(() => Promise<void>) | null>(
    null,
  );
  const forcedVisible =
    eagerLoad ||
    panel.chartType === "section" ||
    panel.chartType === "extension";
  const visibilityKey = JSON.stringify([eagerLoad, panel.chartType, panel.id]);
  const [visibility, setVisibility] = useState({
    key: visibilityKey,
    intersecting: false,
  });
  if (visibility.key !== visibilityKey) {
    setVisibility({ key: visibilityKey, intersecting: false });
  }
  const visible =
    forcedVisible ||
    (visibility.key === visibilityKey && visibility.intersecting);
  const { session, status } = useSession();
  const accountScope =
    status === "authenticated" && session !== null
      ? dashboardCacheScope(session)
      : DASHBOARD_SESSION_LOADING_SCOPE;
  const queryKey = JSON.stringify([
    accountScope,
    visibilityKey,
    dashboardId ?? null,
    panel.id,
    panel.source,
    serializePanelSql(resolvedSql ?? panel.sql),
  ]);
  // Permission belongs to the uninterrupted current request, not a history
  // of SQL strings. Reset before rendering the child so a returning key or a
  // new account cannot start an offscreen scan with an old permission.
  const [authorization, setAuthorization] = useState({
    key: queryKey,
    allowed: false,
  });
  if (authorization.key !== queryKey || (visible && !authorization.allowed)) {
    setAuthorization({ key: queryKey, allowed: visible });
  }
  const shouldLoadData =
    visible || (authorization.key === queryKey && authorization.allowed);
  const [refreshToken, setRefreshToken] = useState(0);
  // New filters, a refresh, another account or organization, or a card reused
  // for another panel or source change every number in the open row. A row opened under other ones is closed in the same
  // render, before the sheet could start a breakdown query, and dropped so
  // returning to the old filters does not reopen it. The filters count on
  // their own, since a filter used only inside the breakdown block leaves the
  // panel's SQL unchanged.
  const breakdownScope = JSON.stringify([
    accountScope,
    dashboardId ?? null,
    panel.id,
    panel.source,
    resolvedSql ?? null,
    filters ?? {},
    refreshToken,
  ]);
  if (openBreakdown && openBreakdown.scope !== breakdownScope) {
    setOpenBreakdown(null);
  }
  const breakdownSelection =
    openBreakdown?.scope === breakdownScope ? openBreakdown.selection : null;
  const setBreakdownSelection = (selection: RowBreakdownSelection | null) =>
    setOpenBreakdown(selection ? { scope: breakdownScope, selection } : null);
  const breakdownRowProps = breakdowns
    ? {
        onTableRowClick: (
          row: Record<string, unknown>,
          rows: Record<string, unknown>[],
          resultRows: Record<string, unknown>[],
          resultTruncated: boolean,
        ) =>
          setBreakdownSelection({
            row,
            rows,
            resultRows,
            resultTruncated,
            openedAt: Date.now(),
          }),
        isTableRowActive: (row: Record<string, unknown>) =>
          row === breakdownSelection?.row,
      }
    : {};
  const [drilldownDatum, setDrilldownDatum] = useState<ChartDatum | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const setCardNodeRef = useCallback((node: HTMLDivElement | null) => {
    cardRef.current = node;
  }, []);

  const handleExportCsvChange = useCallback((handler: (() => void) | null) => {
    setExportCsv(handler ? () => handler : null);
  }, []);

  // Keyed by the panel it was reported for, so a card reused for another
  // panel or dashboard never shows the previous one's clock.
  const panelScope = JSON.stringify([
    accountScope,
    dashboardId ?? null,
    panel.id,
  ]);
  const [reportedFreshness, setReportedFreshness] = useState<{
    scope: string;
    freshness: PanelFreshness | null;
  } | null>(null);
  const handleFreshnessChange = useCallback(
    (freshness: PanelFreshness | null) => {
      setReportedFreshness({ scope: panelScope, freshness });
    },
    [panelScope],
  );
  const panelFreshness =
    reportedFreshness?.scope === panelScope
      ? reportedFreshness.freshness
      : null;

  const handleCopyTableChange = useCallback(
    (handler: (() => Promise<void>) | null) => {
      setCopyTable(handler ? () => handler : null);
    },
    [],
  );

  const handleCopyTable = useCallback(async () => {
    if (!copyTable) return;
    try {
      await copyTable();
      toast.success(t("sqlDashboard.copied"));
    } catch {
      toast.error(t("sqlDashboard.couldNotCopyTable"));
    }
  }, [copyTable, t]);

  const handleRefresh = useCallback(() => {
    setAuthorization({ key: queryKey, allowed: true });
    setRefreshToken((token) => token + 1);
  }, [queryKey]);

  const handleExportToGoogleSheets = useCallback(async () => {
    if (!dashboardId) return;

    try {
      const result = (await exportToGoogleSheets.mutateAsync({
        dashboardId,
        panelId: panel.id,
        filters: filters ?? {},
      })) as { spreadsheetUrl?: string };
      if (result.spreadsheetUrl) {
        toast.success(t("sqlDashboard.googleSheetsExported"), {
          action: {
            label: t("sqlDashboard.openGoogleSheet"),
            onClick: () => {
              window.open(
                result.spreadsheetUrl,
                "_blank",
                "noopener,noreferrer",
              );
            },
          },
        });
      } else {
        toast.success(t("sqlDashboard.googleSheetsExported"));
      }
    } catch (error) {
      const failure = error as {
        errorCode?: unknown;
        details?: { reason?: unknown };
      } | null;
      if (failure?.errorCode === GOOGLE_SHEETS_NOT_CONNECTED_ERROR_CODE) {
        toast.info(
          t(
            failure.details?.reason === "reauthorize"
              ? "sqlDashboard.googleSheetsReconnectRequired"
              : "sqlDashboard.googleSheetsConnectRequired",
          ),
        );
        void navigate(GOOGLE_SHEETS_CONNECT_PATH);
        return;
      }
      toast.error(
        t("sqlDashboard.googleSheetsExportFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }, [dashboardId, exportToGoogleSheets, filters, navigate, panel, t]);

  const handlePromoteCustomBlock = useCallback(() => {
    const extensionId = panel.config?.extensionId;
    if (!dashboardId || !extensionId) return;
    const dashboardName =
      typeof extensionContext?.dashboardName === "string"
        ? extensionContext.dashboardName
        : undefined;
    sendToAgentChat(
      buildCustomBlockPromotionRequest(
        {
          dashboardId,
          dashboardName,
          panelId: panel.id,
          panelTitle: panel.title,
          extensionId,
          nativeGapReason: panel.config?.customBlock?.nativeGapReason,
        },
        t("sqlDashboard.promoteCustomBlockMessage", { title: panel.title }),
      ),
    );
  }, [dashboardId, extensionContext, panel, t]);

  const handleCardClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          "button, a, input, textarea, select, [role='menuitem'], [role='menuitemradio'], [data-no-panel-chat-select]",
        )
      ) {
        return;
      }
      onSelectForChat?.({ focus: false });
    },
    [onSelectForChat],
  );

  useEffect(() => {
    if (forcedVisible) return;

    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisibility({ key: visibilityKey, intersecting: true });
      return;
    }

    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (active && latest) {
          setVisibility({
            key: visibilityKey,
            intersecting: latest.isIntersecting,
          });
        }
      },
      {
        rootMargin: "64px 0px",
        threshold: 0.01,
      },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [forcedVisible, visibilityKey]);

  useEffect(() => {
    if (menuOpen || !openConfirmAfterMenuClose) return;
    const frame = requestAnimationFrame(() => {
      setOpenConfirmAfterMenuClose(false);
      setConfirmOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [menuOpen, openConfirmAfterMenuClose]);

  const requestDeleteConfirmation = useCallback(() => {
    setOpenConfirmAfterMenuClose(true);
    setMenuOpen(false);
  }, []);

  const copyTileLink = useCallback(async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("tile", panel.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success(t("sidebar.linkCopied"));
    } catch {
      toast.error(t("sidebar.copyLinkFailed"));
    }
  }, [panel.id, t]);

  if (panel.chartType === "section") {
    return (
      <div
        ref={setCardNodeRef}
        style={isDragSource ? { zIndex: 50 } : undefined}
        data-dragging={isDragSource ? "true" : undefined}
        className="dashboard-section-card group relative mt-2 first:mt-0"
      >
        <div className="flex items-center gap-2 pb-2">
          <h2 className="text-base font-semibold flex-1">{panel.title}</h2>
          {editable ? (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
              <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="p-1 rounded text-muted-foreground hover:text-foreground"
                        aria-label={t("sqlDashboard.sectionOptions")}
                      >
                        <IconDotsVertical className="h-3.5 w-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("sqlDashboard.sectionOptions")}
                  </TooltipContent>
                </Tooltip>
                <DropdownMenuContent align="end" className="w-40">
                  {onEdit && (
                    <DropdownMenuItem onSelect={() => onEdit()}>
                      <IconPencil className="h-4 w-4 mr-2" />
                      {t("sidebar.edit")}
                    </DropdownMenuItem>
                  )}
                  {onEdit && <DropdownMenuSeparator />}
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      requestDeleteConfirmation();
                    }}
                  >
                    <IconTrash className="h-4 w-4 mr-2" />
                    {t("sidebar.delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <PanelDragHandle
                panelId={panel.id}
                label={t("sqlDashboard.dragToReorder")}
                className="p-1 rounded cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"
                iconClassName="h-3.5 w-3.5"
              />
            </div>
          ) : null}
        </div>
        <DashboardPanelDescription
          description={panel.config?.description}
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        />
        {editable ? (
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("sqlDashboard.deleteSectionTitle")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("sqlDashboard.deleteSectionDescription", {
                    title: panel.title,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("sidebar.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmOpen(false);
                    onRemove();
                  }}
                >
                  {t("sidebar.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    );
  }

  if (panel.chartType === "extension") {
    return (
      <div
        ref={setCardNodeRef}
        id={dashboardTileElementId(panel.id)}
        onClick={handleCardClick}
        style={isDragSource ? { zIndex: 50 } : undefined}
        data-dragging={isDragSource ? "true" : undefined}
        data-chat-selected={selectedForChat ? "true" : undefined}
        data-dashboard-report-panel-id={panel.id}
        data-dashboard-report-panel-title={panel.title}
        className={cn(
          "dashboard-extension-card group relative h-full rounded-lg transition-colors",
          selectedForChat && "border-foreground/35 ring-1 ring-foreground/10",
          highlighted && "ring-2 ring-primary",
        )}
      >
        {!expanded && (
          <SqlChart
            key={extRefreshKey}
            panel={panel}
            resolvedSql={resolvedSql}
            loadData
            timeRange={timeRange}
            reportScreenshot={reportScreenshot}
            dashboardId={dashboardId}
            extensionContext={extensionContext}
          />
        )}
        <div className="absolute right-1 top-1 flex items-center gap-1 opacity-0 group-hover:opacity-100">
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <button
                    className="p-1 rounded bg-background/80 text-muted-foreground hover:text-foreground"
                    aria-label={t("sqlDashboard.panelOptions")}
                  >
                    <IconDotsVertical className="h-3.5 w-3.5" />
                  </button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>{t("sqlDashboard.panelOptions")}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel className="font-normal">
                <span className="block text-xs font-medium text-foreground">
                  {t("sqlDashboard.customBlock")}
                </span>
                <span className="block text-[10px] leading-tight text-muted-foreground">
                  {t(
                    panel.config?.customBlock?.authoredBy === "agent"
                      ? "sqlDashboard.customBlockAgentProvenance"
                      : "sqlDashboard.customBlockProvenance",
                  )}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() =>
                  onSelectForChat?.({ openSidebar: true, focus: true })
                }
              >
                <IconMessageCircle className="h-4 w-4 mr-2" />
                {t("sqlDashboard.chatWithPanel")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setExpanded(true)}>
                <IconMaximize className="h-4 w-4 mr-2" />
                {t("sqlDashboard.fullScreen")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void copyTileLink()}>
                <IconLink className="h-4 w-4 mr-2" />
                {t("sidebar.copyLink")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setExtRefreshKey((k) => k + 1)}>
                <IconRefresh className="h-4 w-4 mr-2" />
                {t("sqlDashboard.refresh")}
              </DropdownMenuItem>
              {editable && panel.config?.extensionId ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handlePromoteCustomBlock}>
                    <IconArrowUpRight className="h-4 w-4 mr-2" />
                    {t("sqlDashboard.promoteToAppCode")}
                  </DropdownMenuItem>
                </>
              ) : null}
              {editable ? (
                <>
                  <DropdownMenuSeparator />
                  {onEdit ? (
                    <DropdownMenuItem onSelect={() => onEdit()}>
                      <IconPencil className="h-4 w-4 mr-2" />
                      {t("sidebar.edit")}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      requestDeleteConfirmation();
                    }}
                  >
                    <IconTrash className="h-4 w-4 mr-2" />
                    {t("sidebar.delete")}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
          {editable ? (
            <PanelDragHandle
              panelId={panel.id}
              label={t("sqlDashboard.dragToReorder")}
              className="p-1 rounded bg-background/80 cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"
              iconClassName="h-3.5 w-3.5"
            />
          ) : null}
        </div>
        <Dialog open={expanded} onOpenChange={setExpanded}>
          <DialogContent
            className="flex h-[90vh] w-[95vw] max-w-[1400px] flex-col gap-4"
            style={{ "--table-surface": "var(--background)" } as CSSProperties}
          >
            <DialogHeader className="shrink-0 pr-8 text-left">
              <DialogTitle className="truncate">{panel.title}</DialogTitle>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-auto">
              <ChartFillHeight>
                <SqlChart
                  key={extRefreshKey}
                  panel={panel}
                  resolvedSql={resolvedSql}
                  loadData
                  timeRange={timeRange}
                  reportScreenshot={reportScreenshot}
                  dashboardId={dashboardId}
                  extensionContext={extensionContext}
                />
              </ChartFillHeight>
            </div>
          </DialogContent>
        </Dialog>
        {editable ? (
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("sqlDashboard.deletePanelTitle")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("sqlDashboard.deletePanelDescription", {
                    title: panel.title,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("sidebar.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    setConfirmOpen(false);
                    onRemove();
                  }}
                >
                  {t("sidebar.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    );
  }

  const showPanelMenu = true;

  return (
    <div
      ref={setCardNodeRef}
      id={dashboardTileElementId(panel.id)}
      onClick={handleCardClick}
      style={isDragSource ? { zIndex: 50 } : undefined}
      data-dragging={isDragSource ? "true" : undefined}
      data-chat-selected={selectedForChat ? "true" : undefined}
      data-dashboard-report-panel-id={panel.id}
      data-dashboard-report-panel-title={panel.title}
      data-row-breakdown-panel={breakdowns ? panel.id : undefined}
      className="dashboard-chart-card group relative h-full hover:z-20 focus-within:z-20"
    >
      <Card
        className={cn(
          "flex h-full flex-col overflow-visible transition-colors",
          selectedForChat && "border-foreground/35 ring-1 ring-foreground/10",
          highlighted && "ring-2 ring-primary",
        )}
      >
        <CardHeader className="dashboard-panel-header grid space-y-0 shrink-0 pb-2">
          <div className="dashboard-panel-title flex min-w-0 items-center gap-1">
            <PanelTitle title={panel.title} />
            <DataNoteFlag notes={flaggedDataNotes} panelId={panel.id} />
            {timeRangeOverrideLabel ? (
              <Badge
                variant="secondary"
                className="max-w-20 min-w-0 shrink truncate px-1.5 py-0 text-[10px] font-normal"
                title={timeRangeOverrideLabel}
              >
                <span className="sr-only">
                  {t("sqlDashboard.chartTimeRangeOverride")}{" "}
                </span>
                {timeRangeOverrideLabel}
              </Badge>
            ) : null}
          </div>
          <div className="dashboard-panel-freshness min-w-0 overflow-hidden">
            {panelFreshness ? (
              <PanelFreshnessClock
                freshness={panelFreshness}
                showAge
                className="h-6 w-full px-1"
              />
            ) : null}
          </div>
          <div className="dashboard-panel-actions flex items-center justify-end gap-1 opacity-0 transition-opacity motion-reduce:transition-none group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            {!editable || onSaveSql ? (
              <ViewSqlPopover
                panel={panel}
                resolvedSql={resolvedSql}
                onSaveSql={onSaveSql}
                editable={editable}
              >
                <button
                  className="p-1 rounded text-muted-foreground hover:text-foreground"
                  aria-label={t("sqlDashboard.viewSql")}
                  title={t("sqlDashboard.viewSql")}
                >
                  <IconCode className="h-3.5 w-3.5" />
                </button>
              </ViewSqlPopover>
            ) : null}
            {showPanelMenu ? (
              <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="p-1 rounded text-muted-foreground hover:text-foreground"
                        aria-label={t("sqlDashboard.panelOptions")}
                      >
                        <IconDotsVertical className="h-3.5 w-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("sqlDashboard.panelOptions")}
                  </TooltipContent>
                </Tooltip>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem
                    onSelect={() =>
                      onSelectForChat?.({ openSidebar: true, focus: true })
                    }
                  >
                    <IconMessageCircle className="h-4 w-4 mr-2" />
                    {t("sqlDashboard.chatWithPanel")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {timeRangeFilter?.options?.length ? (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        {timeRangeFilter.label}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-52">
                        <DropdownMenuRadioGroup
                          value={timeRangeOverride ?? INHERIT_TIME_RANGE}
                          onValueChange={(value) =>
                            onTimeRangeOverrideChange?.(
                              value === INHERIT_TIME_RANGE ? null : value,
                            )
                          }
                        >
                          <DropdownMenuRadioItem value={INHERIT_TIME_RANGE}>
                            {t("sqlDashboard.chartTimeRangeInherit")}
                          </DropdownMenuRadioItem>
                          {timeRangeFilter.options.map((opt) => (
                            <DropdownMenuRadioItem
                              key={opt.value}
                              value={opt.value}
                            >
                              {opt.label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  ) : null}
                  <DropdownMenuItem onSelect={() => openExpanded("chart")}>
                    <IconMaximize className="h-4 w-4 mr-2" />
                    {t("sqlDashboard.fullScreen")}
                  </DropdownMenuItem>
                  {canViewData ? (
                    <DropdownMenuItem onSelect={() => openExpanded("data")}>
                      <IconTable className="h-4 w-4 mr-2" />
                      {t("sqlDashboard.viewData")}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem onSelect={() => void copyTileLink()}>
                    <IconLink className="h-4 w-4 mr-2" />
                    {t("sidebar.copyLink")}
                  </DropdownMenuItem>
                  {dataNoteActions?.add ? (
                    <DropdownMenuItem
                      onSelect={() => dataNoteActions.add?.(panel.id)}
                    >
                      <IconFlag className="h-4 w-4 mr-2" />
                      {t("annotations.addDataNote")}
                    </DropdownMenuItem>
                  ) : null}
                  {/* The note cards are hover-only, so keyboard users hide a note here. */}
                  {dataNoteActions?.hide
                    ? panelDataNotes.map((note) => (
                        <DropdownMenuItem
                          key={note.id}
                          disabled={isPendingAnnotation(note.id)}
                          onSelect={() =>
                            dataNoteActions.hide?.(note.id, panel.id)
                          }
                        >
                          <IconEyeOff className="h-4 w-4 mr-2 shrink-0" />
                          <span className="min-w-0 truncate">
                            {t("annotations.hideNoteHere", {
                              title: note.title,
                            })}
                          </span>
                        </DropdownMenuItem>
                      ))
                    : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={!exportCsv}
                    onSelect={() => exportCsv?.()}
                  >
                    <IconDownload className="h-4 w-4 mr-2" />
                    {t("sqlDashboard.downloadCsv")}
                  </DropdownMenuItem>
                  {panel.chartType === "table" && (
                    <DropdownMenuItem
                      disabled={!copyTable}
                      onSelect={() => void handleCopyTable()}
                    >
                      <IconCopy className="h-4 w-4 mr-2" />
                      {t("sqlDashboard.copyTable")}
                    </DropdownMenuItem>
                  )}
                  {dashboardId ? (
                    <DropdownMenuItem
                      disabled={!exportCsv || exportToGoogleSheets.isPending}
                      onSelect={() => void handleExportToGoogleSheets()}
                    >
                      <IconBrandGoogle className="h-4 w-4 mr-2" />
                      {exportToGoogleSheets.isPending
                        ? t("sqlDashboard.exportingToGoogleSheets")
                        : t("sqlDashboard.exportToGoogleSheets")}
                    </DropdownMenuItem>
                  ) : null}
                  {editable ? <DropdownMenuSeparator /> : null}
                  {editable && onEdit && (
                    <DropdownMenuItem onSelect={() => onEdit()}>
                      <IconPencil className="h-4 w-4 mr-2" />
                      {t("sidebar.edit")}
                    </DropdownMenuItem>
                  )}
                  {!editable ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem onSelect={handleRefresh}>
                    <IconRefresh className="h-4 w-4 mr-2" />
                    {t("sqlDashboard.refresh")}
                  </DropdownMenuItem>
                  {editable ? (
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        requestDeleteConfirmation();
                      }}
                    >
                      <IconTrash className="h-4 w-4 mr-2" />
                      {t("sidebar.delete")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {editable ? (
              <PanelDragHandle
                panelId={panel.id}
                label={t("sqlDashboard.dragToReorder")}
                className="p-1 rounded cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"
                iconClassName="h-3.5 w-3.5"
              />
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="dashboard-chart-content flex flex-1 flex-col overflow-visible pt-0">
          <DataNoteRangeProvider value={dataNoteRange}>
            <UnplacedDataNotesListener value={setUnplacedDataNotes}>
              <SqlChart
                panel={panel}
                resolvedSql={resolvedSql}
                loadData={shouldLoadData}
                retainWhileOffscreen
                timeRange={timeRange}
                reportScreenshot={reportScreenshot}
                refreshToken={refreshToken}
                onRefreshRequested={handleRefresh}
                dashboardId={dashboardId}
                onDatumClick={setDrilldownDatum}
                onExportCsvChange={handleExportCsvChange}
                onFreshnessChange={handleFreshnessChange}
                onCopyTableChange={handleCopyTableChange}
                {...tableColumnProps}
                {...breakdownRowProps}
                extensionContext={extensionContext}
              />
            </UnplacedDataNotesListener>
          </DataNoteRangeProvider>
          <DataNoteLines notes={listedDataNotes} panelId={panel.id} />
        </CardContent>
      </Card>

      {breakdowns ? (
        <RowBreakdownSheet
          panel={panel}
          breakdowns={breakdowns}
          dashboardId={dashboardId}
          filters={filters ?? {}}
          selection={breakdownSelection}
          onSelectionChange={setBreakdownSelection}
        />
      ) : null}

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent
          className="flex h-[90vh] w-[95vw] max-w-[1400px] flex-col gap-4"
          style={{ "--table-surface": "var(--background)" } as CSSProperties}
        >
          <DialogHeader className="shrink-0 flex-row items-center gap-3 space-y-0 pr-8 text-left">
            <DialogTitle className="min-w-0 flex-1 truncate">
              {panel.title}
            </DialogTitle>
            {canViewData ? (
              <ToggleGroup
                type="single"
                value={expandedView}
                onValueChange={(value) => {
                  if (value === "chart" || value === "data") {
                    setExpandedView(value);
                  }
                }}
                aria-label={t("sqlDashboard.panelViewLabel")}
                className="h-8 shrink-0 gap-0.5 rounded-md border p-0.5"
              >
                <ToggleGroupItem
                  value="chart"
                  className="h-6 px-2 text-xs text-muted-foreground aria-checked:bg-accent aria-checked:text-foreground aria-checked:shadow-sm"
                >
                  <IconChartBar className="h-3.5 w-3.5" />
                  {t("sqlDashboard.chartView")}
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="data"
                  className="h-6 px-2 text-xs text-muted-foreground aria-checked:bg-accent aria-checked:text-foreground aria-checked:shadow-sm"
                >
                  <IconTable className="h-3.5 w-3.5" />
                  {t("sqlDashboard.dataView")}
                </ToggleGroupItem>
              </ToggleGroup>
            ) : null}
          </DialogHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-auto">
            {canViewData && expandedView === "data" ? (
              <ChartFillHeight>
                <SqlChart
                  panel={dataPanel}
                  resolvedSql={resolvedSql}
                  loadData
                  timeRange={timeRange}
                  refreshToken={refreshToken}
                  onRefreshRequested={handleRefresh}
                  dashboardId={dashboardId}
                />
              </ChartFillHeight>
            ) : (
              <DataNoteRangeProvider value={dataNoteRange}>
                <ChartFillHeight>
                  <SqlChart
                    panel={panel}
                    resolvedSql={resolvedSql}
                    loadData
                    timeRange={timeRange}
                    reportScreenshot={reportScreenshot}
                    refreshToken={refreshToken}
                    onRefreshRequested={handleRefresh}
                    {...tableColumnProps}
                    dashboardId={dashboardId}
                    onDatumClick={setDrilldownDatum}
                  />
                </ChartFillHeight>
              </DataNoteRangeProvider>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {drilldownDatum ? (
        <PanelDrilldownDialog
          panel={panel}
          datum={drilldownDatum}
          resolvedSql={resolvedSql}
          dashboardId={dashboardId}
          filters={filters}
          onClose={() => setDrilldownDatum(null)}
        />
      ) : null}

      {editable ? (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("sqlDashboard.deletePanelTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("sqlDashboard.deletePanelDescription", {
                  title: panel.title,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("sidebar.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setConfirmOpen(false);
                  onRemove();
                }}
              >
                {t("sidebar.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}
