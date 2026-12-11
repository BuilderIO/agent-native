import { trackEvent } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { type CollabUser } from "@agent-native/core/client/collab";
import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useLabState } from "@agent-native/core/client/labs";
import {
  openMcpAppHostLink,
  useIsMcpAppWidgetEmbed,
  useIsMcpDirectoryWidgetWriteEmbed,
} from "@agent-native/core/client/mcp-app-host";
import { buildSettingsRoute } from "@agent-native/core/client/navigation";
import {
  isWiderVisibility,
  type EmbedVisibility,
} from "@agent-native/core/shared";
import { CreativeContextShareTab } from "@agent-native/creative-context/client";
import type { ShareButtonActionHandle } from "@agent-native/toolkit/app/sharing";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import { PresenceBar } from "@agent-native/toolkit/collab-ui";
import {
  buildAgentShareDeepLink,
  JoinedShareControl,
  ShareTrigger,
  type AgentShareDestination,
} from "@agent-native/toolkit/sharing";
import {
  ANALYTICS_CHART_TAG,
  type AnalyticsChartData,
} from "@shared/analytics-chart-block";
import { analyticsChartsInBody } from "@shared/analytics-charts-in-body";
import type {
  ContentDatabaseNavigationPageResponse,
  Document,
  DocumentSourceInfo,
} from "@shared/api";
import { isCollectionFormPage } from "@shared/form-page-schemas";
import { CONTENT_RULES } from "@shared/labs";
import {
  IconArrowBarDown,
  IconArrowBarUp,
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconDotsVertical,
  IconExternalLink,
  IconFolder,
  IconLinkOff,
  IconLoader2,
  IconSearch,
  IconFileText,
  IconTrash,
  IconPlus,
  IconRefresh,
  IconPencil,
  IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type Ref,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { ContentIcon } from "../icons/ContentIcon";
import {
  analyticsShareAsks,
  analyticsShareCheck,
  subPageChartsNeedReading,
  subPageChartsRead,
  type ChartsGoingWider,
  type ChartsRead,
} from "./analytics-chart/analytics-chart-share";
import {
  designShareAsks,
  designShareDetail,
} from "./design-screen/design-screen-share";
import { useDesignScreenShareCheck } from "./design-screen/use-design-screen-share";
import { useFormCanvas } from "./form-canvas/form-canvas-context";
import { ShareFormButton } from "./form-canvas/ShareFormPanel";

const NO_CHARTS: AnalyticsChartData[] = [];
// A widget can't make a page public when that would carry sub-pages: core
// refuses the change and sends the person to the app.
const WIDGET_SUB_PAGES: ChartsRead = { charts: NO_CHARTS, unread: false };

const AgentsShareTab = lazy(() =>
  import("./AgentsShareTab").then((m) => ({ default: m.AgentsShareTab })),
);
const ShareButton = lazy(() =>
  import("@agent-native/toolkit/app/sharing").then((m) => ({
    default: m.ShareButton,
  })),
);

import { CONTENT_SHEET_MAX_WIDTH } from "@/components/layout/content-layout";
import { useSidebarTrigger } from "@/components/layout/sidebar-trigger";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  contentNavigationBranchFilter,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
} from "@/hooks/use-content-action-mutation";
import { useCreativeContextLab } from "@/hooks/use-creative-context-lab";
import { useElementWidthValue } from "@/hooks/use-element-width-value";
import { useLocalStorage } from "@/hooks/use-local-storage";
import {
  resolveNotionSetupTarget,
  isDocumentSyncStatusCurrent,
  useNotionConnection,
  useDocumentSyncStatus,
  useLinkDocumentToNotion,
  useUnlinkDocumentFromNotion,
  usePullDocumentFromNotion,
  usePushDocumentToNotion,
  useResolveDocumentSyncConflict,
  useSearchNotionPages,
  useCreateAndLinkNotionPage,
} from "@/hooks/use-notion";
import { contentAgentPromptValues } from "@/lib/content-agent-prompt";
import { documentQueryFilter } from "@/lib/document-query";
import {
  filesNavigationPageParams,
  useFilesNavigationPage,
} from "@/lib/files-navigation";
import {
  localSourceAbsolutePath,
  revealLinkedLocalSourceFile,
} from "@/lib/local-content-source-files";
import { cn } from "@/lib/utils";

import { type AgentLevel, AgentLevelNote, useAgentLevel } from "./AgentLevel";
import { AutoSyncToggle } from "./AutoSyncToggle";
import { ContentRulesDialog } from "./database/ContentRulesDialog";
import {
  DatabaseExportDialog,
  type DatabaseExportContext,
} from "./database/DatabaseExportDialog";
import {
  type DocumentPagePanelTab,
  leaveEscapeToPagePanel,
} from "./document-page-panel-state";
import { DocumentPanelTabs } from "./DocumentPanelTabs";
import { MenuSwitchItem } from "./MenuSwitchItem";
import { usePreviewControls } from "./preview-controls";
import { usePageFullWidth } from "./use-page-full-width";
import {
  VersionHistoryPanel,
  type HistoryRestoreApplyResult,
} from "./VersionHistoryPanel";

type ExportFormat = "pdf" | "markdown" | "html";

interface ExportDocumentResult {
  filename: string;
  mimeType: string;
  content: string;
  format: ExportFormat;
  print: boolean;
}

function downloadExportFile(result: ExportDocumentResult) {
  const blob = new Blob([result.content], { type: result.mimeType });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = result.filename;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function printExportHtml(result: ExportDocumentResult) {
  const iframe = window.document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  window.document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDocument = frameWindow?.document;
  if (!frameWindow || !frameDocument) {
    iframe.remove();
    throw new Error("Could not open the print preview.");
  }

  const cleanup = () => {
    setTimeout(() => iframe.remove(), 500);
  };

  frameWindow.addEventListener("afterprint", cleanup, { once: true });
  frameDocument.open();
  frameDocument.write(result.content);
  frameDocument.close();

  window.setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
  }, 100);

  window.setTimeout(cleanup, 60_000);
}

function NotionIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("notion-logo-icon", className)}>
      <path
        className="notion-logo-icon-face"
        d="M6.017 4.313l55.333 -4.087c6.797 -0.583 8.543 -0.19 12.817 2.917l17.663 12.443c2.913 2.14 3.883 2.723 3.883 5.053v68.243c0 4.277 -1.553 6.807 -6.99 7.193L24.467 99.967c-4.08 0.193 -6.023 -0.39 -8.16 -3.113L3.3 79.94c-2.333 -3.113 -3.3 -5.443 -3.3 -8.167V11.113c0 -3.497 1.553 -6.413 6.017 -6.8z"
      />
      <path
        className="notion-logo-icon-mark"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M61.35 0.227l-55.333 4.087C1.553 4.7 0 7.617 0 11.113v60.66c0 2.723 0.967 5.053 3.3 8.167l13.007 16.913c2.137 2.723 4.08 3.307 8.16 3.113l64.257 -3.89c5.433 -0.387 6.99 -2.917 6.99 -7.193V20.64c0 -2.21 -0.873 -2.847 -3.443 -4.733L74.167 3.143c-4.273 -3.107 -6.02 -3.5 -12.817 -2.917zM25.92 19.523c-5.247 0.353 -6.437 0.433 -9.417 -1.99L8.927 11.507c-0.77 -0.78 -0.383 -1.753 1.557 -1.947l53.193 -3.887c4.467 -0.39 6.793 1.167 8.54 2.527l9.123 6.61c0.39 0.197 1.36 1.36 0.193 1.36l-54.933 3.307 -0.68 0.047zM19.803 88.3V30.367c0 -2.53 0.777 -3.697 3.103 -3.893L86 22.78c2.14 -0.193 3.107 1.167 3.107 3.693v57.547c0 2.53 -0.39 4.67 -3.883 4.863l-60.377 3.5c-3.493 0.193 -5.043 -0.97 -5.043 -4.083zm59.6 -54.827c0.387 1.75 0 3.5 -1.75 3.7l-2.91 0.577v42.773c-2.527 1.36 -4.853 2.137 -6.797 2.137 -3.107 0 -3.883 -0.973 -6.21 -3.887l-19.03 -29.94v28.967l6.02 1.363s0 3.5 -4.857 3.5l-13.39 0.777c-0.39 -0.78 0 -2.723 1.357 -3.11l3.497 -0.97v-38.3L30.48 40.667c-0.39 -1.75 0.58 -4.277 3.3 -4.473l14.367 -0.967 19.8 30.327v-26.83l-5.047 -0.58c-0.39 -2.143 1.163 -3.7 3.103 -3.89l13.4 -0.78z"
      />
    </svg>
  );
}

function formatEditedLabel(updatedAt?: string | null) {
  if (!updatedAt) return null;
  const timestamp = new Date(updatedAt).getTime();
  if (!Number.isFinite(timestamp)) return null;

  const diffMs = Math.max(0, Date.now() - timestamp);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diffMs < minute) return "Edited just now";
  if (diffMs < hour) {
    const minutes = Math.max(1, Math.round(diffMs / minute));
    return `Edited ${minutes}m ago`;
  }
  if (diffMs < day) {
    const hours = Math.max(1, Math.round(diffMs / hour));
    return `Edited ${hours}h ago`;
  }
  if (diffMs < 7 * day) {
    const days = Math.max(1, Math.round(diffMs / day));
    return `Edited ${days}d ago`;
  }

  return `Edited ${new Date(updatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}`;
}

export function ToolbarBreadcrumb({
  items,
  currentDocumentId,
  ariaLabel,
  untitledLabel,
  onOpen,
}: {
  items: ToolbarBreadcrumbItem[];
  currentDocumentId: string;
  ariaLabel: string;
  untitledLabel: string;
  onOpen: ToolbarBreadcrumbOpen;
}) {
  const navRef = useRef<HTMLElement>(null);
  const foldWidth = useElementWidthValue<number | undefined>(
    navRef,
    breadcrumbFoldWidth,
    undefined,
  );
  const visibleItems = compactToolbarBreadcrumbItems(items, foldWidth);
  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className="flex min-w-0 flex-1 items-center gap-1 text-sm text-foreground"
    >
      {visibleItems.map((item, index) => (
        <ToolbarBreadcrumbSegment
          key={`${item.id ?? item.title}-${index}`}
          item={item}
          isLast={index === visibleItems.length - 1}
          currentDocumentId={currentDocumentId}
          untitledLabel={untitledLabel}
          onOpen={onOpen}
        />
      ))}
    </nav>
  );
}

type ToolbarBreadcrumbSegmentProps = {
  item: ToolbarBreadcrumbItem;
  isLast: boolean;
  currentDocumentId: string;
  untitledLabel: string;
  onOpen: ToolbarBreadcrumbOpen;
};

function ToolbarBreadcrumbSegment(props: ToolbarBreadcrumbSegmentProps) {
  return props.item.siblings ? (
    <ToolbarBreadcrumbPeerSegment {...props} siblings={props.item.siblings} />
  ) : (
    <ToolbarBreadcrumbSegmentView
      {...props}
      hasMenu={Boolean(props.item.menuItems?.length)}
    />
  );
}

