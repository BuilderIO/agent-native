import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { parseIconValue, serializeIconValue } from "@agent-native/core/icons";
import type { IconValue } from "@agent-native/core/icons";
import type {
  ContentDatabaseItem,
  ContentDatabaseNavigationGroup,
  ContentDatabaseNavigationItem,
  ContentDatabaseNavigationPageResponse,
  ContentDatabaseOpenPagesIn,
  ContentDatabasePersonalViewOverrides,
  ContentDatabaseResponse,
  ContentDatabaseViewConfig,
  ContentSidebarViewOrder,
  Document,
} from "@shared/api";
import { isLocalSourceDirectoryId } from "@shared/local-source-directory";
import {
  IconChevronDown,
  IconChevronRight,
  IconFileText,
  IconFolder,
  IconFolderOpen,
  IconPlus,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

import { ContentIcon } from "@/components/icons/ContentIcon";
import { documentSidebarActionAvailability } from "@/components/sidebar/document-sidebar-actions";
import { useSidebarDrawer } from "@/components/sidebar/sidebar-drawer";
import {
  SidebarNavigationRow,
  SidebarRowIcon,
  SidebarRowsSkeleton,
  revealActiveSidebarRow,
  sidebarDrawerRowTitleClassName,
  sidebarDrawerShowMoreClassName,
  sidebarRowClassName,
  sidebarShowMoreClassName,
} from "@/components/sidebar/SidebarNavigationRow";
import {
  SidebarPageMenu,
  SidebarRowActions,
  sidebarDrawerRowActionButtonClassName,
  sidebarDrawerRowEndPaddingClassName,
  sidebarPageLinks,
  sidebarRowActionButtonClassName,
  sidebarRowTitleFadeClassName,
  useSidebarPageActions,
} from "@/components/sidebar/SidebarRowActions";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cachedPathParentId } from "@/hooks/use-documents";
import { usePendingMoves } from "@/hooks/use-pending-moves";
import { usePendingTrash } from "@/hooks/use-pending-trash";
import {
  filesNavigationPageParams,
  filesRowDocument,
  keptFilesRows,
  useFilesNavigationPage,
  type FilesRowMove,
} from "@/lib/files-navigation";
import type { SidebarRowsHint } from "@/lib/sidebar-layout-hint";
import {
  SIDEBAR_FILES_ROW_ELEMENT_TIMING,
  SIDEBAR_FILES_ROWS_DOM_MARK,
  markStartupMilestone,
  startupAnchor,
} from "@/lib/startup-timing";
import { cn } from "@/lib/utils";

import {
  SidebarDropIndicator,
  SidebarReorderProvider,
  useSidebarReorderItem,
  type SidebarReorderLabels,
} from "../../sidebar/sidebar-reorder";
import { applyDatabaseView } from "./filter-sort";
import {
  databaseViewGroupingProperty,
  databaseViewItemGroups,
  databaseVisibleGroups,
} from "./grouping";
import type { DatabaseBoardGroup } from "./types";
import {
  activeDatabaseView,
  defaultDatabaseViewConfig,
  normalizeClientDatabaseViewConfig,
} from "./view-config";

export interface ContentFilesSidebarManualReorder {
  onReorder: (
    itemIds: string[],
    moved: { itemId: string; position: number },
  ) => void;
  labels: SidebarReorderLabels;
}

export interface ContentFilesSidebarRenderReorder {
  controls: ReturnType<typeof useSidebarReorderItem>;
  labels: SidebarReorderLabels;
}

/**
 * A page on the open page's path. The Files tree draws it before its own
 * page of rows loads, so it carries whether it has children.
 */
export type ActivePathDocument = Document & {
  hasChildren?: boolean;
  canMove?: boolean;
};