function ToolbarBreadcrumbPeerSegment({
  siblings,
  ...props
}: ToolbarBreadcrumbSegmentProps & { siblings: ToolbarBreadcrumbSiblings }) {
  const cachedPeerCount = useCachedBreadcrumbPeerCount(siblings, props.item.id);
  return (
    <ToolbarBreadcrumbSegmentView
      {...props}
      hasMenu={cachedPeerCount === null || cachedPeerCount >= 2}
    />
  );
}

function ToolbarBreadcrumbSegmentView({
  item,
  isLast,
  currentDocumentId,
  untitledLabel,
  onOpen,
  hasMenu,
}: ToolbarBreadcrumbSegmentProps & { hasMenu: boolean }) {
  const label = item.title.trim() || untitledLabel;
  const content = (
    <>
      {item.icon ? (
        <ContentIcon value={item.icon} size={14} className="shrink-0" />
      ) : item.iconKind === "folder" ? (
        <IconFolder className="size-3.5 shrink-0 text-muted-foreground" />
      ) : null}
      <span className="truncate">{label}</span>
    </>
  );

  const canNavigate = item.id && item.id !== currentDocumentId;
  const pageButton = canNavigate ? (
    <button
      type="button"
      className="flex min-w-0 max-w-48 items-center gap-1 rounded px-1.5 py-1 text-left text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => onOpen(item.id!, item.filesDatabaseId)}
    >
      {content}
    </button>
  ) : null;

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1",
        isLast && "min-w-[min(6rem,100%)]",
        item.fold && "shrink-0",
      )}
    >
      {hasMenu ? (
        <>
          {pageButton}
          <ToolbarBreadcrumbMenu
            item={item}
            label={label}
            currentDocumentId={currentDocumentId}
            current={isLast}
            untitledLabel={untitledLabel}
            onOpen={onOpen}
          >
            {canNavigate ? (
              <IconChevronDown className="size-3.5 shrink-0" />
            ) : (
              content
            )}
          </ToolbarBreadcrumbMenu>
        </>
      ) : canNavigate ? (
        pageButton
      ) : (
        <span
          className={cn(
            "flex min-w-0 max-w-56 items-center gap-1 truncate px-1.5 py-1",
            isLast ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {content}
        </span>
      )}
      {!isLast ? (
        <span className="shrink-0 text-muted-foreground/70">/</span>
      ) : null}
    </div>
  );
}

export type ToolbarBreadcrumbOpen = (
  id: string,
  filesDatabaseId?: string | null,
) => void;

/** The Files branch whose pages list a breadcrumb item's peers. */
export interface ToolbarBreadcrumbSiblings {
  filesDatabaseId: string;
  parentId: string | null;
}

export interface ToolbarBreadcrumbItem {
  id?: string;
  title: string;
  icon?: Document["icon"];
  iconKind?: "folder";
  filesDatabaseId?: string | null;
  menuItems?: ToolbarBreadcrumbMenuItem[];
  /** The "…" menu folded ancestors go into; it keeps its width. */
  fold?: boolean;
  /** Peers load when the menu opens instead of arriving with the item. */
  siblings?: ToolbarBreadcrumbSiblings;
}

interface ToolbarBreadcrumbMenuItem {
  id: string;
  title: string;
  icon?: Document["icon"];
  iconKind?: "folder";
  filesDatabaseId?: string | null;
}

// The current page keeps `min-w-[min(6rem,100%)]`; ancestors and the "…"
// menu take the rest of the breadcrumb, at about these widths.
const BREADCRUMB_CURRENT_MIN_WIDTH = 96;
const BREADCRUMB_ANCESTOR_WIDTH = 120;
const BREADCRUMB_FOLD_WIDTH = 44;
const BREADCRUMB_MAX_NAMED_ANCESTORS = 2;

// The breadcrumb widths where `compactToolbarBreadcrumbItems` folds
// differently. Between two of them it shows the same items, so the nav
// re-renders only when it crosses one.
const BREADCRUMB_FOLD_WIDTHS = Array.from(
  { length: BREADCRUMB_MAX_NAMED_ANCESTORS },
  (_, index) => [
    BREADCRUMB_CURRENT_MIN_WIDTH + (index + 1) * BREADCRUMB_ANCESTOR_WIDTH,
    BREADCRUMB_CURRENT_MIN_WIDTH +
      BREADCRUMB_FOLD_WIDTH +
      (index + 1) * BREADCRUMB_ANCESTOR_WIDTH,
  ],
)
  .flat()
  .sort((left, right) => left - right);

export function breadcrumbFoldWidth(width: number) {
  return Math.max(0, ...BREADCRUMB_FOLD_WIDTHS.filter((step) => width >= step));
}

/** The narrowest the breadcrumb gets with its current page still readable. */
export function breadcrumbMinWidth(items: ToolbarBreadcrumbItem[]) {
  return items.length > 1
    ? BREADCRUMB_CURRENT_MIN_WIDTH + BREADCRUMB_FOLD_WIDTH
    : BREADCRUMB_CURRENT_MIN_WIDTH;
}

/**
 * The breadcrumb items that fit in `width`. Ancestors fold into a "…" menu,
 * the workspace first and the parent last, before the current page drops
 * below its readable width; at the narrowest, every ancestor is in the menu
 * beside the current page. Without a width, it shows the workspace, the
 * parent, and the page.
 */
export function compactToolbarBreadcrumbItems(
  items: ToolbarBreadcrumbItem[],
  width = Number.POSITIVE_INFINITY,
): ToolbarBreadcrumbItem[] {
  if (items.length === 0) return items;
  const current = items[items.length - 1];
  const ancestors = items.slice(0, -1);
  const room = width - BREADCRUMB_CURRENT_MIN_WIDTH;
  const namedAncestors = (space: number) =>
    Math.max(
      0,
      Math.min(
        BREADCRUMB_MAX_NAMED_ANCESTORS,
        Math.floor(space / BREADCRUMB_ANCESTOR_WIDTH),
      ),
    );
  if (ancestors.length <= namedAncestors(room)) return items;
  const named = namedAncestors(room - BREADCRUMB_FOLD_WIDTH);
  const tail = Math.min(named, 1);
  const head = named - tail;
  const hidden = ancestors.slice(head, ancestors.length - tail);
  return [
    ...ancestors.slice(0, head),
    {
      title: "…",
      fold: true,
      menuItems: hidden.flatMap((item) =>
        item.id
          ? [
              {
                id: item.id,
                title: item.title,
                icon: item.icon,
                iconKind: item.iconKind,
                filesDatabaseId: item.filesDatabaseId,
              },
            ]
          : [],
      ),
    },
    ...ancestors.slice(ancestors.length - tail),
    current,
  ];
}

export function firstSelectableBreadcrumbMenuItemId(
  menuItems: ToolbarBreadcrumbItem["menuItems"],
  currentDocumentId: string,
): string | null {
  return (
    menuItems?.find((menuItem) => menuItem.id !== currentDocumentId)?.id ?? null
  );
}

function ToolbarBreadcrumbMenu({
  item,
  label,
  currentDocumentId,
  current,
  untitledLabel,
  onOpen,
  children,
}: {
  item: ToolbarBreadcrumbItem;
  label: string;
  currentDocumentId: string;
  current: boolean;
  untitledLabel: string;
  onOpen: ToolbarBreadcrumbOpen;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedWithKeyboardRef = useRef(false);
  const firstSelectableItemRef = useRef<HTMLDivElement | null>(null);
  const firstSelectableItemId = firstSelectableBreadcrumbMenuItemId(
    item.menuItems,
    currentDocumentId,
  );

  function cancelClose() {
    if (!closeTimerRef.current) return;
    clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }

  function scheduleClose() {
    cancelClose();
    closeTimerRef.current = setTimeout(() => setOpen(false), 140);
  }

  useEffect(() => {
    if (!open || !openedWithKeyboardRef.current) return;
    openedWithKeyboardRef.current = false;
    const frame = requestAnimationFrame(() => {
      firstSelectableItemRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <DropdownMenu
      modal={false}
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) cancelClose();
        else openedWithKeyboardRef.current = false;
        setOpen(nextOpen);
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={label}
          className={cn(
            "flex min-w-0 max-w-48 items-center gap-1 rounded px-1.5 py-1 text-left hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            current ? "text-foreground" : "text-muted-foreground",
          )}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse") return;
            cancelClose();
            setOpen(true);
          }}
          onPointerDown={(event) => {
            if (
              event.pointerType === "mouse" &&
              open &&
              event.button === 0 &&
              !event.ctrlKey
            ) {
              event.preventDefault();
            }
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") scheduleClose();
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" ||
              event.key === " " ||
              event.key === "ArrowDown"
            ) {
              openedWithKeyboardRef.current = true;
              cancelClose();
            }
          }}
        >
          {children}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 w-64 overflow-auto"
        onKeyDown={cancelClose}
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onInteractOutside={(event) => {
          if (triggerRef.current?.contains(event.target as Node)) {
            event.preventDefault();
          }
        }}
      >
        {item.siblings ? (
          <ToolbarBreadcrumbSiblingPage
            siblings={item.siblings}
            currentDocumentId={currentDocumentId}
            untitledLabel={untitledLabel}
            onOpen={onOpen}
            firstItemRef={firstSelectableItemRef}
          />
        ) : (
          item.menuItems?.map((menuItem) => (
            <ToolbarBreadcrumbMenuEntry
              key={menuItem.id}
              menuItem={menuItem}
              itemRef={
                menuItem.id === firstSelectableItemId
                  ? firstSelectableItemRef
                  : undefined
              }
              currentDocumentId={currentDocumentId}
              untitledLabel={untitledLabel}
              onOpen={onOpen}
            />
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ToolbarBreadcrumbMenuEntry({
  menuItem,
  itemRef,
  currentDocumentId,
  untitledLabel,
  onOpen,
}: {
  menuItem: ToolbarBreadcrumbMenuItem;
  itemRef?: Ref<HTMLDivElement>;
  currentDocumentId: string;
  untitledLabel: string;
  onOpen: ToolbarBreadcrumbOpen;
}) {
  const menuLabel = menuItem.title.trim() || untitledLabel;
  return (
    <DropdownMenuItem
      ref={itemRef}
      disabled={menuItem.id === currentDocumentId}
      onSelect={() => onOpen(menuItem.id, menuItem.filesDatabaseId)}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">
        {menuItem.id === currentDocumentId ? (
          <IconCheck className="size-3.5" />
        ) : menuItem.icon ? (
          <ContentIcon value={menuItem.icon} size={14} />
        ) : menuItem.iconKind === "folder" ? (
          <IconFolder className="size-3.5 text-muted-foreground" />
        ) : (
          <IconFileText className="size-3.5 text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{menuLabel}</span>
    </DropdownMenuItem>
  );
}

function useBreadcrumbSiblingPage(
  siblings: ToolbarBreadcrumbSiblings,
  options: { enabled: boolean; cursor?: string },
) {
  const page = useFilesNavigationPage(
    filesNavigationPageParams({
      databaseId: siblings.filesDatabaseId,
      parentId: siblings.parentId,
      cursor: options.cursor,
    }),
    undefined,
    { enabled: options.enabled },
  );
  const data: ContentDatabaseNavigationPageResponse | undefined =
    page.data && !("available" in page.data) ? page.data : undefined;
  return { data, isError: page.isError, refetch: page.refetch };
}

// Reads the sidebar's cached page for the branch without fetching, so an item
// with no peers drops its menu once the tree has loaded.
function useCachedBreadcrumbPeerCount(
  siblings: ToolbarBreadcrumbSiblings,
  documentId: string | undefined,
) {
  const page = useBreadcrumbSiblingPage(siblings, { enabled: false });
  if (!page.data) return null;
  if (page.data.pagination.hasMore) return Number.POSITIVE_INFINITY;
  const peers = page.data.items.filter((peer) => peer.sourceKind !== "folder");
  const listed = page.data.items.some((peer) => peer.documentId === documentId);
  return peers.length + (listed ? 0 : 1);
}

function ToolbarBreadcrumbSiblingPage({
  siblings,
  cursor,
  precedingIds = new Set(),
  currentDocumentId,
  untitledLabel,
  onOpen,
  firstItemRef,
}: {
  siblings: ToolbarBreadcrumbSiblings;
  cursor?: string;
  precedingIds?: ReadonlySet<string>;
  currentDocumentId: string;
  untitledLabel: string;
  onOpen: ToolbarBreadcrumbOpen;
  firstItemRef?: Ref<HTMLDivElement>;
}) {
  const t = useT();
  const [nextPageVisible, setNextPageVisible] = useState(false);
  const page = useBreadcrumbSiblingPage(siblings, {
    enabled: true,
    cursor,
  });
  if (page.isError) {
    return (
      <DropdownMenuItem
        onSelect={(event) => {
          event.preventDefault();
          void page.refetch();
        }}
      >
        {t("database.retry")}
      </DropdownMenuItem>
    );
  }
  if (!page.data) {
    return (
      <DropdownMenuItem disabled>{t("sidebar.loadingFiles")}</DropdownMenuItem>
    );
  }
  const peers = page.data.items.filter(
    (peer) =>
      peer.sourceKind !== "folder" && !precedingIds.has(peer.documentId),
  );
  const firstSelectableId = peers.find(
    (peer) => peer.documentId !== currentDocumentId,
  )?.documentId;
  const nextCursor = page.data.pagination.hasMore
    ? page.data.pagination.nextCursor
    : null;
  return (
    <>
      {peers.map((peer) => (
        <ToolbarBreadcrumbMenuEntry
          key={peer.documentId}
          menuItem={{
            id: peer.documentId,
            title: peer.title,
            icon: peer.icon,
            filesDatabaseId: siblings.filesDatabaseId,
          }}
          itemRef={
            peer.documentId === firstSelectableId ? firstItemRef : undefined
          }
          currentDocumentId={currentDocumentId}
          untitledLabel={untitledLabel}
          onOpen={onOpen}
        />
      ))}
      {nextCursor ? (
        nextPageVisible ? (
          <ToolbarBreadcrumbSiblingPage
            siblings={siblings}
            cursor={nextCursor}
            precedingIds={
              new Set([
                ...precedingIds,
                ...peers.map((peer) => peer.documentId),
              ])
            }
            currentDocumentId={currentDocumentId}
            untitledLabel={untitledLabel}
            onOpen={onOpen}
          />
        ) : (
          <DropdownMenuItem
            className="text-muted-foreground"
            onSelect={(event) => {
              event.preventDefault();
              setNextPageVisible(true);
            }}
          >
            {t("sidebar.showMore")}
          </DropdownMenuItem>
        )
      ) : null}
    </>
  );
}

interface DocumentToolbarProps {
  compact?: boolean;
  inert?: boolean;
  pageEditorOwner?: string;
  documentId: string;
  documentTitle?: string;
  documentContent?: string;
  breadcrumbItems?: ToolbarBreadcrumbItem[];
  documentUpdatedAt?: string | null;
  prepareHistoryRestore?: () => Promise<string>;
  historyRestoreReady?: boolean;
  onHistoryRestored?: (
    restored: Document,
  ) => HistoryRestoreApplyResult | Promise<HistoryRestoreApplyResult>;
  restoreUnavailableReason?: string;
  activeUsers?: CollabUser[];
  agentPresent?: boolean;
  agentActive?: boolean;
  currentUserEmail?: string;
  canEdit?: boolean;
  /** False hides Share; a widget offers it only on a document its viewer can edit. */
  canShare?: boolean;
  readOnly?: boolean;
  hideFromSearch?: boolean;
  agentLevel?: AgentLevel;
  canManageAgentTextLock?: boolean;
  source?: DocumentSourceInfo;
  canDelete?: boolean;
  deletePending?: boolean;
  onDelete?: () => Promise<void>;
  isFavorite?: boolean;
  onToggleFavorite?: (isFavorite: boolean) => void;
  fullWidth?: boolean;
  utilityPanel: DocumentPagePanelTab | null;
  pageChecksCount?: ReactNode;
  checksToLookAt?: number;
  /** Open comment threads on the Page, the count its Collection row shows. */
  openCommentCount?: number;
  onUtilityPanelChange: (
    panel: DocumentPagePanelTab | null,
    focusInside?: boolean,
  ) => void;
  showAgentTab?: boolean;
  panelId?: string | undefined;
  showCommentsControl?: boolean;
  commentsTriggerRef?: Ref<HTMLButtonElement>;
  utilityPanelFocusFallbackRef?: Ref<HTMLButtonElement>;
  databaseExportContext?: DatabaseExportContext | null;
  onOpenBreadcrumbItem?: ToolbarBreadcrumbOpen;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  canSuggest?: boolean;
  suggesting?: boolean;
  onCaptureEditorSelection?: (includeRemembered?: boolean) => void;
  onPreserveEditorSelection?: () => void;
  onRestoreEditorSelection?: () => void;
  onSuggestingChange?: (suggesting: boolean) => void;
  editorEscapeTargetRef?: Ref<HTMLButtonElement>;
  onImport?: () => void;
}

// PresenceBar's default.
const TOOLBAR_PRESENCE_AVATARS = 5;

// The toolbar's `px-4` and `gap-3`, and the sidebar trigger's `icon-lg`.
const TOOLBAR_PADDING = 32;
const TOOLBAR_GAP = 12;
const TOOLBAR_SIDEBAR_TRIGGER_WIDTH = 40;

// The room for the controls where the toolbar folds one step further. Under
// the first, presence shows fewer avatars. Then the Suggesting chip moves into
// the page-actions menu, presence leaves, and Share and Copy page link move
// into the menu. The Share popover anchors to its own trigger, which stays
// mounted, hidden, for the menu to open it. The panel tabs and the menu never
// fold, so the menu ends the bar at every width.
const TOOLBAR_FOLD_ROOMS = [440, 400, 340, 300];
const TOOLBAR_SHARE_FOLD = TOOLBAR_FOLD_ROOMS.length;
// A phone's bar, whatever room it has: Share lives in the menu, and the tabs
// and the menu are 44 px touch targets.
const TOOLBAR_PHONE_FOLD = TOOLBAR_SHARE_FOLD + 1;

/**
 * How far the toolbar folds its controls at `width`, when `reserved` of it
 * holds the padding, the sidebar trigger and the breadcrumb at their
 * narrowest.
 */
export function toolbarFoldLevel(
  width: number,
  reserved: number,
  viewportWidth: number,
) {
  if (viewportWidth <= CONTENT_SHEET_MAX_WIDTH) return TOOLBAR_PHONE_FOLD;
  const room = width - reserved;
  return TOOLBAR_FOLD_ROOMS.filter((step) => room < step).length;
}

// A widget's scoped session cannot list ancestors or peers, so its
// breadcrumb is the page it holds, without a menu.
function widgetBreadcrumbItems(
  items: ToolbarBreadcrumbItem[],
  documentId: string,
): ToolbarBreadcrumbItem[] {
  const current =
    items.find((item) => item.id === documentId) ?? items[items.length - 1];
  return [
    {
      id: current.id,
      title: current.title,
      icon: current.icon,
      iconKind: current.iconKind,
    },
  ];
}

function DocumentToolbarBar({
  floating,
  toolbarRef,
  className,
  children,
}: {
  floating: boolean;
  toolbarRef: Ref<HTMLDivElement>;
  className: string;
  children: ReactNode;
}) {
  if (floating) return children;
  return (
    <div
      ref={toolbarRef}
      className={className}
      data-editor-selection-continuation=""
    >
      {children}
    </div>
  );
}

function DocumentToolbarControls({
  floating,
  slot,
  inert,
  owner,
  children,
}: {
  floating: boolean;
  slot: HTMLElement | null;
  inert: boolean;
  owner: string | undefined;
  children: ReactNode;
}) {
  if (!floating) {
    return (
      <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
        {children}
      </div>
    );
  }
  const controls = (
    <span
      className="contents"
      inert={inert || undefined}
      data-page-editor-owner={owner}
    >
      {children}
    </span>
  );
  return slot ? (
    createPortal(controls, slot)
  ) : (
    <div
      className="flex items-center gap-0.5"
      data-editor-selection-continuation=""
    >
      {controls}
    </div>
  );
}

export function DocumentToolbar({
  compact = false,
  inert = false,
  pageEditorOwner,
  documentId,
  documentTitle,
  documentContent,
  breadcrumbItems = [],
  documentUpdatedAt,
  prepareHistoryRestore,
  historyRestoreReady = true,
  onHistoryRestored,
  restoreUnavailableReason,
  activeUsers,
  agentPresent,
  agentActive,
  currentUserEmail,
  canEdit = true,
  canShare = true,
  readOnly = false,
  hideFromSearch = false,
  agentLevel: savedAgentLevel = "edit",
  canManageAgentTextLock = false,
  source,
  canDelete = false,
  deletePending = false,
  onDelete,
  isFavorite = false,
  onToggleFavorite,
  fullWidth,
  utilityPanel,
  pageChecksCount,
  checksToLookAt = 0,
  openCommentCount = 0,
  onUtilityPanelChange,
  showAgentTab = false,
  panelId,
  showCommentsControl = true,
  commentsTriggerRef,
  utilityPanelFocusFallbackRef,
  databaseExportContext,
  onOpenBreadcrumbItem,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  canSuggest = false,
  suggesting = false,
  onCaptureEditorSelection,
  onPreserveEditorSelection,
  onRestoreEditorSelection,
  onSuggestingChange,
  editorEscapeTargetRef,
  onImport,
}: DocumentToolbarProps) {
  const sidebarTrigger = useSidebarTrigger();
  const t = useT();
  const inWidget = useIsMcpAppWidgetEmbed();
  const writeWidget = useIsMcpDirectoryWidgetWriteEmbed();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const documentBreadcrumbItems = breadcrumbItems.length
    ? breadcrumbItems
    : [{ id: documentId, title: documentTitle || "Untitled" }];
  const toolbarBreadcrumbItems = inWidget
    ? widgetBreadcrumbItems(documentBreadcrumbItems, documentId)
    : documentBreadcrumbItems;
  const reservedWidth =
    TOOLBAR_PADDING +
    (sidebarTrigger ? TOOLBAR_SIDEBAR_TRIGGER_WIDTH + TOOLBAR_GAP : 0) +
    (compact ? 0 : breadcrumbMinWidth(toolbarBreadcrumbItems) + TOOLBAR_GAP);
  const foldLevel = useElementWidthValue(
    toolbarRef,
    (width) => toolbarFoldLevel(width, reservedWidth, window.innerWidth),
    0,
    true,
    reservedWidth,
  );
  const previewControls = usePreviewControls();
  const floating = compact && !inWidget;
  const touch = floating && previewControls?.touch === true;
  const discussionInMenu =
    floating && previewControls?.discussionInMenu === true;
  // A widget has no page-actions menu to fold into: its session cannot run
  // what the menu holds, so Share and Open stay in the bar.
  const suggestingInMenu = !inWidget && (floating || foldLevel >= 2);
  const presenceHidden = inWidget || floating || foldLevel >= 3;
  const shareInMenu = !inWidget && !floating && foldLevel >= TOOLBAR_SHARE_FOLD;
  const phoneBar = !inWidget && !floating && foldLevel >= TOOLBAR_PHONE_FOLD;
  const panelTabs: DocumentPagePanelTab[] = inWidget
    ? []
    : [
        ...(showAgentTab ? (["agent"] as const) : []),
        ...(showCommentsControl ? (["comments"] as const) : []),
        "info",
      ];
  const barPanelTabs = floating
    ? panelTabs.filter((tab) => tab === "comments" && !discussionInMenu)
    : panelTabs;
  // A widget shares only through a write grant, and not a document its
  // viewer cannot edit; the app shares everything it does not hold read-only.
  const shareAvailable = canShare && (inWidget ? writeWidget : !readOnly);
  const formCanvas = useFormCanvas();
  const formPage = formCanvas?.mode === "edit" ? formCanvas.form : null;
  const shareFormTarget = useMemo(
    () =>
      formPage &&
      isCollectionFormPage(formPage) &&
      formPage.canEdit &&
      !inWidget &&
      !floating &&
      !readOnly
        ? { databaseId: formPage.databaseId, viewId: formPage.viewId }
        : null,
    [floating, formPage, inWidget, readOnly],
  );
  const [shareFormOpen, setShareFormOpen] = useState(false);
  const pageActionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const floatShareTriggerRef = useRef<HTMLButtonElement | null>(null);
  const shareClosedByTriggerRef = useRef(false);
  const pageActionsRef = useCallback(
    (node: HTMLButtonElement | null) => {
      pageActionsButtonRef.current = node;
      if (typeof utilityPanelFocusFallbackRef === "function") {
        utilityPanelFocusFallbackRef(node);
      } else if (utilityPanelFocusFallbackRef) {
        utilityPanelFocusFallbackRef.current = node;
      }
      if (suggesting && !suggestingInMenu) return;
      if (typeof editorEscapeTargetRef === "function") {
        editorEscapeTargetRef(node);
      } else if (editorEscapeTargetRef) {
        editorEscapeTargetRef.current = node;
      }
    },
    [
      editorEscapeTargetRef,
      suggesting,
      suggestingInMenu,
      utilityPanelFocusFallbackRef,
    ],
  );
  const navigate = useNavigate();
  const location = useLocation();
  const creativeContextEnabled = useCreativeContextLab();
  const queryClient = useQueryClient();
  const isLocalFileDocument = source?.mode === "local-files";
  const openShareOnLoad =
    !inWidget &&
    !readOnly &&
    !isLocalFileDocument &&
    new URLSearchParams(location.search).get("share") === "1";
  const [shareRequested, setShareRequested] = useState(false);
  const shareMounted = shareRequested || openShareOnLoad;
  const [chartScan, setChartScan] = useState<{
    content: string | undefined;
    charts: AnalyticsChartData[];
    unreadable: number;
  } | null>(null);
  // Read only while Share is open: the body is parsed to find the charts.
  useEffect(() => {
    if (!shareMounted) return;
    let cancelled = false;
    analyticsChartsInBody(documentContent).then(
      ({ charts, unreadable }) => {
        if (!cancelled) {
          setChartScan({ content: documentContent, charts, unreadable });
        }
      },
      () => {
        if (!cancelled) {
          setChartScan({ content: documentContent, charts: [], unreadable: 1 });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [documentContent, shareMounted]);
  const scanned =
    chartScan !== null && chartScan.content === documentContent
      ? chartScan
      : null;
  const analyticsCharts = scanned ? scanned.charts : NO_CHARTS;
  // Until the body has been read, or while a chart in it can't be, any
  // wider share asks first.
  const chartsUnread =
    Boolean(documentContent?.includes(`<${ANALYTICS_CHART_TAG}`)) &&
    (!scanned || scanned.unreadable > 0);
  // Making the page public carries its sub-pages that aren't public yet, so
  // their charts are read from the server too. A widget may call only the
  // share actions and can't carry sub-pages, so it doesn't read them.
  const subPageCharts = useActionQuery(
    "list-sub-page-analytics-charts",
    { documentId },
    {
      enabled: shareMounted && !inWidget && Boolean(documentId),
      retry: false,
      // Read when Share opens, when a page changes, and on the click that
      // makes the page public (below); not on a timer.
      refetchOnWindowFocus: false,
    },
  );
  const subPageRead = useMemo(
    () =>
      inWidget
        ? WIDGET_SUB_PAGES
        : subPageChartsRead({
            data: subPageCharts.data,
            isError: subPageCharts.isError,
            isFetching: subPageCharts.isFetching,
          }),
    [
      inWidget,
      subPageCharts.data,
      subPageCharts.isError,
      subPageCharts.isFetching,
    ],
  );
  // Sharing a page wider than a chart's dashboard asks first; a table that
  // would go wider is refused by the server when the change is saved, a
  // sub-page's as well as the page's. Narrowing who can open the page never
  // asks.
  const shareCheck = useCallback(
    (to: EmbedVisibility) =>
      analyticsShareCheck(
        to,
        { charts: analyticsCharts, unread: chartsUnread },
        subPageRead,
      ),
    [analyticsCharts, chartsUnread, subPageRead],
  );
  const { dataUpdatedAt: subPagesReadAt, refetch: readSubPagesAgain } =
    subPageCharts;
  const designScreenShare = useDesignScreenShareCheck({
    documentId,
    documentContent,
    shareMounted,
    inWidget,
  });
  const confirmChartAudience = useCallback(
    (from: EmbedVisibility, to: EmbedVisibility) => {
      if (!isWiderVisibility(to, from)) return false;
      // Going public on an older answer reads the sub-pages again and asks
      // while that read is out; the question's text follows the read. Tables
      // are refused when the change is saved, whatever this read says.
      const now = Date.now();
      const chartsStale = subPageChartsNeedReading(subPagesReadAt, now);
      const screensStale = subPageChartsNeedReading(
        designScreenShare.subPagesReadAt,
        now,
      );
      if (to === "public" && !inWidget && (chartsStale || screensStale)) {
        if (chartsStale) void readSubPagesAgain();
        if (screensStale) void designScreenShare.readSubPagesAgain();
        return true;
      }
      return (
        analyticsShareAsks(shareCheck(to)) ||
        designShareAsks(designScreenShare.check(to))
      );
    },
    [
      designScreenShare,
      inWidget,
      readSubPagesAgain,
      shareCheck,
      subPagesReadAt,
    ],
  );
  const chartShareDetail = useCallback(
    (to: EmbedVisibility) => {
      const check = shareCheck(to);
      const describe = (
        part: ChartsGoingWider,
        keys: { unread: string; one: string; many: string },
      ) => {
        if (part.unread) return t(keys.unread);
        const wider = [...part.warn, ...part.block];
        if (wider.length === 0) return null;
        const dashboards = [
          ...new Set(wider.map((chart) => chart.dashboard.title)),
        ].join(", ");
        return wider.length === 1
          ? t(keys.one, { dashboards })
          : t(keys.many, { count: wider.length, dashboards });
      };
      const parts = [
        describe(check.page, {
          unread: "analyticsChart.shareDetailUnread",
          one: "analyticsChart.shareDetailOne",
          many: "analyticsChart.shareDetail",
        }),
        check.subPages &&
          describe(check.subPages, {
            unread: "analyticsChart.shareDetailSubPagesUnread",
            one: "analyticsChart.shareDetailSubPagesOne",
            many: "analyticsChart.shareDetailSubPages",
          }),
      ].filter((part): part is string => Boolean(part));
      const blocked =
        check.page.block.length > 0 || (check.subPages?.block.length ?? 0) > 0;
      if (blocked) parts.push(t("analyticsChart.blockedTable"));
      const screens = designShareDetail(designScreenShare.check(to), t);
      if (screens) parts.push(screens);
      return parts.length > 0 ? parts.join(" ") : null;
    },
    [designScreenShare, shareCheck, t],
  );
  const [shareInitialTab, setShareInitialTab] = useState("share");
  const shareActionRef = useRef<ShareButtonActionHandle>(null);
  const agentLevel = useAgentLevel(documentId, savedAgentLevel);
  const setPageFullWidth = usePageFullWidth(documentId, fullWidth === true);
  const [autoSync, setAutoSync] = useLocalStorage(
    `notion-auto-sync:${documentId}`,
    false,
  );
  const {
    data: connection,
    status: connectionStatus,
    isError: connectionFailed,
    isFetching: connectionFetching,
    refetch: refetchConnection,
  } = useNotionConnection();
  // The sync status loads after the page settles, or as soon as the page
  // actions open, since the Notion item there depends on it.
  const [pageActionsOpened, setPageActionsOpened] = useState(false);
  const notionStatusApplies = !inWidget && canEdit && !isLocalFileDocument;
  const {
    data: syncStatus,
    isError: syncStatusFailed,
    isFetching: syncStatusFetching,
    isFetchedAfterMount: syncStatusReadSinceMount,
    status: syncStatusState,
    dataUpdatedAt: syncStatusAnsweredAt,
    refetch: refetchSyncStatus,
  } = useDocumentSyncStatus(notionStatusApplies ? documentId : null, {
    now: pageActionsOpened,
  });
  const linkDocument = useLinkDocumentToNotion(documentId);
  const unlinkDocument = useUnlinkDocumentFromNotion(documentId);
  const pullDocument = usePullDocumentFromNotion(documentId);
  const pushDocument = usePushDocumentToNotion(documentId);
  const resolveConflict = useResolveDocumentSyncConflict(documentId);
  const setDocumentDiscoverability = useContentActionMutation(
    "set-document-discoverability",
    { invalidates: SEARCH_QUERY_KEYS },
  );
  const exportDocument = useContentActionMutation("export-document", {
    invalidates: [],
  });
  const revealLocalSource = useContentActionMutation(
    "reveal-local-source-file",
    { invalidates: [] },
  );
  const shareLocalFile = useContentActionMutation("share-local-file-document", {
    invalidates: [
      contentNavigationBranchFilter({ parentIds: [null] }),
      ["action", "list-documents"],
      ["action", "get-content-database"],
    ],
  });

  const createAndLink = useCreateAndLinkNotionPage(documentId);

  const [open, setOpen] = useState(false);
  const [pendingHideFromSearch, setPendingHideFromSearch] = useState<
    boolean | null
  >(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [databaseExportOpen, setDatabaseExportOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const rulesLab = useLabState(CONTENT_RULES);
  const showRules =
    Boolean(databaseExportContext) && canEdit && !readOnly && rulesLab.enabled;
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [linkingPageId, setLinkingPageId] = useState<string | null>(null);
  const [creatingParentPageId, setCreatingParentPageId] = useState<
    string | null
  >(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const suggestFocusTimeoutRef = useRef<number | undefined>(undefined);
  const pageActionsPreservationFrameRef = useRef<number | null>(null);
  const pageActionsRestoreFrameRef = useRef<number | null>(null);
  const shareFocusFrameRef = useRef<number | null>(null);
  const pageActionsTriggerClosingRef = useRef(false);
  const pageActionsEscapedRef = useRef(false);
  const pageActionsOpenRef = useRef(false);
  const notionOpenedByKeyboardRef = useRef(false);

  useEffect(
    () => () => {
      if (suggestFocusTimeoutRef.current != null) {
        window.clearTimeout(suggestFocusTimeoutRef.current);
      }
      if (pageActionsPreservationFrameRef.current != null) {
        cancelAnimationFrame(pageActionsPreservationFrameRef.current);
      }
      if (pageActionsRestoreFrameRef.current != null) {
        cancelAnimationFrame(pageActionsRestoreFrameRef.current);
      }
      if (shareFocusFrameRef.current != null) {
        cancelAnimationFrame(shareFocusFrameRef.current);
      }
    },
    [],
  );

  const isConnected = connection?.connected ?? false;
  const isLinked = !!syncStatus?.pageId;
  // Until the connection and sync reads succeed the toolbar can't tell a
  // linked page from an unlinked one, so it waits instead of offering setup or a link. A
  // failed read counts as waiting too, even with an earlier answer cached:
  // linking a page that's already linked pulls Notion over local edits. So
  // does an old answer cached by an earlier visit (see
  // isDocumentSyncStatusCurrent).
  const notionStatusPending =
    notionStatusApplies &&
    (connectionStatus !== "success" ||
      typeof connection.connected !== "boolean" ||
      (isConnected &&
        !isDocumentSyncStatusCurrent({
          status: syncStatusState,
          isFetchedAfterMount: syncStatusReadSinceMount,
          dataUpdatedAt: syncStatusAnsweredAt,
        })));
  const notionStatusChecking =
    notionStatusPending && (connectionFetching || syncStatusFetching);
  // A read that fails while the Notion popover is open closes it, so its link
  // form can't act on the stale answer (and it doesn't reopen on a retry).
  useEffect(() => {
    if (notionStatusPending) setOpen(false);
  }, [notionStatusPending]);
  const hasConflict = syncStatus?.hasConflict ?? false;
  const isWorking =
    linkDocument.isPending ||
    unlinkDocument.isPending ||
    pullDocument.isPending ||
    pushDocument.isPending ||
    resolveConflict.isPending ||
    createAndLink.isPending;
  const encodedDocumentId = encodeURIComponent(documentId);
  const shareUrl =
    typeof window === "undefined"
      ? `/p/${encodedDocumentId}`
      : `${window.location.origin}${appPath(`/p/${encodedDocumentId}`)}`;
  const pageUrl =
    typeof window === "undefined"
      ? `/page/${encodedDocumentId}`
      : `${window.location.origin}${appPath(`/page/${encodedDocumentId}`)}`;
  const copyPageUrl = isLocalFileDocument ? pageUrl : shareUrl;
  const effectiveHideFromSearch = pendingHideFromSearch ?? hideFromSearch;
  const editedLabel = formatEditedLabel(documentUpdatedAt);
  // The history panel mounts beside Share.
  const historyAvailable = shareAvailable && !inWidget && !isLocalFileDocument;
  const openHistory = () => {
    trackEvent("document_history_opened", {
      app_name: "content",
      template_name: "content",
    });
    setHistoryOpen(true);
  };

  const { data: searchResults, isLoading: searchLoading } =
    useSearchNotionPages(debouncedQuery, open && isConnected && !isLinked);

  const handleHideFromSearchChange = useCallback(
    async (next: boolean) => {
      const previous = hideFromSearch;
      setPendingHideFromSearch(next);

      queryClient.setQueriesData(documentQueryFilter(documentId), (old: any) =>
        old && typeof old === "object" ? { ...old, hideFromSearch: next } : old,
      );
      queryClient.setQueryData(
        ["action", "list-documents", undefined],
        (old: any) => {
          const docs = old?.documents ?? (Array.isArray(old) ? old : null);
          if (!Array.isArray(docs)) return old;
          const nextDocs = docs.map((doc: any) =>
            doc.id === documentId ? { ...doc, hideFromSearch: next } : doc,
          );
          return Array.isArray(old)
            ? nextDocs
            : { ...old, documents: nextDocs };
        },
      );

      try {
        await setDocumentDiscoverability.mutateAsync({
          id: documentId,
          hideFromSearch: next,
          includeChildren: true,
        });
      } catch (err) {
        setPendingHideFromSearch(previous);
        void queryClient.invalidateQueries(documentQueryFilter(documentId));
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
        toast.error(t("editor.toolbar.failedToUpdateSharing"), {
          description:
            err instanceof Error ? err.message : t("empty.genericError"),
        });
        throw err;
      } finally {
        setPendingHideFromSearch(null);
        void queryClient.invalidateQueries(documentQueryFilter(documentId));
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
      }
    },
    [documentId, hideFromSearch, queryClient, setDocumentDiscoverability, t],
  );

  const handleCopyLocalRelativePath = useCallback(async () => {
    const filePath = source?.path;
    if (!filePath) return;
    if (!(await writeClipboardText(filePath))) {
      toast.error(t("empty.genericError"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
      return;
    }
    toast.success(t("editor.toolbar.copiedRelativePath"));
  }, [source?.path, t]);

  const handleCopyLocalAbsolutePath = useCallback(async () => {
    const filePath = await localSourceAbsolutePath(source);
    if (!filePath) {
      toast.error(t("editor.toolbar.absolutePathUnavailable"), {
        description: t("editor.toolbar.absolutePathUnavailableDescription"),
      });
      return;
    }
    if (!(await writeClipboardText(filePath))) {
      toast.error(t("empty.genericError"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
      return;
    }
    toast.success(t("editor.toolbar.copiedAbsolutePath"));
  }, [source, t]);

  const handleCopyPageLink = useCallback(async () => {
    if (!(await writeClipboardText(copyPageUrl))) {
      toast.error(t("editor.toolbar.couldNotCopyLink"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
      return false;
    }

    if (!isLocalFileDocument) {
      trackEvent("share_link_copied", {
        resource_type: "document",
        resource_id: documentId,
        link_type: "share",
      });
    }
    toast.success(t("editor.toolbar.copiedPageLink"));
    return true;
  }, [copyPageUrl, documentId, isLocalFileDocument, t]);

  // The host opens the link in the user's browser; without one, or when it
  // refuses, the anchor opens it as it would anywhere.
  const handleOpenInAgentNative = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      const handled = openMcpAppHostLink(pageUrl);
      if (handled === false) return;
      event.preventDefault();
      void handled.then((opened) => {
        if (!opened) window.open(pageUrl, "_blank", "noopener,noreferrer");
      });
    },
    [pageUrl],
  );

  const agentPrompt = useCallback(
    () =>
      t(
        "editor.toolbar.agentPrompt",
        contentAgentPromptValues({
          documentId,
          origin: window.location.origin,
          basePath: appPath("/"),
        }),
      ),
    [documentId, t],
  );

  const handleCopyAgentPrompt = useCallback(async () => {
    if (!(await writeClipboardText(agentPrompt()))) {
      toast.error(t("editor.toolbar.couldNotCopyAgentPrompt"), {
        description: t("editor.toolbar.clipboardAccessUnavailable"),
      });
      return false;
    }
    trackEvent("share_link_copied", {
      resource_type: "document",
      resource_id: documentId,
      link_type: "agent_prompt",
    });
    toast.success(t("editor.toolbar.copiedAgentPrompt"));
    return true;
  }, [agentPrompt, documentId, t]);

  const handleOpenAgentDestination = useCallback(
    (destination: AgentShareDestination) => {
      trackEvent("agent_share_opened", {
        resource_type: "document",
        resource_id: documentId,
        destination,
      });
      window.location.assign(
        buildAgentShareDeepLink(destination, agentPrompt()),
      );
    },
    [agentPrompt, documentId],
  );

  const mcpSettingsRoute = buildSettingsRoute("mcp");

  const handleOpenMcpSettings = useCallback(() => {
    void navigate(mcpSettingsRoute);
  }, [mcpSettingsRoute, navigate]);

  const handleRevealLocalPath = useCallback(async () => {
    try {
      const result = await revealLinkedLocalSourceFile(source);
      if (result.ok) {
        toast.success(t("editor.toolbar.revealedLocalFile"));
        return;
      }
      if (source?.absolutePath) {
        await revealLocalSource.mutateAsync({ id: documentId });
        toast.success(t("editor.toolbar.revealedLocalFile"));
        return;
      }
      toast.error(t("editor.toolbar.couldNotRevealLocalFile"), {
        description: result.error,
      });
    } catch (error) {
      toast.error(t("editor.toolbar.couldNotRevealLocalFile"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
    }
  }, [documentId, revealLocalSource, source, t]);

  const handleShareLocalFile = useCallback(async () => {
    try {
      const result = (await shareLocalFile.mutateAsync({
        id: documentId,
      })) as { id?: string; title?: string };
      if (!result?.id) {
        throw new Error(t("editor.toolbar.shareableCopyWasNotCreated"));
      }
      toast.success(t("editor.toolbar.shareableCopyReady"), {
        description: t("editor.toolbar.shareableCopyReadyDescription"),
      });
      void navigate(`/page/${result.id}?share=1`);
    } catch (error) {
      toast.error(t("editor.toolbar.couldNotCreateShareableCopy"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
    }
  }, [documentId, navigate, shareLocalFile, t]);

  const handleDbShareOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) return;
      setShareRequested(false);
      setShareInitialTab("share");
      if ((shareInMenu || floating) && shareRequested) {
        if (shareFocusFrameRef.current != null) {
          cancelAnimationFrame(shareFocusFrameRef.current);
        }
        shareFocusFrameRef.current = requestAnimationFrame(() => {
          shareFocusFrameRef.current = null;
          (floating
            ? floatShareTriggerRef
            : pageActionsButtonRef
          ).current?.focus();
        });
      }
      if (!openShareOnLoad) return;
      const params = new URLSearchParams(location.search);
      params.delete("share");
      const nextSearch = params.toString();
      void navigate(
        `${location.pathname}${nextSearch ? `?${nextSearch}` : ""}`,
        {
          replace: true,
        },
      );
    },
    [
      floating,
      location.pathname,
      location.search,
      navigate,
      openShareOnLoad,
      shareInMenu,
      shareRequested,
    ],
  );

  const handleOpenAgentsTab = useCallback(() => {
    if (shareActionRef.current) {
      shareActionRef.current.open("agents");
      return;
    }
    setShareInitialTab("agents");
    setShareRequested(true);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (open && !isLinked) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [open, isLinked]);

  const handleLink = useCallback(
    async (pageId: string) => {
      setLinkingPageId(pageId);
      try {
        await linkDocument.mutateAsync({ documentId, pageIdOrUrl: pageId });
        toast.success(t("editor.toolbar.linkedToNotionPage"));
        setSearchQuery("");
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("editor.toolbar.failedToLink"),
        );
      } finally {
        setLinkingPageId(null);
      }
    },
    [documentId, linkDocument, t],
  );

  const handlePull = useCallback(async () => {
    try {
      await pullDocument.mutateAsync({ documentId });
      toast.success(t("editor.toolbar.pulledFromNotion"));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("editor.toolbar.pullFailed"),
      );
    }
  }, [documentId, pullDocument, t]);

  const handlePush = useCallback(async () => {
    try {
      await pushDocument.mutateAsync({ documentId });
      toast.success(t("editor.toolbar.pushedToNotion"));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("editor.toolbar.pushFailed"),
      );
    }
  }, [documentId, pushDocument, t]);

  const handleUnlink = useCallback(async () => {
    try {
      await unlinkDocument.mutateAsync({ documentId });
      setAutoSync(false);
      toast.success(t("editor.toolbar.unlinkedFromNotion"));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("editor.toolbar.unlinkFailed"),
      );
    }
  }, [documentId, setAutoSync, unlinkDocument, t]);

  const handleCreateAndLink = useCallback(
    (parentPageIdOrUrl?: string) => {
      if (parentPageIdOrUrl) setCreatingParentPageId(parentPageIdOrUrl);
      createAndLink.mutate(
        { documentId, ...(parentPageIdOrUrl ? { parentPageIdOrUrl } : {}) },
        {
          onSuccess: () => {
            toast.success(t("editor.toolbar.createdAndLinkedToNotionPage"));
            setSearchQuery("");
          },
          onError: (error) => {
            toast.error(
              error instanceof Error
                ? error.message
                : t("editor.toolbar.failedToCreatePage"),
            );
          },
          onSettled: () => setCreatingParentPageId(null),
        },
      );
    },
    [createAndLink, documentId, t],
  );

  const handleSetup = async () => {
    setOpen(false);
    try {
      const target = await resolveNotionSetupTarget(
        connectionStatus === "success" ? connection : undefined,
      );
      if (target.kind === "unavailable") {
        toast.error(t("empty.genericError"));
        return;
      }
      if (target.kind === "oauth") {
        window.location.href = target.url;
        return;
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("editor.toolbar.setUpNotionFirst"),
      );
      return;
    }
    void navigate(`${buildSettingsRoute("integrations")}?q=Notion`);
  };

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      try {
        const result = (await exportDocument.mutateAsync({
          id: documentId,
          format,
          title: documentTitle,
          content: documentContent,
        })) as ExportDocumentResult;

        if (result.print) {
          printExportHtml(result);
          toast.success(t("editor.toolbar.printDialogOpened"), {
            description: t("editor.toolbar.printDialogOpenedDescription"),
          });
          return;
        }

        downloadExportFile(result);
        toast.success(
          t(
            format === "markdown"
              ? "editor.toolbar.exportedMarkdown"
              : "editor.toolbar.exportedHtml",
          ),
        );
      } catch (error) {
        toast.error(t("editor.toolbar.exportFailed"), {
          description:
            error instanceof Error ? error.message : t("empty.genericError"),
        });
      }
    },
    [documentContent, documentId, documentTitle, exportDocument, t],
  );

  const shareLabel = t("editor.toolbar.share");
  const floatShareClassName = cn(
    "rounded-[8px] px-2.5",
    touch ? "h-11" : "h-8",
  );
  const floatShareTrigger = (
    <span
      className="flex shrink-0"
      onPointerDownCapture={() => {
        shareClosedByTriggerRef.current = shareMounted;
      }}
    >
      <ShareTrigger
        ref={floatShareTriggerRef}
        className={floatShareClassName}
        emphasis="ghost"
        aria-expanded={shareMounted}
        aria-label={shareLabel}
        label={shareLabel}
        onPress={() => {
          if (shareClosedByTriggerRef.current) {
            shareClosedByTriggerRef.current = false;
            return;
          }
          setShareRequested(true);
        }}
      />
    </span>
  );
  const unopenedShareControl = (
    <JoinedShareControl
      appearance={inWidget ? "joined" : "plain"}
      trigger={
        <ShareTrigger
          aria-expanded={false}
          aria-label={t("editor.toolbar.share")}
          label={shareLabel}
          intent={inWidget ? "primary" : undefined}
          emphasis={inWidget ? "solid" : "ghost"}
          onPress={() => setShareRequested(true)}
        />
      }
      copyLabel={t("editor.toolbar.copyPageLink")}
      copiedLabel={t("editor.toolbar.copiedPageLink")}
      onCopy={handleCopyPageLink}
    />
  );
  const openInAgentNativeLabel = t("editor.toolbar.openInAgentNative");
  const flushPendingPageActionsRestore = () => {
    if (pageActionsRestoreFrameRef.current == null) return;
    cancelAnimationFrame(pageActionsRestoreFrameRef.current);
    pageActionsRestoreFrameRef.current = null;
    onRestoreEditorSelection?.();
  };

  return (
    <>
      {/* As the toolbar narrows, the Edited label goes first, then the Suggesting label, then controls fold by `toolbarFoldLevel`;
          the breadcrumb folds its ancestors before the page title drops below
          a readable width. */}
      <DocumentToolbarBar
        floating={floating}
        toolbarRef={toolbarRef}
        className={cn(
          "relative z-10 flex h-12 shrink-0 items-center bg-background @container/toolbar",
          shareInMenu ? "gap-1 px-2" : "gap-3 px-4",
        )}
      >
        {sidebarTrigger}
        {!compact ? (
          <ToolbarBreadcrumb
            items={toolbarBreadcrumbItems}
            currentDocumentId={documentId}
            ariaLabel={t("editor.toolbar.pageBreadcrumb")}
            untitledLabel={t("sidebar.untitled")}
            onOpen={(id, filesDatabaseId) => {
              if (onOpenBreadcrumbItem) {
                onOpenBreadcrumbItem(id, filesDatabaseId);
                return;
              }
              void navigate(`/page/${id}`, { flushSync: true });
            }}
          />
        ) : null}
        <DocumentToolbarControls
          floating={floating}
          slot={previewControls?.slot ?? null}
          inert={inert}
          owner={pageEditorOwner}
        >
          {editedLabel && !compact ? (
            historyAvailable ? (
              <button
                type="button"
                className="hidden h-8 shrink-0 items-center rounded-md px-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[1024px]:flex"
                onClick={openHistory}
              >
                {editedLabel}
              </button>
            ) : (
              <span className="hidden shrink-0 px-2 text-sm text-muted-foreground min-[1024px]:inline">
                {editedLabel}
              </span>
            )
          ) : null}

          {/* Presence — shared PresenceBar (agent + collaborator avatars) */}
          {presenceHidden ? null : (
            <PresenceBar
              activeUsers={activeUsers ?? []}
              agentPresent={agentPresent}
              agentActive={agentActive}
              currentUserEmail={currentUserEmail}
              maxVisible={foldLevel === 0 ? TOOLBAR_PRESENCE_AVATARS : 2}
              className="mr-1"
            />
          )}
          {!inWidget && !readOnly && suggesting && !suggestingInMenu ? (
            <div className="flex h-8 items-center gap-1 rounded-md bg-primary/10 ps-2 text-sm text-primary">
              <IconPencil aria-hidden="true" className="size-3.5" />
              <span className="sr-only @min-[40rem]/toolbar:not-sr-only">
                {t("editor.toolbar.suggesting")}
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    ref={editorEscapeTargetRef}
                    className="ms-0.5 flex size-7 items-center justify-center rounded-sm text-primary/70 hover:bg-primary/15 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={t("editor.toolbar.stopSuggesting")}
                    onClick={() => onSuggestingChange?.(false)}
                  >
                    <IconX aria-hidden="true" className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("editor.toolbar.stopSuggesting")}
                </TooltipContent>
              </Tooltip>
            </div>
          ) : null}

          {phoneBar || floating ? null : pageChecksCount}
          {barPanelTabs.length ? (
            <>
              <DocumentPanelTabs
                tabs={barPanelTabs}
                activeTab={utilityPanel}
                openCommentCount={openCommentCount}
                checksToLookAt={phoneBar ? checksToLookAt : 0}
                plain={phoneBar || floating}
                compact={floating && !touch}
                panelId={panelId}
                commentsTriggerRef={commentsTriggerRef}
                onTabChange={onUtilityPanelChange}
              />
              {floating ? null : (
                <div
                  aria-hidden="true"
                  className="mx-1.5 h-4 w-px shrink-0 bg-border"
                  data-document-toolbar-divider
                />
              )}
            </>
          ) : null}

          {shareAvailable &&
          !isLocalFileDocument &&
          !shareInMenu &&
          !floating &&
          !inWidget ? (
            <AgentLevelNote
              level={agentLevel.level}
              onOpen={handleOpenAgentsTab}
            />
          ) : null}
          {shareFormTarget ? (
            <ShareFormButton
              form={shareFormTarget}
              formName={
                formPage && isCollectionFormPage(formPage)
                  ? formPage.viewName
                  : undefined
              }
              open={shareFormOpen}
              onOpenChange={setShareFormOpen}
              hideTrigger={shareInMenu}
            />
          ) : null}
          {shareAvailable ? (
            isLocalFileDocument ? (
              shareInMenu ? null : (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <ShareTrigger
                      className={
                        floating ? floatShareClassName : "h-8 rounded-md px-3"
                      }
                      emphasis="ghost"
                      pending={shareLocalFile.isPending}
                      disabled={shareLocalFile.isPending}
                      aria-label={t("editor.toolbar.share")}
                      label={shareLabel}
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    data-database-preview-portal={compact ? "" : undefined}
                  >
                    <DropdownMenuItem
                      onSelect={() => void handleCopyPageLink()}
                    >
                      {t("editor.toolbar.copyPageLink")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => void handleShareLocalFile()}
                    >
                      {t("editor.toolbar.createShareableCopy")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )
            ) : (
              <Suspense
                fallback={
                  floating
                    ? floatShareTrigger
                    : shareInMenu
                      ? null
                      : unopenedShareControl
                }
              >
                {floating ? floatShareTrigger : null}
                {shareRequested || openShareOnLoad ? (
                  <ShareButton
                    resourceType="document"
                    resourceId={documentId}
                    resourceTitle={documentTitle}
                    actionRef={shareActionRef}
                    hideTrigger={shareInMenu || floating}
                    {...(floating
                      ? {
                          anchor: (
                            <span
                              aria-hidden="true"
                              className="-ms-0.5 w-0 shrink-0 self-stretch"
                            />
                          ),
                        }
                      : {})}
                    shareUrl={shareUrl}
                    mobileSheet
                    triggerContent={shareLabel}
                    showShareLinks={false}
                    quickCopy={{
                      label: t("editor.toolbar.copyPageLink"),
                      copiedLabel: t("editor.toolbar.copiedPageLink"),
                      onCopy: handleCopyPageLink,
                      appearance: inWidget ? "joined" : "plain",
                    }}
                    basicSharingOnly={inWidget}
                    peopleAccessLabel={t("editor.toolbar.whoHasAccess")}
                    hideSendTo
                    defaultOpen={shareRequested || openShareOnLoad}
                    onOpenChange={handleDbShareOpenChange}
                    confirmVisibility={confirmChartAudience}
                    visibilityConfirmDetail={chartShareDetail}
                    visibilityCopy={{
                      private: {
                        description: t("editor.toolbar.privateLinkCanView"),
                      },
                      org: {
                        description: effectiveHideFromSearch
                          ? t("editor.toolbar.orgLinkCanView")
                          : t("editor.toolbar.orgCanFindAndView"),
                      },
                      public: {
                        description: t("editor.toolbar.publicLinkCanView"),
                      },
                    }}
                    publicFollowersLabel={(count, more) =>
                      more
                        ? t("editor.toolbar.publicSubPagesMore", { count })
                        : count === 1
                          ? t("editor.toolbar.publicSubPagesOne")
                          : t("editor.toolbar.publicSubPages", { count })
                    }
                    hideInSearchControl={
                      inWidget
                        ? undefined
                        : {
                            checked: effectiveHideFromSearch,
                            pending: setDocumentDiscoverability.isPending,
                            label: t("editor.toolbar.hideInSearch"),
                            description: t(
                              "editor.toolbar.hideInSearchDescription",
                            ),
                            onCheckedChange: handleHideFromSearchChange,
                          }
                    }
                    variant="compact"
                    shareTabs={
                      inWidget
                        ? undefined
                        : {
                            shareLabel: t("editor.toolbar.sharePeopleTab"),
                            defaultValue: shareInitialTab,
                            tabs: [
                              {
                                value: "agents",
                                label: t("editor.toolbar.shareAgentsTab"),
                                content: (
                                  <Suspense fallback={null}>
                                    <AgentsShareTab
                                      documentId={documentId}
                                      level={agentLevel.level}
                                      onLevelChange={agentLevel.setLevel}
                                      pending={agentLevel.pending}
                                      canManage={canManageAgentTextLock}
                                      onCopyPrompt={handleCopyAgentPrompt}
                                      onOpenAgent={handleOpenAgentDestination}
                                      onOpenMcpSettings={handleOpenMcpSettings}
                                    />
                                  </Suspense>
                                ),
                              },
                              ...(creativeContextEnabled
                                ? [
                                    {
                                      value: "context",
                                      label: t(
                                        "creativeContext.share.tabLabel",
                                      ),
                                      content: (
                                        <CreativeContextShareTab
                                          resource={{
                                            appId: "content",
                                            resourceType: "document",
                                            resourceId: documentId,
                                            title: documentTitle || "Untitled",
                                            ...(documentUpdatedAt
                                              ? { updatedAt: documentUpdatedAt }
                                              : {}),
                                            preview: {
                                              kind: "document",
                                              label: t(
                                                "root.commandDocumentsHeading",
                                              ),
                                            },
                                          }}
                                        />
                                      ),
                                    },
                                  ]
                                : []),
                            ],
                          }
                    }
                  />
                ) : shareInMenu || floating ? null : (
                  unopenedShareControl
                )}

                {inWidget ? null : (
                  <VersionHistoryPanel
                    documentId={documentId}
                    open={historyOpen}
                    onOpenChange={setHistoryOpen}
                    canRestore={canEdit}
                    restoreReady={historyRestoreReady}
                    activeUsers={activeUsers}
                    prepareRestore={prepareHistoryRestore}
                    onRestored={onHistoryRestored}
                    restoreUnavailableReason={restoreUnavailableReason}
                  />
                )}
              </Suspense>
            )
          ) : null}

          {inWidget ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={openInAgentNativeLabel}
                  onClick={handleOpenInAgentNative}
                >
                  <IconExternalLink size={16} />
                </a>
              </TooltipTrigger>
              <TooltipContent>{openInAgentNativeLabel}</TooltipContent>
            </Tooltip>
          ) : null}

          <DropdownMenu
            modal={false}
            onOpenChange={(nextOpen) => {
              pageActionsOpenRef.current = nextOpen;
              if (nextOpen) {
                setPageActionsOpened(true);
                // Reopening the menu retries a status read that failed.
                if (connectionFailed) void refetchConnection();
                if (syncStatusFailed) void refetchSyncStatus();
                flushPendingPageActionsRestore();
                pageActionsPreservationFrameRef.current = requestAnimationFrame(
                  () => {
                    pageActionsPreservationFrameRef.current = null;
                    onPreserveEditorSelection?.();
                  },
                );
                return;
              }
              if (pageActionsPreservationFrameRef.current != null) {
                cancelAnimationFrame(pageActionsPreservationFrameRef.current);
                pageActionsPreservationFrameRef.current = null;
              }
              if (pageActionsTriggerClosingRef.current) {
                pageActionsTriggerClosingRef.current = false;
                pageActionsRestoreFrameRef.current = requestAnimationFrame(
                  () => {
                    pageActionsRestoreFrameRef.current = null;
                    onRestoreEditorSelection?.();
                  },
                );
                return;
              }
              onRestoreEditorSelection?.();
            }}
          >
            {/* The page actions need the app's own session, which a widget
                does not have, so a widget draws no trigger. */}
            {inWidget ? null : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      ref={pageActionsRef}
                      className={cn(
                        "flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground",
                        floating
                          ? cn("rounded-[8px]", touch ? "size-11" : "size-8")
                          : phoneBar
                            ? "size-11 rounded-lg"
                            : "size-8 rounded-md",
                        // Folded, the menu holds Stop suggesting, so it shows
                        // its state.
                        suggestingInMenu &&
                          suggesting &&
                          "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
                      )}
                      aria-label={t("editor.toolbar.morePageActions")}
                      onPointerDownCapture={() => {
                        if (pageActionsOpenRef.current) {
                          pageActionsTriggerClosingRef.current = true;
                          return;
                        }
                        flushPendingPageActionsRestore();
                        onCaptureEditorSelection?.(false);
                      }}
                      onKeyDownCapture={(event) => {
                        if (pageActionsOpenRef.current) return;
                        if (
                          event.key === "Enter" ||
                          event.key === " " ||
                          event.key === "ArrowDown"
                        ) {
                          flushPendingPageActionsRestore();
                          onCaptureEditorSelection?.(true);
                        }
                      }}
                    >
                      <IconDotsVertical size={16} />
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent onEscapeKeyDown={leaveEscapeToPagePanel}>
                  {t("editor.toolbar.morePageActions")}
                </TooltipContent>
              </Tooltip>
            )}
            <DropdownMenuContent
              align="end"
              className="w-60"
              data-database-preview-portal={compact ? "" : undefined}
              onEscapeKeyDown={() => {
                pageActionsEscapedRef.current = true;
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                // Escape goes back to ⋮ unless a text selection took focus back.
                if (
                  (pageActionsEscapedRef.current || floating) &&
                  globalThis.document.activeElement === globalThis.document.body
                ) {
                  pageActionsButtonRef.current?.focus();
                }
                pageActionsEscapedRef.current = false;
              }}
            >
              {floating && previewControls?.rowMenu ? (
                <>
                  <DropdownMenuGroup>
                    {previewControls.rowMenu}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                </>
              ) : null}
              <DropdownMenuGroup>
                {floating ? (
                  <>
                    {panelTabs
                      .filter(
                        (tab) =>
                          tab === "info" ||
                          (tab === "comments" && discussionInMenu),
                      )
                      .map((tab) => (
                        <DropdownMenuItem
                          key={tab}
                          onSelect={() =>
                            onUtilityPanelChange(
                              utilityPanel === tab ? null : tab,
                              true,
                            )
                          }
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {tab === "info"
                              ? t("editor.toolbar.info")
                              : t("comments.discussion")}
                          </span>
                          {tab === "comments" && openCommentCount > 0 ? (
                            <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                              {openCommentCount > 99 ? "99+" : openCommentCount}
                            </span>
                          ) : null}
                          {utilityPanel === tab ? (
                            <IconCheck
                              aria-hidden="true"
                              className="text-muted-foreground"
                            />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    {shareAvailable ? (
                      <DropdownMenuItem
                        onSelect={() => void handleCopyPageLink()}
                      >
                        {t("editor.toolbar.copyPageLink")}
                      </DropdownMenuItem>
                    ) : null}
                  </>
                ) : shareInMenu ? (
                  <>
                    {shareFormTarget ? (
                      <DropdownMenuItem onSelect={() => setShareFormOpen(true)}>
                        {t("formShare.shareForm")}
                      </DropdownMenuItem>
                    ) : null}
                    {!isLocalFileDocument ? (
                      <DropdownMenuItem
                        onSelect={() => setShareRequested(true)}
                      >
                        {t("editor.toolbar.share")}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      onSelect={() => void handleCopyPageLink()}
                    >
                      {t("editor.toolbar.copyPageLink")}
                    </DropdownMenuItem>
                    {isLocalFileDocument ? (
                      <DropdownMenuItem
                        disabled={shareLocalFile.isPending}
                        onSelect={() => void handleShareLocalFile()}
                      >
                        {t("editor.toolbar.createShareableCopy")}
                      </DropdownMenuItem>
                    ) : null}
                  </>
                ) : null}
                {!readOnly && (canSuggest || suggesting) ? (
                  <DropdownMenuItem
                    onSelect={() => {
                      onSuggestingChange?.(!suggesting);
                      if (suggestFocusTimeoutRef.current != null) {
                        window.clearTimeout(suggestFocusTimeoutRef.current);
                      }
                      suggestFocusTimeoutRef.current = window.setTimeout(() => {
                        suggestFocusTimeoutRef.current = undefined;
                        document
                          .querySelector<HTMLElement>(
                            ".content-editor[contenteditable='true'], .content-editor [contenteditable='true']",
                          )
                          ?.focus({ preventScroll: true });
                      }, 50);
                    }}
                  >
                    {t(
                      suggesting
                        ? "editor.toolbar.stopSuggesting"
                        : "editor.toolbar.suggestEdits",
                    )}
                  </DropdownMenuItem>
                ) : null}
                {fullWidth !== undefined ? (
                  <MenuSwitchItem
                    checked={fullWidth}
                    onToggle={() => void setPageFullWidth(!fullWidth)}
                  >
                    {t("editor.toolbar.fullWidth")}
                  </MenuSwitchItem>
                ) : null}
                {!readOnly && onToggleFavorite ? (
                  <DropdownMenuItem
                    onSelect={() => onToggleFavorite(!isFavorite)}
                  >
                    {isFavorite
                      ? t("editor.toolbar.unpin")
                      : t("editor.toolbar.pin")}
                  </DropdownMenuItem>
                ) : null}
                {!isLocalFileDocument ? (
                  <DropdownMenuItem onSelect={openHistory}>
                    {t("editor.toolbar.versionHistory")}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
              {canEdit || isLocalFileDocument ? (
                <DropdownMenuSeparator />
              ) : null}
              <DropdownMenuGroup>
                {isLocalFileDocument ? (
                  <>
                    <DropdownMenuLabel className="text-muted-foreground">
                      {t("editor.toolbar.localFile")}
                    </DropdownMenuLabel>
                    <DropdownMenuItem disabled className="min-w-0">
                      <span className="truncate">{source.path}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!canEdit || revealLocalSource.isPending}
                      onSelect={() => void handleRevealLocalPath()}
                    >
                      {t("editor.toolbar.revealInFinder")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => void handleCopyLocalRelativePath()}
                    >
                      {t("editor.toolbar.copyRelativePath")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!canEdit}
                      onSelect={() => void handleCopyLocalAbsolutePath()}
                    >
                      {t("editor.toolbar.copyAbsolutePath")}
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    {showRules ? (
                      <DropdownMenuItem onSelect={() => setRulesOpen(true)}>
                        {t("contentRules.menuItem")}
                      </DropdownMenuItem>
                    ) : null}
                    {databaseExportContext ? (
                      <DropdownMenuItem
                        onSelect={() => setDatabaseExportOpen(true)}
                      >
                        {t("editor.toolbar.export")}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger
                          disabled={exportDocument.isPending}
                        >
                          {exportDocument.isPending ? (
                            <IconLoader2 className="me-2 h-4 w-4 animate-spin" />
                          ) : null}
                          {t("editor.toolbar.export")}
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="w-44">
                          <DropdownMenuItem
                            disabled={exportDocument.isPending}
                            onSelect={() => void handleExport("pdf")}
                          >
                            PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={exportDocument.isPending}
                            onSelect={() => void handleExport("markdown")}
                          >
                            Markdown
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={exportDocument.isPending}
                            onSelect={() => void handleExport("html")}
                          >
                            HTML
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    )}
                    {onImport ? (
                      <DropdownMenuItem onSelect={onImport}>
                        {t("contentImport.menuItem")}
                      </DropdownMenuItem>
                    ) : null}
                  </>
                )}
                {canEdit && !isLocalFileDocument ? (
                  <Popover
                    open={open && !notionStatusPending}
                    onOpenChange={setOpen}
                  >
                    <PopoverTrigger asChild>
                      <DropdownMenuItem
                        disabled={notionStatusPending}
                        aria-busy={notionStatusChecking || undefined}
                        onKeyDown={(event) => {
                          notionOpenedByKeyboardRef.current =
                            !open &&
                            (event.key === "Enter" || event.key === " ");
                        }}
                        onSelect={(event) => event.preventDefault()}
                        onPointerMove={(event) => {
                          if (open) event.preventDefault();
                        }}
                        onPointerLeave={(event) => {
                          if (open) event.preventDefault();
                        }}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {isLinked || notionStatusPending
                            ? t("editor.toolbar.notionSync")
                            : isConnected
                              ? t("editor.toolbar.linkToNotion")
                              : t("editor.toolbar.connectNotion")}
                        </span>
                        {notionStatusChecking ? (
                          <IconLoader2 className="size-3.5 animate-spin text-muted-foreground" />
                        ) : hasConflict ? (
                          <IconAlertTriangle className="size-4 text-destructive" />
                        ) : isLinked && autoSync ? (
                          <span className="size-2 shrink-0 rounded-full bg-primary" />
                        ) : null}
                      </DropdownMenuItem>
                    </PopoverTrigger>

                    <PopoverContent
                      side="left"
                      align="start"
                      sideOffset={8}
                      className="w-80 p-0"
                      onOpenAutoFocus={(event) => {
                        if (!notionOpenedByKeyboardRef.current) {
                          event.preventDefault();
                        }
                        notionOpenedByKeyboardRef.current = false;
                      }}
                    >
                      {!isConnected ? (
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <NotionIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <p className="text-sm font-medium">
                              {t("editor.toolbar.connectNotion")}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground mb-3">
                            {t("editor.toolbar.setUpNotionToSync")}
                          </p>
                          <Button
                            size="sm"
                            className="w-full"
                            onClick={handleSetup}
                          >
                            {t("editor.toolbar.setUpNotion")}
                          </Button>
                        </div>
                      ) : isLinked ? (
                        <div>
                          <div className="px-4 py-3 border-b border-border">
                            <div className="flex items-center gap-2">
                              <NotionIcon className="h-3.5 w-3.5 shrink-0" />
                              <span className="text-xs font-medium truncate">
                                {t("editor.toolbar.linkedToNotion")}
                              </span>
                              {autoSync && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                                  <IconRefresh size={9} />
                                  {t("editor.toolbar.auto")}
                                </span>
                              )}
                            </div>
                            {syncStatus?.lastSyncedAt && (
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                {t("editor.toolbar.lastSynced")}{" "}
                                {new Date(
                                  syncStatus.lastSyncedAt,
                                ).toLocaleString()}
                              </p>
                            )}
                            {syncStatus?.lastError && (
                              <p className="mt-1 text-[10px] text-destructive">
                                {syncStatus.lastError}
                              </p>
                            )}
                            {syncStatus?.warnings?.length ? (
                              <div className="mt-1.5 space-y-1">
                                {syncStatus.warnings
                                  .slice(0, 3)
                                  .map((warning, index) => (
                                    <p
                                      key={`${warning}-${index}`}
                                      className="text-[10px] text-muted-foreground"
                                    >
                                      {warning}
                                    </p>
                                  ))}
                              </div>
                            ) : null}
                          </div>

                          {/* Conflict is shown via NotionConflictBanner above the title */}

                          <div className="p-1.5">
                            <AutoSyncToggle
                              label={t("editor.toolbar.autoSync")}
                              checked={autoSync}
                              onCheckedChange={setAutoSync}
                            />
                            <button
                              onClick={handlePull}
                              disabled={isWorking}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md disabled:opacity-40"
                            >
                              {pullDocument.isPending ? (
                                <IconLoader2
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : (
                                <IconArrowBarDown size={12} />
                              )}
                              {t("editor.toolbar.pullFromNotion")}
                            </button>
                            <button
                              onClick={handlePush}
                              disabled={isWorking}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md disabled:opacity-40"
                            >
                              {pushDocument.isPending ? (
                                <IconLoader2
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : (
                                <IconArrowBarUp size={12} />
                              )}
                              {t("editor.toolbar.pushToNotion")}
                            </button>
                            {syncStatus?.pageUrl && (
                              <a
                                href={syncStatus.pageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded-md"
                              >
                                <IconExternalLink size={12} />
                                {t("editor.toolbar.openInNotion")}
                              </a>
                            )}
                            <button
                              onClick={handleUnlink}
                              disabled={isWorking}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 rounded-md disabled:opacity-40"
                            >
                              <IconLinkOff size={12} />
                              {t("editor.toolbar.unlink")}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="p-3 pb-2">
                            <div className="flex items-center gap-2 mb-2">
                              <NotionIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              <span className="text-xs font-medium">
                                {t("editor.toolbar.linkToNotionPage")}
                              </span>
                            </div>
                            <div className="relative">
                              <IconSearch
                                size={13}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                              />
                              <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={t(
                                  "editor.toolbar.searchNotionPages",
                                )}
                                className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground"
                              />
                            </div>
                          </div>

                          <div className="max-h-64 overflow-y-auto border-t border-border">
                            {/* Create new page option */}
                            <div className="p-1.5 border-b border-border">
                              <button
                                onClick={() => handleCreateAndLink()}
                                disabled={isWorking}
                                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-md hover:bg-accent disabled:opacity-40"
                              >
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                                  {createAndLink.isPending ? (
                                    <IconLoader2
                                      size={14}
                                      className="animate-spin text-muted-foreground"
                                    />
                                  ) : (
                                    <IconPlus
                                      size={14}
                                      className="text-muted-foreground"
                                    />
                                  )}
                                </span>
                                <span className="text-xs font-medium">
                                  {t("editor.toolbar.createNewPageInNotion")}
                                </span>
                              </button>
                            </div>

                            {searchLoading ? (
                              <div className="flex items-center justify-center py-6">
                                <IconLoader2
                                  size={16}
                                  className="animate-spin text-muted-foreground"
                                />
                              </div>
                            ) : searchResults?.results.length ? (
                              <div className="p-1.5">
                                {searchResults.results.map((page) => (
                                  <div
                                    key={page.id}
                                    className="flex items-center gap-1 rounded-md hover:bg-accent"
                                  >
                                    <button
                                      onClick={() => handleLink(page.id)}
                                      disabled={isWorking}
                                      className="min-w-0 flex-1 flex items-center gap-2.5 px-2.5 py-2 text-left rounded-md disabled:opacity-40"
                                    >
                                      <span className="flex h-5 w-5 shrink-0 items-center justify-center text-sm">
                                        {linkingPageId === page.id ? (
                                          <IconLoader2
                                            size={14}
                                            className="animate-spin text-muted-foreground"
                                          />
                                        ) : (
                                          <ContentIcon
                                            value={page.icon}
                                            size={14}
                                            fallback={
                                              <IconFileText
                                                size={14}
                                                className="text-muted-foreground"
                                              />
                                            }
                                          />
                                        )}
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-medium truncate">
                                          {page.title}
                                        </p>
                                        {linkingPageId === page.id ? (
                                          <p className="text-[10px] text-muted-foreground">
                                            {t(
                                              "editor.toolbar.importingFromNotion",
                                            )}
                                          </p>
                                        ) : page.lastEditedTime ? (
                                          <p className="text-[10px] text-muted-foreground">
                                            {t("editor.toolbar.edited")}{" "}
                                            {new Date(
                                              page.lastEditedTime,
                                            ).toLocaleDateString()}
                                          </p>
                                        ) : null}
                                      </div>
                                    </button>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button
                                          onClick={() =>
                                            handleCreateAndLink(page.id)
                                          }
                                          disabled={isWorking}
                                          className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-40"
                                          aria-label={t(
                                            "editor.toolbar.createNewPageInside",
                                            { title: page.title },
                                          )}
                                        >
                                          {creatingParentPageId === page.id ? (
                                            <IconLoader2
                                              size={13}
                                              className="animate-spin"
                                            />
                                          ) : (
                                            <IconPlus size={13} />
                                          )}
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        {t(
                                          "editor.toolbar.createNewPageInsideThisPage",
                                        )}
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                ))}
                              </div>
                            ) : debouncedQuery || searchResults ? (
                              <div className="py-6 text-center text-xs text-muted-foreground">
                                {t("editor.toolbar.noPagesFound")}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </PopoverContent>
                  </Popover>
                ) : null}
                {notionStatusApplies && connectionFailed ? (
                  <DropdownMenuItem
                    onSelect={(event) => {
                      event.preventDefault();
                      void refetchConnection();
                    }}
                  >
                    {t("database.retry")}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem
                  disabled={!canUndo}
                  onSelect={() => onUndo?.()}
                >
                  {t("editor.toolbar.undo")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!canRedo}
                  onSelect={() => onRedo?.()}
                >
                  {t("editor.toolbar.redo")}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              {canDelete && onDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDeleteDialogOpen(true)}
                  >
                    <IconTrash aria-hidden="true" className="me-2 size-4" />
                    {t("sidebar.moveToTrash")}
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </DocumentToolbarControls>
      </DocumentToolbarBar>
      {inWidget ? null : (
        <>
          <AlertDialog
            open={deleteDialogOpen}
            onOpenChange={setDeleteDialogOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("sidebar.deletePageQuestion")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("sidebar.deletePageDescription", {
                    title: documentTitle || t("sidebar.untitled"),
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("comments.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={deletePending}
                  onClick={() => void onDelete?.()}
                >
                  {t("database.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <DatabaseExportDialog
            documentId={documentId}
            context={databaseExportContext ?? null}
            open={databaseExportOpen}
            onOpenChange={setDatabaseExportOpen}
          />
          {showRules ? (
            <ContentRulesDialog
              documentId={documentId}
              open={rulesOpen}
              onOpenChange={setRulesOpen}
            />
          ) : null}
        </>
      )}
    </>
  );
}