function activePathItem(
  document: ActivePathDocument,
  activePathDocuments: readonly ActivePathDocument[],
): ContentDatabaseNavigationItem {
  return {
    membershipId: `active-path-${document.id}`,
    membershipPosition: document.position,
    documentId: document.id,
    parentId: document.parentId,
    title: document.title,
    icon: serializeIconValue(parseIconValue(document.icon)),
    type:
      document.source?.kind === "folder"
        ? "folder"
        : document.database
          ? "database"
          : "page",
    hasChildren:
      document.hasChildren === true ||
      activePathDocuments.some(
        (candidate) => candidate.parentId === document.id,
      ),
    spaceId: null,
    sourceKind: document.source?.kind ?? null,
    isFavorite: document.isFavorite,
    ...(document.canMove === false ? { canMove: false } : {}),
    canEdit: document.canEdit !== false,
    canManage: document.canManage === true,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

export function navigationItemAsDatabaseItem(
  item: ContentDatabaseNavigationItem,
  document: Document | undefined,
): ContentDatabaseItem {
  return {
    id: item.membershipId,
    databaseId: "",
    position: item.membershipPosition,
    properties: [],
    document: document ?? filesRowDocument(item),
  };
}

export function PagedContentFilesSidebarView({
  databaseId,
  activeDocumentId,
  expandedDocumentIds,
  onDocumentExpandedChange,
  documentMetadata,
  activePathDocuments = [],
  onOpenItem,
  onCreateChildPage,
  onCreateChildDatabase,
  onDeleteItem,
  onToggleFavorite,
  navigationLabel,
  untitledLabel,
  rootPlaceholder,
  onRootPageShown,
  branchPlaceholders,
  onBranchShown,
}: {
  databaseId: string;
  activeDocumentId?: string | null;
  expandedDocumentIds: ReadonlySet<string>;
  onDocumentExpandedChange: (documentId: string, expanded: boolean) => void;
  documentMetadata: ReadonlyMap<string, Document>;
  activePathDocuments?: readonly ActivePathDocument[];
  onOpenItem?: (item: ContentDatabaseItem) => boolean;
  onCreateChildPage?: (item: ContentDatabaseItem) => void;
  onCreateChildDatabase?: (item: ContentDatabaseItem) => void;
  onDeleteItem?: (item: ContentDatabaseItem) => void;
  onToggleFavorite?: (item: ContentDatabaseItem) => void;
  navigationLabel: string;
  untitledLabel: string;
  /** How many root rows, and whether a "Show more" row, to hold while the
   * root page loads. */
  rootPlaceholder?: SidebarRowsHint;
  /** Reports what the root page drew, for the next load's placeholder. */
  onRootPageShown?: (shown: SidebarRowsHint) => void;
  /** Rows to hold while an open folder's first page loads, by folder ID. */
  branchPlaceholders?: Readonly<Record<string, SidebarRowsHint>>;
  /** Reports what an open folder's first page drew. */
  onBranchShown?: (documentId: string, shown: SidebarRowsHint) => void;
}) {
  const drawer = useSidebarDrawer();
  return (
    <nav
      aria-label={navigationLabel}
      className={cn(
        "grid min-w-0 gap-0.5 overflow-x-hidden py-1 ps-1",
        drawer && "gap-0 py-0 ps-0",
      )}
      data-paged-files-navigation
    >
      <PagedContentFilesBranch
        key={`${databaseId}:root`}
        databaseId={databaseId}
        parentId={null}
        rootPlaceholder={rootPlaceholder}
        onRootPageShown={onRootPageShown}
        branchPlaceholders={branchPlaceholders}
        onBranchShown={onBranchShown}
        depth={0}
        activeDocumentId={activeDocumentId}
        expandedDocumentIds={expandedDocumentIds}
        onDocumentExpandedChange={onDocumentExpandedChange}
        documentMetadata={documentMetadata}
        activePathDocuments={activePathDocuments}
        onOpenItem={onOpenItem}
        onCreateChildPage={onCreateChildPage}
        onCreateChildDatabase={onCreateChildDatabase}
        onDeleteItem={onDeleteItem}
        onToggleFavorite={onToggleFavorite}
        untitledLabel={untitledLabel}
      />
    </nav>
  );
}

// A branch reloads itself after an expired cursor at most this often; any
// further expiry in the window shows Retry instead of reloading in a loop.
const AUTOMATIC_BRANCH_RELOAD_INTERVAL_MS = 5_000;

function PagedContentFilesBranch({
  cursor,
  precedingDocumentIds = new Set(),
  reloadBranch: reloadFromFirstPage,
  rootPlaceholder,
  onRootPageShown,
  ...props
}: {
  databaseId: string;
  parentId: string | null;
  cursor?: string;
  group?: string;
  rootPlaceholder?: SidebarRowsHint;
  onRootPageShown?: (shown: SidebarRowsHint) => void;
  branchPlaceholders?: Readonly<Record<string, SidebarRowsHint>>;
  onBranchShown?: (documentId: string, shown: SidebarRowsHint) => void;
  precedingDocumentIds?: ReadonlySet<string>;
  /**
   * Reloads the branch from its first page. Returns false when an automatic
   * reload is refused because the branch reloaded itself moments ago.
   */
  reloadBranch?: ((automatic: boolean) => boolean) | undefined;
  depth: number;
  activeDocumentId?: string | null;
  expandedDocumentIds: ReadonlySet<string>;
  onDocumentExpandedChange: (documentId: string, expanded: boolean) => void;
  documentMetadata: ReadonlyMap<string, Document>;
  activePathDocuments: readonly ActivePathDocument[];
  onOpenItem?: (item: ContentDatabaseItem) => boolean;
  onCreateChildPage?: (item: ContentDatabaseItem) => void;
  onCreateChildDatabase?: (item: ContentDatabaseItem) => void;
  onDeleteItem?: (item: ContentDatabaseItem) => void;
  onToggleFavorite?: (item: ContentDatabaseItem) => void;
  untitledLabel: string;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [nextPageVisible, setNextPageVisible] = useState(false);
  const [continuationGeneration, setContinuationGeneration] = useState(0);
  const lastAutomaticReload = useRef(Number.NEGATIVE_INFINITY);
  const [reloadRefused, setReloadRefused] = useState(false);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [groupsShowingMore, setGroupsShowingMore] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const pendingTrash = usePendingTrash();
  const pendingMoves = usePendingMoves();
  const drawer = useSidebarDrawer();
  const flat = props.group !== undefined;
  const query = useFilesNavigationPage(
    filesNavigationPageParams({
      databaseId: props.databaseId,
      parentId: props.parentId,
      cursor,
      group: props.group,
    }),
    flat ? undefined : props.expandedDocumentIds,
  );
  const data =
    query.data && !("available" in query.data)
      ? (query.data as ContentDatabaseNavigationPageResponse)
      : undefined;
  const groups = cursor === undefined ? data?.groups : undefined;
  const activeDocument = props.activePathDocuments.find(
    (document) => document.id === props.activeDocumentId,
  );
  const revealsHere = (document: ActivePathDocument) => {
    if (document.parentId !== props.parentId) return false;
    const cachedParentId = props.activeDocumentId
      ? cachedPathParentId(queryClient, props.activeDocumentId, document.id)
      : undefined;
    return cachedParentId === undefined || cachedParentId === props.parentId;
  };
  const locateId = groups && activeDocument ? activeDocument.id : undefined;
  const located = useFilesNavigationPage(
    filesNavigationPageParams({
      databaseId: props.databaseId,
      parentId: null,
      locate: locateId ?? "",
    }),
    undefined,
    { enabled: locateId !== undefined },
  );
  const locatedGroupIds = new Set(
    locateId !== undefined && located.data && !("available" in located.data)
      ? (located.data.locatedGroupIds ?? [])
      : [],
  );
  // Only the first page of a branch reloads it; later pages reach it through
  // the reloadBranch prop.
  const reloadBranch = (automatic: boolean) => {
    if (automatic) {
      const now = Date.now();
      if (
        now - lastAutomaticReload.current <
        AUTOMATIC_BRANCH_RELOAD_INTERVAL_MS
      )
        return false;
      lastAutomaticReload.current = now;
    }
    void query.refetch().then(() => {
      // Later pages remount from the fresh first page. Their cached reads are
      // dropped so a remount cannot reuse a cursor this reload replaced.
      queryClient.removeQueries({
        predicate: ({ queryKey: [scope, name, params] }) => {
          const key = params as
            | {
                databaseId?: string;
                navigation?: { parentId?: string | null; cursor?: string };
              }
            | undefined;
          return (
            scope === "action" &&
            name === "query-content-database-items" &&
            key?.databaseId === props.databaseId &&
            key.navigation?.parentId === props.parentId &&
            key.navigation.cursor !== undefined
          );
        },
      });
      setContinuationGeneration((generation) => generation + 1);
    });
    return true;
  };
  const branchReload =
    cursor === undefined ? reloadBranch : reloadFromFirstPage;
  // A cursor stops being valid when a sibling at or before it changes, or
  // after a server update. The branch reloads from its first page instead of
  // leaving an error in the sidebar.
  const cursorExpired =
    cursor !== undefined &&
    query.isError &&
    (query.error as { errorCode?: unknown } | null)?.errorCode ===
      "invalid_navigation_cursor";
  useEffect(() => {
    if (cursorExpired) setReloadRefused(!branchReload?.(true));
    // Only a new expiry asks again; the callback identity changes per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursorExpired]);
  const rootRowsShown =
    props.depth === 0 &&
    !cursor &&
    (groups
      ? groups.some((group) => group.page.items.length > 0)
      : Boolean(data?.items.length));
  useEffect(() => {
    if (rootRowsShown) markStartupMilestone(SIDEBAR_FILES_ROWS_DOM_MARK);
  }, [rootRowsShown]);

  const firstRoot = props.depth === 0 && !cursor;
  const firstPageRowCount = groups
    ? groups.reduce(
        (rows, group) =>
          rows +
          1 +
          (collapsedGroupIds.has(group.id) ? 0 : group.page.items.length),
        0,
      )
    : !cursor && data
      ? data.items.length +
        props.activePathDocuments.filter(
          (document) =>
            revealsHere(document) &&
            !data.items.some((item) => item.documentId === document.id),
        ).length
      : null;
  const firstPageHasMore =
    !groups && Boolean(data?.pagination.hasMore && data.pagination.nextCursor);
  useEffect(() => {
    if (firstPageRowCount === null) return;
    const shown = { rows: firstPageRowCount, more: firstPageHasMore };
    if (props.parentId === null) onRootPageShown?.(shown);
    else props.onBranchShown?.(props.parentId, shown);
    // The callback identity changes per render; only what was drawn matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstPageRowCount, firstPageHasMore]);

  // A page on its way to a new parent leaves its old branch with the click
  // and joins the end of its new branch's first page.
  const movesHere = (move: FilesRowMove) =>
    move.databaseId === props.databaseId && move.parentId === props.parentId;
  const renderRow = (
    navigationItem: ContentDatabaseNavigationItem,
    first: boolean,
    flatRow = flat,
  ) => {
    const metadata = props.documentMetadata.get(navigationItem.documentId);
    const item = navigationItemAsDatabaseItem(navigationItem, metadata);
    const hasChildren = !flatRow && navigationItem.hasChildren;
    const expanded =
      !flatRow && props.expandedDocumentIds.has(navigationItem.documentId);
    return (
      <div
        key={navigationItem.membershipId}
        {...(firstRoot && first
          ? startupAnchor("sidebar-files-first-row")
          : {})}
        className={cn("grid min-w-0 gap-0.5", drawer && "gap-0")}
      >
        <DatabaseSidebarRow
          item={item}
          tree={!flatRow}
          openPagesIn="full_page"
          onPreview={() => {}}
          onOpenItem={props.onOpenItem}
          active={navigationItem.documentId === props.activeDocumentId}
          onCreateChildPage={props.onCreateChildPage}
          onCreateChildDatabase={props.onCreateChildDatabase}
          onDeleteItem={props.onDeleteItem}
          onToggleFavorite={props.onToggleFavorite}
          untitledLabel={props.untitledLabel}
          depth={props.depth}
          hasChildren={hasChildren}
          isCollection={navigationItem.type === "database"}
          canMove={
            navigationItem.canMove !== false &&
            (navigationItem.parentId === null ||
              !isLocalSourceDirectoryId(navigationItem.parentId)) &&
            (props.parentId === null ||
              !isLocalSourceDirectoryId(props.parentId))
          }
          expanded={expanded}
          onToggleExpanded={(open) =>
            props.onDocumentExpandedChange(navigationItem.documentId, open)
          }
          elementTiming={
            props.depth === 0 ? SIDEBAR_FILES_ROW_ELEMENT_TIMING : undefined
          }
        />
        {expanded && hasChildren ? (
          <PagedContentFilesBranch
            {...props}
            key={`${props.databaseId}:${navigationItem.documentId}`}
            parentId={navigationItem.documentId}
            depth={props.depth + 1}
          />
        ) : null}
      </div>
    );
  };

  if (query.isLoading || (cursorExpired && !reloadRefused)) {
    // A first page holds the rows it drew last time, in the rows' own
    // geometry, so the rows below it do not move when the page arrives.
    const placeholder = cursor
      ? undefined
      : props.parentId === null
        ? rootPlaceholder
        : props.branchPlaceholders?.[props.parentId];
    // A page moved into a folder that hasn't loaded yet shows below it, from
    // the click, through the move's answer, until the folder's read lands.
    const movingIn =
      cursor === undefined
        ? [
            ...[...pendingMoves.values()]
              .filter(movesHere)
              .map((move) => move.item),
            ...keptFilesRows(queryClient, props.databaseId, props.parentId),
          ].filter((item, index, all) => {
            if (pendingTrash.documentIds.has(item.documentId)) return false;
            const move = pendingMoves.get(item.documentId);
            return (
              (!move || movesHere(move)) &&
              all.findIndex((other) => other.documentId === item.documentId) ===
                index
            );
          })
        : [];
    return (
      <>
        <SidebarRowsSkeleton
          framed={false}
          rows={placeholder?.rows ?? 3}
          more={placeholder?.more}
          firstRowProps={
            firstRoot ? startupAnchor("sidebar-files-first-row") : undefined
          }
        />
        {movingIn.map((navigationItem) => renderRow(navigationItem, false))}
      </>
    );
  }
  if (query.isError || !data) {
    return (
      <div className="px-1 py-1">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={query.isFetching}
          onClick={() =>
            cursor === undefined || !branchReload
              ? void query.refetch()
              : branchReload(false)
          }
        >
          {t("database.retry")}
        </Button>
      </div>
    );
  }

  const showMoreButton = (onClick: () => void) => (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className={cn(
        sidebarShowMoreClassName,
        drawer && sidebarDrawerShowMoreClassName,
      )}
      style={{
        gridTemplateColumns: drawer
          ? `${flat ? 12 : databaseSidebarRowIndent(props.depth, false, true) + 44}px 1.25rem minmax(0, 1fr)`
          : `${databaseSidebarRowIndent(props.depth, false)}px 1.75rem minmax(0, 1fr)`,
      }}
      onClick={onClick}
    >
      <IconChevronDown
        aria-hidden="true"
        className={cn(
          "col-start-2 size-3.5 justify-self-center",
          drawer && "size-4",
        )}
      />
      <span className={cn("truncate ps-1.5", drawer && "ps-3")}>
        {t("sidebar.showMore")}
      </span>
    </Button>
  );

  if (groups) {
    const revealed =
      activeDocument && locatedGroupIds.size > 0
        ? activePathItem(activeDocument, props.activePathDocuments)
        : undefined;
    const listed = new Set([
      ...groups.flatMap((group) =>
        group.page.items.map((item) => item.documentId),
      ),
      ...(revealed ? [revealed.documentId] : []),
    ]);
    const shownInGroups = (item: ContentDatabaseNavigationItem) => {
      if (pendingTrash.documentIds.has(item.documentId)) return false;
      const move = pendingMoves.get(item.documentId);
      return !move || move.databaseId === props.databaseId;
    };
    const kept = [
      ...[...pendingMoves.values()]
        .filter(
          (move) =>
            move.databaseId === props.databaseId &&
            move.from.databaseId !== props.databaseId &&
            move.parentId === null,
        )
        .map((move) => move.item),
      ...keptFilesRows(queryClient, props.databaseId, null),
    ].filter(
      (item, index, all) =>
        !listed.has(item.documentId) &&
        all.findIndex((other) => other.documentId === item.documentId) ===
          index,
    );
    const keptGroupId = groups.find((group) => group.unset)?.id;
    const groupRows = (group: ContentDatabaseNavigationGroup) =>
      [
        ...group.page.items,
        ...(revealed &&
        locatedGroupIds.has(group.id) &&
        !group.page.items.some(
          (item) => item.documentId === revealed.documentId,
        )
          ? [revealed]
          : []),
        ...(group.id === keptGroupId ? kept : []),
      ].filter(shownInGroups);
    const firstGroupId = groups.find(
      (group) =>
        !collapsedGroupIds.has(group.id) && groupRows(group).length > 0,
    )?.id;
    return (
      <>
        {groups.map((group) => {
          const open = !collapsedGroupIds.has(group.id);
          const nextCursor = group.page.pagination.hasMore
            ? group.page.pagination.nextCursor
            : null;
          return (
            <Collapsible
              key={group.id}
              open={open}
              onOpenChange={(nextOpen) =>
                setCollapsedGroupIds((current) => {
                  const next = new Set(current);
                  if (nextOpen) next.delete(group.id);
                  else next.add(group.id);
                  return next;
                })
              }
            >
              <CollapsibleTrigger
                className={cn(
                  "group flex h-7 w-full items-center gap-1 rounded px-1.5 text-left text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  drawer && "h-11 gap-2 rounded-md px-3 text-sm",
                )}
              >
                {open ? (
                  <IconChevronDown className="size-3.5 shrink-0" />
                ) : (
                  <IconChevronRight className="size-3.5 shrink-0" />
                )}
                <span className="min-w-0 flex-1 truncate">{group.label}</span>
                <span className="text-[11px] font-normal text-muted-foreground/75">
                  {group.count}
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent
                className={cn("grid gap-0.5 pl-2", drawer && "gap-0 pl-0")}
              >
                {groupRows(group).map((item, index) =>
                  renderRow(
                    item,
                    group.id === firstGroupId && index === 0,
                    true,
                  ),
                )}
                {nextCursor ? (
                  groupsShowingMore.has(group.id) ? (
                    <PagedContentFilesBranch
                      {...props}
                      key={`${nextCursor}:${continuationGeneration}`}
                      group={group.id}
                      cursor={nextCursor}
                      precedingDocumentIds={
                        new Set(groupRows(group).map((item) => item.documentId))
                      }
                      reloadBranch={branchReload}
                    />
                  ) : (
                    showMoreButton(() =>
                      setGroupsShowingMore((current) =>
                        new Set(current).add(group.id),
                      ),
                    )
                  )
                ) : null}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
        {keptGroupId === undefined
          ? kept
              .filter(shownInGroups)
              .map((item) => renderRow(item, false, true))
          : null}
      </>
    );
  }

  const pageItems = data.items.filter(
    (item) => !precedingDocumentIds.has(item.documentId),
  );
  const pageDocumentIds = new Set([
    ...precedingDocumentIds,
    ...pageItems.map((item) => item.documentId),
  ]);
  const revealedItems = props.activePathDocuments
    .filter(
      (document) =>
        !flat && revealsHere(document) && !pageDocumentIds.has(document.id),
    )
    .map((document) => activePathItem(document, props.activePathDocuments));
  const movedInItems =
    cursor === undefined
      ? [...pendingMoves.values()]
          .filter(
            (move) =>
              movesHere(move) &&
              !pageDocumentIds.has(move.documentId) &&
              !revealedItems.some(
                (item) => item.documentId === move.documentId,
              ),
          )
          .map((move) => move.item)
      : [];
  const movingInto = new Set(
    [...pendingMoves.values()].flatMap((move) =>
      move.databaseId === props.databaseId && move.parentId
        ? [move.parentId]
        : [],
    ),
  );
  // A page on its way to Trash leaves the tree with the click.
  const items = [...pageItems, ...revealedItems, ...movedInItems]
    .filter((item) => {
      if (pendingTrash.documentIds.has(item.documentId)) return false;
      const move = pendingMoves.get(item.documentId);
      return (
        !move || (flat ? move.databaseId === props.databaseId : movesHere(move))
      );
    })
    .map((item) =>
      !item.hasChildren && movingInto.has(item.documentId)
        ? { ...item, hasChildren: true }
        : item,
    );
  const composedDocumentIds = new Set([
    ...pageDocumentIds,
    ...revealedItems.map((item) => item.documentId),
    ...movedInItems.map((item) => item.documentId),
  ]);

  return (
    <>
      {items.map((navigationItem, index) =>
        renderRow(navigationItem, index === 0),
      )}
      {data.pagination.hasMore && data.pagination.nextCursor ? (
        nextPageVisible ? (
          <PagedContentFilesBranch
            {...props}
            key={`${data.pagination.nextCursor}:${continuationGeneration}`}
            cursor={data.pagination.nextCursor}
            precedingDocumentIds={composedDocumentIds}
            reloadBranch={branchReload}
          />
        ) : (
          showMoreButton(() => setNextPageVisible(true))
        )
      ) : null}
    </>
  );
}

export function databaseSidebarReorderItems(
  items: ContentDatabaseItem[],
  untitledLabel: string,
  hierarchical: boolean,
) {
  return items.map((item) => ({
    id: item.id,
    label: item.document.title || untitledLabel,
    parentId: hierarchical ? item.document.parentId : null,
  }));
}

export function contentSidebarOrderedItems(
  items: ContentDatabaseItem[],
  order: ContentSidebarViewOrder,
) {
  const itemIds = new Map(
    order.itemIds.map((itemId, index) => [itemId, index]),
  );
  const stableItemId = (
    left: ContentDatabaseItem,
    right: ContentDatabaseItem,
  ) => left.id.localeCompare(right.id);
  const newestFirst = (left: string, right: string) =>
    new Date(right).getTime() - new Date(left).getTime();

  return [...items].sort((left, right) => {
    if (order.mode === "custom") {
      const leftIndex = itemIds.get(left.id);
      const rightIndex = itemIds.get(right.id);
      if (leftIndex !== undefined || rightIndex !== undefined) {
        if (leftIndex === undefined) return 1;
        if (rightIndex === undefined) return -1;
        if (leftIndex !== rightIndex) return leftIndex - rightIndex;
      }
      return left.position - right.position || stableItemId(left, right);
    }
    if (order.mode === "last_edited") {
      return (
        newestFirst(left.document.updatedAt, right.document.updatedAt) ||
        stableItemId(left, right)
      );
    }
    if (order.mode === "created") {
      return (
        newestFirst(left.document.createdAt, right.document.createdAt) ||
        stableItemId(left, right)
      );
    }
    return (
      (left.document.title || "").localeCompare(right.document.title || "") ||
      stableItemId(left, right)
    );
  });
}

function applyPersonalSidebarViewOverrides(
  savedViewConfig: ContentDatabaseViewConfig,
  overrides: ContentDatabasePersonalViewOverrides | null | undefined,
) {
  const saved = normalizeClientDatabaseViewConfig(savedViewConfig);
  if (!overrides) return saved;
  const overridesByViewId = new Map(
    overrides.views.map((view) => [view.id, view]),
  );
  return normalizeClientDatabaseViewConfig({
    ...saved,
    activeViewId: saved.views.some((view) => view.id === overrides.activeViewId)
      ? overrides.activeViewId
      : saved.activeViewId,
    views: saved.views.map((view) => {
      const override = overridesByViewId.get(view.id);
      return override
        ? {
            ...view,
            sorts: override.sorts,
            filters: override.filters,
            filterMode: override.filterMode,
          }
        : view;
    }),
  });
}

export function ContentFilesSidebarView({
  data,
  overrides,
  isLoading,
  activeDocumentId,
  labels,
  onSelectView,
  sidebarOrder,
  serverOrdered = false,
  manualReorder,
  onOpenItem,
  onCreateChildPage,
  onCreateChildDatabase,
  onDeleteItem,
  onToggleFavorite,
  expandedDocumentIds,
  onDocumentExpandedChange,
  renderItem,
  scroll = true,
  loadingRows,
}: {
  data: ContentDatabaseResponse | undefined;
  overrides: ContentDatabasePersonalViewOverrides | null | undefined;
  isLoading: boolean;
  /** Placeholder rows while loading; the sidebar passes what it last drew. */
  loadingRows?: number;
  activeDocumentId?: string | null;
  onSelectView?: (viewId: string) => void;
  sidebarOrder?: ContentSidebarViewOrder;
  serverOrdered?: boolean;
  manualReorder?: ContentFilesSidebarManualReorder;
  onOpenItem?: (item: ContentDatabaseItem) => boolean;
  onCreateChildPage?: (item: ContentDatabaseItem) => void;
  onCreateChildDatabase?: (item: ContentDatabaseItem) => void;
  onDeleteItem?: (item: ContentDatabaseItem) => void;
  onToggleFavorite?: (item: ContentDatabaseItem) => void;
  expandedDocumentIds?: ReadonlySet<string>;
  onDocumentExpandedChange?: (documentId: string, expanded: boolean) => void;
  renderItem?: (
    item: ContentDatabaseItem,
    reorder?: ContentFilesSidebarRenderReorder,
  ) => ReactNode;
  scroll?: boolean;
  labels: Omit<
    Parameters<typeof DatabaseSidebarView>[0],
    | "groups"
    | "grouped"
    | "isLoading"
    | "hasActiveConstraints"
    | "openPagesIn"
    | "onClearResultConstraints"
    | "onPreview"
    | "renderItem"
    | "scroll"
    | "loadingRows"
  >;
}) {
  const drawer = useSidebarDrawer();
  const usableData =
    data?.database &&
    Array.isArray(data.items) &&
    Array.isArray(data.properties)
      ? data
      : undefined;
  const viewConfig = applyPersonalSidebarViewOverrides(
    usableData?.database.viewConfig ?? defaultDatabaseViewConfig(),
    overrides,
  );
  const [selectedViewId, setSelectedViewId] = useState(
    () => viewConfig.activeViewId,
  );
  useEffect(() => {
    setSelectedViewId(viewConfig.activeViewId);
  }, [viewConfig.activeViewId]);
  const activeView =
    viewConfig.views.find((view) => view.id === selectedViewId) ??
    activeDatabaseView(viewConfig);
  const [constraintsCleared, setConstraintsCleared] = useState(false);
  const { session } = useSession();
  const viewerEmail =
    typeof session?.email === "string" ? session.email.trim() : "";
  const activeFilterKey = JSON.stringify(activeView.filters);
  useEffect(() => {
    setConstraintsCleared(false);
  }, [activeFilterKey, activeView.id]);
  const filteredItems = usableData
    ? applyDatabaseView(
        usableData.items,
        usableData.properties,
        "",
        constraintsCleared ? [] : activeView.filters,
        sidebarOrder ? [] : activeView.sorts,
        activeView.filterMode ?? "and",
        viewerEmail,
      )
    : [];
  const items =
    sidebarOrder && !serverOrdered
      ? contentSidebarOrderedItems(filteredItems, sidebarOrder)
      : filteredItems;
  const groups = databaseVisibleGroups(
    databaseViewItemGroups(
      items,
      usableData?.properties ?? [],
      activeView.groupByPropertyId,
    ),
    activeView.hideEmptyGroups === true,
  );
  const hasFilesHierarchy = usableData?.properties.some(
    (property) => property.definition.systemRole === "files_parent",
  );
  const hierarchyItems = hasFilesHierarchy ? items : undefined;
  const hierarchyUniverseItems = hasFilesHierarchy
    ? usableData?.items
    : undefined;
  const manualReorderEnabled =
    Boolean(manualReorder) &&
    !items.some((item) => item.document.source?.kind === "folder") &&
    (sidebarOrder?.mode ?? "custom") === "custom" &&
    (Boolean(sidebarOrder) ||
      (activeView.sorts.length === 0 && activeView.filters.length === 0)) &&
    !databaseViewGroupingProperty(activeView, usableData?.properties ?? []);
  return (
    <div className="min-w-0">
      {viewConfig.views.length > 1 && (
        <div className="flex min-w-0 gap-1 overflow-x-auto px-1 pb-1">
          {viewConfig.views.map((view) => (
            <button
              key={view.id}
              type="button"
              className={cn(
                "shrink-0 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground",
                drawer && "h-11 rounded-md px-3 text-sm",
                activeView.id === view.id &&
                  "bg-muted font-medium text-foreground",
              )}
              onClick={() => {
                setSelectedViewId(view.id);
                onSelectView?.(view.id);
              }}
            >
              {view.name}
            </button>
          ))}
        </div>
      )}
      <DatabaseSidebarView
        {...labels}
        groups={groups}
        grouped={
          !!databaseViewGroupingProperty(
            activeView,
            usableData?.properties ?? [],
          )
        }
        isLoading={isLoading}
        loadingRows={loadingRows}
        hasActiveConstraints={
          !constraintsCleared && activeView.filters.length > 0
        }
        openPagesIn="full_page"
        onClearResultConstraints={() => setConstraintsCleared(true)}
        onPreview={() => {}}
        onOpenItem={onOpenItem}
        activeDocumentId={activeDocumentId}
        onCreateChildPage={onCreateChildPage}
        onCreateChildDatabase={onCreateChildDatabase}
        onDeleteItem={onDeleteItem}
        onToggleFavorite={onToggleFavorite}
        expandedDocumentIds={expandedDocumentIds}
        onDocumentExpandedChange={onDocumentExpandedChange}
        renderItem={renderItem}
        hierarchyItems={hierarchyItems}
        hierarchyUniverseItems={hierarchyUniverseItems}
        manualReorder={manualReorderEnabled ? manualReorder : undefined}
        scroll={scroll}
      />
    </div>
  );
}

export function DatabaseSidebarView({
  groups,
  grouped,
  isLoading,
  hasActiveConstraints,
  openPagesIn,
  onClearResultConstraints,
  onPreview,
  onOpenItem,
  activeDocumentId,
  onCreateChildPage,
  onCreateChildDatabase,
  onDeleteItem,
  onToggleFavorite,
  expandedDocumentIds,
  onDocumentExpandedChange,
  renderItem,
  hierarchyItems,
  hierarchyUniverseItems,
  manualReorder,
  scroll = true,
  loadingRows = 5,
  noMatchesLabel,
  clearLabel,
  navigationLabel,
  untitledLabel,
}: {
  groups: DatabaseBoardGroup[];
  grouped: boolean;
  isLoading: boolean;
  hasActiveConstraints: boolean;
  openPagesIn: ContentDatabaseOpenPagesIn;
  onClearResultConstraints: () => void;
  onPreview: (item: ContentDatabaseItem) => void;
  onOpenItem?: (item: ContentDatabaseItem) => boolean;
  activeDocumentId?: string | null;
  onCreateChildPage?: (item: ContentDatabaseItem) => void;
  onCreateChildDatabase?: (item: ContentDatabaseItem) => void;
  onDeleteItem?: (item: ContentDatabaseItem) => void;
  onToggleFavorite?: (item: ContentDatabaseItem) => void;
  expandedDocumentIds?: ReadonlySet<string>;
  onDocumentExpandedChange?: (documentId: string, expanded: boolean) => void;
  renderItem?: (
    item: ContentDatabaseItem,
    reorder?: ContentFilesSidebarRenderReorder,
  ) => ReactNode;
  hierarchyItems?: ContentDatabaseItem[];
  hierarchyUniverseItems?: ContentDatabaseItem[];
  manualReorder?: ContentFilesSidebarManualReorder;
  scroll?: boolean;
  loadingRows?: number;
  noMatchesLabel: string;
  clearLabel: string;
  navigationLabel: string;
  untitledLabel: string;
}) {
  const drawer = useSidebarDrawer();
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [localExpandedDocumentIds, setLocalExpandedDocumentIds] = useState<
    Set<string>
  >(() => new Set());
  const items = groups.flatMap((group) => group.items);
  const itemTree =
    !grouped && hierarchyItems
      ? databaseSidebarItemTree(
          databaseSidebarRootItems(
            items,
            hierarchyUniverseItems ?? hierarchyItems,
          ),
          hierarchyItems,
        )
      : null;

  function setGroupOpen(groupId: string, open: boolean) {
    setCollapsedGroupIds((current) => {
      const next = new Set(current);
      if (open) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function setDocumentOpen(documentId: string, open: boolean) {
    if (onDocumentExpandedChange) {
      onDocumentExpandedChange(documentId, open);
      return;
    }
    setLocalExpandedDocumentIds((current) => {
      const next = new Set(current);
      if (open) next.add(documentId);
      else next.delete(documentId);
      return next;
    });
  }

  function renderTreeNode(node: DatabaseSidebarItemTreeNode, depth: number) {
    const open = (expandedDocumentIds ?? localExpandedDocumentIds).has(
      node.item.document.id,
    );
    return (
      <div
        key={node.item.id}
        className={cn("grid min-w-0 gap-0.5", drawer && "gap-0")}
      >
        <SidebarDatabaseRow
          item={node.item}
          tree
          openPagesIn={openPagesIn}
          onPreview={onPreview}
          onOpenItem={onOpenItem}
          active={node.item.document.id === activeDocumentId}
          onCreateChildPage={onCreateChildPage}
          onCreateChildDatabase={onCreateChildDatabase}
          onDeleteItem={onDeleteItem}
          onToggleFavorite={onToggleFavorite}
          untitledLabel={untitledLabel}
          depth={depth}
          hasChildren={node.children.length > 0}
          expanded={open}
          onToggleExpanded={(nextOpen) =>
            setDocumentOpen(node.item.document.id, nextOpen)
          }
          manualReorder={manualReorder}
        />
        {open && node.children.length > 0 ? (
          <div className={cn("grid gap-0.5", drawer && "gap-0")}>
            {node.children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        ) : null}
      </div>
    );
  }

  if (isLoading) {
    return <SidebarRowsSkeleton rows={loadingRows} />;
  }

  if (items.length === 0 && hasActiveConstraints) {
    return (
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-2 py-3 text-sm text-muted-foreground">
        <span>{noMatchesLabel}</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClearResultConstraints}
        >
          {clearLabel}
        </Button>
      </div>
    );
  }

  const navigation = (
    <nav
      aria-label={navigationLabel}
      className={cn(
        "grid min-w-0 gap-0.5 overflow-x-hidden py-1 ps-1",
        drawer && "gap-0 py-0 ps-0",
      )}
    >
      {grouped
        ? groups.map((group) => {
            const open = !collapsedGroupIds.has(group.id);
            return (
              <Collapsible
                key={group.id}
                open={open}
                onOpenChange={(nextOpen) => setGroupOpen(group.id, nextOpen)}
              >
                <CollapsibleTrigger
                  className={cn(
                    "group flex h-7 w-full items-center gap-1 rounded px-1.5 text-left text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    drawer && "h-11 gap-2 rounded-md px-3 text-sm",
                  )}
                >
                  {open ? (
                    <IconChevronDown className="size-3.5 shrink-0" />
                  ) : (
                    <IconChevronRight className="size-3.5 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{group.label}</span>
                  <span className="text-[11px] font-normal text-muted-foreground/75">
                    {group.items.length}
                  </span>
                </CollapsibleTrigger>
                <CollapsibleContent
                  className={cn("grid gap-0.5 pl-2", drawer && "gap-0 pl-0")}
                >
                  {group.items.map((item) =>
                    renderItem ? (
                      <SidebarRenderedItem
                        key={item.id}
                        item={item}
                        renderItem={renderItem}
                        manualReorder={manualReorder}
                      />
                    ) : (
                      <SidebarDatabaseRow
                        key={item.id}
                        item={item}
                        openPagesIn={openPagesIn}
                        onPreview={onPreview}
                        onOpenItem={onOpenItem}
                        active={item.document.id === activeDocumentId}
                        onCreateChildPage={onCreateChildPage}
                        onCreateChildDatabase={onCreateChildDatabase}
                        onDeleteItem={onDeleteItem}
                        onToggleFavorite={onToggleFavorite}
                        untitledLabel={untitledLabel}
                        manualReorder={manualReorder}
                      />
                    ),
                  )}
                </CollapsibleContent>
              </Collapsible>
            );
          })
        : itemTree
          ? itemTree.map((node) => renderTreeNode(node, 0))
          : items.map((item) =>
              renderItem ? (
                <SidebarRenderedItem
                  key={item.id}
                  item={item}
                  renderItem={renderItem}
                  manualReorder={manualReorder}
                />
              ) : (
                <SidebarDatabaseRow
                  key={item.id}
                  item={item}
                  openPagesIn={openPagesIn}
                  onPreview={onPreview}
                  onOpenItem={onOpenItem}
                  active={item.document.id === activeDocumentId}
                  onCreateChildPage={onCreateChildPage}
                  onCreateChildDatabase={onCreateChildDatabase}
                  onDeleteItem={onDeleteItem}
                  onToggleFavorite={onToggleFavorite}
                  untitledLabel={untitledLabel}
                  manualReorder={manualReorder}
                />
              ),
            )}
    </nav>
  );
  const reorderItems = databaseSidebarReorderItems(
    hierarchyItems ?? items,
    untitledLabel,
    Boolean(hierarchyItems),
  );
  const reorderableNavigation = manualReorder ? (
    <SidebarReorderProvider
      items={reorderItems}
      labels={manualReorder.labels}
      onReorder={manualReorder.onReorder}
    >
      {navigation}
    </SidebarReorderProvider>
  ) : (
    navigation
  );
  return scroll ? (
    <ScrollArea className="max-h-[32rem] w-full">
      {reorderableNavigation}
    </ScrollArea>
  ) : (
    reorderableNavigation
  );
}

function SidebarRenderedItem({
  item,
  renderItem,
  manualReorder,
}: {
  item: ContentDatabaseItem;
  renderItem: (
    item: ContentDatabaseItem,
    reorder?: ContentFilesSidebarRenderReorder,
  ) => ReactNode;
  manualReorder?: ContentFilesSidebarManualReorder;
}) {
  return manualReorder ? (
    <ReorderableRenderedSidebarItem
      item={item}
      renderItem={renderItem}
      labels={manualReorder.labels}
    />
  ) : (
    <div className="min-w-0">{renderItem(item)}</div>
  );
}

function ReorderableRenderedSidebarItem({
  item,
  renderItem,
  labels,
}: {
  item: ContentDatabaseItem;
  renderItem: (
    item: ContentDatabaseItem,
    reorder?: ContentFilesSidebarRenderReorder,
  ) => ReactNode;
  labels: SidebarReorderLabels;
}) {
  const controls = useSidebarReorderItem(item.id);
  return (
    <div
      ref={controls.setNodeRef}
      style={controls.style}
      className="relative min-w-0"
    >
      <SidebarDropIndicator placement={controls.dropIndicator} />
      {renderItem(item, { controls, labels })}
    </div>
  );
}

function SidebarDatabaseRow({
  manualReorder,
  ...props
}: Parameters<typeof DatabaseSidebarRow>[0] & {
  manualReorder?: ContentFilesSidebarManualReorder;
}) {
  return manualReorder ? (
    <ReorderableDatabaseSidebarRow
      {...props}
      reorderLabels={manualReorder.labels}
    />
  ) : (
    <DatabaseSidebarRow {...props} />
  );
}

function ReorderableDatabaseSidebarRow({
  reorderLabels,
  ...props
}: Parameters<typeof DatabaseSidebarRow>[0] & {
  reorderLabels: SidebarReorderLabels;
}) {
  const reorder = useSidebarReorderItem(props.item.id);
  return (
    <div
      ref={reorder.setNodeRef}
      style={reorder.style}
      className="relative min-w-0"
    >
      <SidebarDropIndicator placement={reorder.dropIndicator} />
      <DatabaseSidebarRow
        {...props}
        reorder={{ controls: reorder, labels: reorderLabels }}
      />
    </div>
  );
}

function DatabaseSidebarRow({
  item,
  openPagesIn,
  onPreview,
  onOpenItem,
  active,
  onCreateChildPage,
  onCreateChildDatabase,
  onDeleteItem,
  onToggleFavorite,
  untitledLabel,
  depth = 0,
  hasChildren = false,
  expanded = false,
  onToggleExpanded,
  reorder,
  isCollection = Boolean(item.document.database),
  canMove = true,
  elementTiming,
  tree = false,
}: {
  item: ContentDatabaseItem;
  tree?: boolean;
  isCollection?: boolean;
  canMove?: boolean;
  elementTiming?: string | undefined;
  openPagesIn: ContentDatabaseOpenPagesIn;
  onPreview: (item: ContentDatabaseItem) => void;
  onOpenItem?: ((item: ContentDatabaseItem) => boolean) | undefined;
  active: boolean;
  onCreateChildPage?: ((item: ContentDatabaseItem) => void) | undefined;
  onCreateChildDatabase?: ((item: ContentDatabaseItem) => void) | undefined;
  onDeleteItem?: ((item: ContentDatabaseItem) => void) | undefined;
  onToggleFavorite?: ((item: ContentDatabaseItem) => void) | undefined;
  untitledLabel: string;
  depth?: number;
  hasChildren?: boolean;
  expanded?: boolean;
  onToggleExpanded?: (open: boolean) => void;
  reorder?: {
    controls: ReturnType<typeof useSidebarReorderItem>;
    labels: SidebarReorderLabels;
  };
}) {
  const t = useT();
  const drawer = useSidebarDrawer();
  const indent = databaseSidebarRowIndent(depth, hasChildren, drawer);
  const rowStart = drawer ? indent + (tree ? 44 : 12) : indent;
  const { canEdit, canManage, canFavorite, hasMenuActions } =
    documentSidebarActionAvailability(item.document, {
      favoriteAvailable: Boolean(onToggleFavorite),
      manageAvailable: Boolean(onDeleteItem),
    });
  const canCreateChild = canEdit && Boolean(onCreateChildPage);
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey
    ) {
      return;
    }
    if (onOpenItem?.(item)) {
      event.preventDefault();
      return;
    }
    if (openPagesIn !== "preview") return;
    event.preventDefault();
    onPreview(item);
  }

  const pageActions = useSidebarPageActions();
  const [renaming, setRenaming] = useState(false);
  const [pendingTitle, setPendingTitle] = useState<string | null>(null);
  useEffect(() => {
    if (pendingTitle !== null && item.document.title === pendingTitle) {
      setPendingTitle(null);
    }
  }, [item.document.title, pendingTitle]);
  const title = pendingTitle ?? (item.document.title || untitledLabel);
  const expandLabel = expanded
    ? t("sidebar.collapseItem", { title })
    : t("sidebar.expandItem", { title });
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) return revealActiveSidebarRow(rowRef.current);
  }, [active]);
  const isLocalFile = item.document.source?.mode === "local-files";
  const canChangePage = canEdit && !isLocalFile && pageActions !== null;

  function commitRename(nextTitle: string) {
    setRenaming(false);
    const trimmed = nextTitle.trim();
    if (!pageActions || !trimmed || trimmed === item.document.title) return;
    setPendingTitle(trimmed);
    pageActions
      .renamePage(item.document.id, trimmed)
      .catch(() => setPendingTitle(null));
  }

  if (item.document.source?.kind === "folder") {
    return (
      <div className="group relative min-w-0">
        <SidebarDepthGuides depth={depth} />
        <button
          type="button"
          className={cn(
            sidebarRowClassName(false, drawer),
            "w-full text-start",
          )}
          style={{
            paddingInlineStart: `${indent}px`,
          }}
          title={title}
          aria-label={expandLabel}
          aria-expanded={expanded}
          onClick={() => onToggleExpanded?.(!expanded)}
          onPointerUp={(event) => event.currentTarget.blur()}
        >
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center text-muted-foreground",
              drawer && "h-9 w-11 -me-3",
            )}
          >
            <IconChevronRight
              className={cn(
                "size-3.5 transition-transform rtl:-scale-x-100",
                drawer && "size-4",
                expanded && "rotate-90",
              )}
            />
          </span>
          <SidebarRowIcon
            icon={
              expanded ? (
                <IconFolderOpen
                  className={cn(
                    "size-4 text-muted-foreground",
                    drawer && "size-5",
                  )}
                />
              ) : (
                <IconFolder
                  className={cn(
                    "size-4 text-muted-foreground",
                    drawer && "size-5",
                  )}
                />
              )
            }
          />
          <span
            className={cn(
              "min-w-0 flex-1",
              drawer ? sidebarDrawerRowTitleClassName : "truncate",
            )}
          >
            {title}
          </span>
        </button>
      </div>
    );
  }

  const hasRowActions = hasMenuActions || canCreateChild;
  const addChildInMenu = drawer && hasMenuActions;

  return (
    <>
      <div ref={rowRef} className="group relative min-w-0">
        <SidebarDepthGuides depth={depth} />
        {hasChildren ? (
          <button
            type="button"
            className={cn(
              "pointer-events-none absolute top-0 z-10 flex size-7 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              drawer &&
                "pointer-events-auto h-full w-11 rounded-md opacity-100",
            )}
            style={{
              insetInlineStart: `${indent}px`,
            }}
            aria-label={expandLabel}
            aria-expanded={expanded}
            onPointerUp={(event) => event.currentTarget.blur()}
            onClick={() => onToggleExpanded?.(!expanded)}
          >
            <IconChevronRight
              className={cn(
                "size-3.5 transition-transform rtl:-scale-x-100",
                drawer && "size-4",
                expanded && "rotate-90",
              )}
            />
          </button>
        ) : null}
        {renaming ? (
          <SidebarRenameInput
            initialTitle={item.document.title}
            icon={item.document.icon}
            indent={rowStart}
            label={t("sidebar.pageName")}
            onCommit={commitRename}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <SidebarNavigationRow
            to={`/page/${item.document.id}`}
            icon={item.document.icon}
            hideIconOnHover={hasChildren}
            active={active}
            title={title}
            {...reorder?.controls.attributes}
            {...reorder?.controls.listeners}
            data-sidebar-reorder-item-id={reorder?.controls.itemId}
            role="link"
            className={cn(
              !active && "group-hover:bg-sidebar-accent/60",
              reorder && "touch-none cursor-pointer select-none",
              reorder?.controls.isDragging && "cursor-grabbing",
              drawer && hasRowActions && sidebarDrawerRowEndPaddingClassName,
            )}
            style={{
              paddingInlineStart: `${rowStart}px`,
            }}
            onClick={handleClick}
            onPointerUp={(event) => event.currentTarget.blur()}
          >
            <span
              className={cn(
                "min-w-0 flex-1",
                drawer ? sidebarDrawerRowTitleClassName : "truncate",
                hasRowActions &&
                  !drawer &&
                  sidebarRowTitleFadeClassName(hasMenuActions ? 2 : 1),
              )}
              elementtiming={elementTiming}
            >
              {title}
            </span>
          </SidebarNavigationRow>
        )}

        {hasRowActions && !renaming && (
          <SidebarRowActions>
            {hasMenuActions && (
              <SidebarPageMenu
                documentId={item.document.id}
                title={title}
                {...sidebarPageLinks(item.document.id, {
                  localFile: isLocalFile,
                })}
                pinned={Boolean(item.document.isFavorite)}
                onTogglePin={
                  canFavorite && onToggleFavorite
                    ? () => onToggleFavorite(item)
                    : undefined
                }
                onRename={canChangePage ? () => setRenaming(true) : undefined}
                onDuplicate={
                  canChangePage && !isCollection
                    ? () => pageActions.duplicatePage(item.document.id)
                    : undefined
                }
                onMove={
                  canChangePage && canMove
                    ? () =>
                        pageActions.movePage({
                          documentId: item.document.id,
                          title,
                          spaceId: item.document.spaceId ?? null,
                        })
                    : undefined
                }
                onMoveToTrash={
                  canManage && onDeleteItem && !isLocalFile
                    ? () => onDeleteItem(item)
                    : undefined
                }
                onAddChildPage={
                  addChildInMenu && canCreateChild
                    ? () => onCreateChildPage?.(item)
                    : undefined
                }
                onAddChildDatabase={
                  addChildInMenu && canCreateChild && onCreateChildDatabase
                    ? () => onCreateChildDatabase(item)
                    : undefined
                }
              />
            )}

            {addChildInMenu ? null : canCreateChild ? (
              <DropdownMenu>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          sidebarRowActionButtonClassName,
                          drawer && sidebarDrawerRowActionButtonClassName,
                        )}
                        aria-label={t("sidebar.addChildTo", { title })}
                        data-sidebar-add-child
                      >
                        <IconPlus size={drawer ? 18 : 14} />
                      </button>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>{t("sidebar.addChild")}</TooltipContent>
                </Tooltip>
                <DropdownMenuContent align="start" className="w-44">
                  <DropdownMenuItem onSelect={() => onCreateChildPage?.(item)}>
                    {t("sidebar.page")}
                  </DropdownMenuItem>
                  {onCreateChildDatabase ? (
                    <DropdownMenuItem
                      onSelect={() => onCreateChildDatabase(item)}
                    >
                      {t("sidebar.database")}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button
                type="button"
                className="flex size-6 cursor-not-allowed items-center justify-center rounded text-muted-foreground/50"
                aria-label={t("sidebar.addChildTo", { title })}
                data-sidebar-add-child
                disabled
              >
                <IconPlus size={14} />
              </button>
            )}
          </SidebarRowActions>
        )}
      </div>
    </>
  );
}

function SidebarRenameInput({
  initialTitle,
  icon,
  indent,
  label,
  onCommit,
  onCancel,
}: {
  initialTitle: string;
  icon: IconValue | string | null | undefined;
  indent: number;
  label: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
}) {
  const drawer = useSidebarDrawer();
  const settledRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  function settle(action: () => void) {
    if (settledRef.current) return;
    settledRef.current = true;
    action();
  }
  return (
    <div
      className={cn(
        "flex h-7 min-w-0 items-center gap-1.5 rounded bg-sidebar-accent pe-1",
        drawer && "h-12 gap-3 rounded-md pe-2",
      )}
      style={{ paddingInlineStart: `${indent}px` }}
    >
      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center",
          drawer && "size-5",
        )}
      >
        <SidebarRowIcon
          icon={
            <ContentIcon
              value={icon}
              size={drawer ? 20 : 14}
              fallback={
                <IconFileText
                  className={cn(
                    "size-3.5 text-muted-foreground",
                    drawer && "size-5",
                  )}
                />
              }
            />
          }
        />
      </span>
      <input
        ref={inputRef}
        aria-label={label}
        defaultValue={initialTitle}
        maxLength={500}
        className={cn(
          "h-6 min-w-0 flex-1 rounded border border-input bg-background px-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
          drawer && "h-9 rounded-md px-2 text-base",
        )}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const value = event.currentTarget.value;
            settle(() => onCommit(value));
          } else if (event.key === "Escape") {
            event.preventDefault();
            settle(onCancel);
          }
        }}
        onBlur={(event) => {
          const value = event.currentTarget.value;
          settle(() => onCommit(value));
        }}
      />
    </div>
  );
}

export function databaseSidebarRows(groups: DatabaseBoardGroup[]) {
  return groups.flatMap((group) => group.items);
}

export interface DatabaseSidebarItemTreeNode {
  item: ContentDatabaseItem;
  children: DatabaseSidebarItemTreeNode[];
}

export function databaseSidebarRootItems(
  visibleItems: ContentDatabaseItem[],
  allItems: ContentDatabaseItem[],
) {
  const documentIds = new Set(allItems.map((item) => item.document.id));
  return visibleItems.filter((item) => {
    const parentId = item.document.parentId;
    if (!parentId) return true;
    return !documentIds.has(parentId);
  });
}

export function databaseSidebarRowIndent(
  depth: number,
  _hasChildren: boolean,
  drawer = false,
) {
  return depth * (drawer ? 20 : 18);
}

export function SidebarDepthGuides({ depth }: { depth: number }) {
  const drawer = useSidebarDrawer();
  if (depth <= 0) return null;
  return (
    <>
      {Array.from({ length: depth }, (_, level) => (
        <span
          key={level}
          aria-hidden="true"
          data-sidebar-depth-guide
          className="pointer-events-none absolute -top-px -bottom-px w-px bg-border"
          style={{
            insetInlineStart: `${databaseSidebarRowIndent(level, false, drawer) + (drawer ? 22 : 14)}px`,
          }}
        />
      ))}
    </>
  );
}

export function databaseSidebarItemTree(
  rootItems: ContentDatabaseItem[],
  allItems: ContentDatabaseItem[],
): DatabaseSidebarItemTreeNode[] {
  const childrenByParentId = new Map<string, ContentDatabaseItem[]>();
  for (const item of allItems) {
    const parentId = item.document.parentId;
    if (!parentId) continue;
    childrenByParentId.set(parentId, [
      ...(childrenByParentId.get(parentId) ?? []),
      item,
    ]);
  }
  const emitted = new Set<string>();
  const visit = (
    item: ContentDatabaseItem,
    ancestors: Set<string>,
  ): DatabaseSidebarItemTreeNode | null => {
    const documentId = item.document.id;
    if (emitted.has(documentId) || ancestors.has(documentId)) return null;
    emitted.add(documentId);
    const nextAncestors = new Set(ancestors).add(documentId);
    return {
      item,
      children: (childrenByParentId.get(documentId) ?? []).flatMap((child) => {
        const node = visit(child, nextAncestors);
        return node ? [node] : [];
      }),
    };
  };
  return rootItems.flatMap((item) => {
    const node = visit(item, new Set());
    return node ? [node] : [];
  });
}
