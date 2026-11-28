import { useCodeMode } from "@agent-native/core/client/agent-chat";
import {
  callAction,
  setClientAppState,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useActionQueryCanFetch } from "@agent-native/core/client/use-action";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { DevDatabaseLink } from "@agent-native/toolkit/app/db-admin";
import { ExtensionSlot } from "@agent-native/toolkit/app/extensions";
import { FeedbackButton } from "@agent-native/toolkit/app/feedback";
import { OrgSwitcher } from "@agent-native/toolkit/app/org";
import {
  AppSidebarFooter,
  AppSidebarHeader,
} from "@agent-native/toolkit/app/shared";
import type {
  ContentDatabaseItem,
  ContentDatabasePersonalViewOverrides,
  ContentDatabaseResponse,
  ContentSidebarViewOrder,
  Document,
} from "@shared/api";
import { CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION } from "@shared/api";
import {
  IconFolder,
  IconFolderOpen,
  IconArrowsSort,
  IconPlus,
  IconRestore,
  IconTrashX,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconChevronDown,
  IconChevronRight,
  IconTrash,
  IconGitBranch,
  IconSearch,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import {
  ContentFilesSidebarView,
  PagedContentFilesSidebarView,
  contentSidebarOrderedItems,
  type ActivePathDocument,
  type ContentFilesSidebarRenderReorder,
} from "@/components/editor/database/sidebar";
import { defaultDatabaseViewConfig } from "@/components/editor/database/view-config";
import {
  clearPageDraftJournal,
  listPageDraftJournal,
  liveDraftWriterIds,
  PageDraftJournalError,
  readPageDraftJournal,
  writePageDraftJournal,
  type PageDraftJournalEntry,
  type PageDraftJournalSnapshot,
} from "@/components/editor/page-draft-journal";
import { QueryErrorState } from "@/components/QueryErrorState";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { afterBodyPointerUnlock } from "@/components/ui/pointer-lock";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  contentFilesCollectionFilter,
  contentRowTargets,
  invalidateContentQueries,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
} from "@/hooks/use-content-action-mutation";
import {
  applyOptimisticItemToContentDatabase,
  contentDatabaseCreationRequest,
  contentDatabaseByIdQueryKey,
  contentDatabaseNavigationQueryFilter,
  isContentDatabaseUnavailable,
  useContentDatabaseById,
  useContentDatabasePersonalView,
  useUpdateContentDatabasePersonalView,
  useCreateContentDatabase,
  useDeleteContentDatabase,
  useRestoreContentDatabase,
  useTrashedContentDatabases,
} from "@/hooks/use-content-database";
import { useUpdateContentPersonalNavigation } from "@/hooks/use-content-personal-navigation";
import {
  shouldAutoEnsureContentSpaces,
  useContentSpaces,
  useEnsureContentSpaces,
  type ContentSpaceSummary,
} from "@/hooks/use-content-spaces";
import { isRestoreBusyError } from "@/hooks/use-content-trash";
import {
  useContentNavigationContext,
  useDocuments,
  useCreateDocument,
  useDeleteDocument,
  usePermanentlyDeleteDocument,
  useRestoreDocument,
  firstPinsToDraw,
  isOptimisticFavoriteItemId,
  optimisticFavoriteItemId,
  useFirstPins,
  useTrashedDocuments,
  useUpdateDocument,
  isDocumentUpdateConflict,
  isDocumentUpdatePreservationRequired,
  isDocumentUpdateSuperseded,
  type DocumentUpdateRequestWithCas,
  documentQueryFilter,
  removeCreatedDocumentNavigation,
  rollbackOptimisticCreatedDocument,
  restoreDeletedDocumentSnapshots,
  seedCreatedDocumentNavigation,
  startPageOpenDocumentReads,
} from "@/hooks/use-documents";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { usePendingTrash } from "@/hooks/use-pending-trash";
import { workspaceReferenceErrorMessage } from "@/lib/content-action-errors";
import { openContentCommandMenu } from "@/lib/content-command-menu";
import {
  getDesktopContentFiles,
  type DesktopContentFilesFolder,
} from "@/lib/desktop-content-files";
import { documentQueryKey } from "@/lib/document-query";
import {
  cachedFilesRootDocumentIds,
  cachedFilesSiblingDocumentIds,
  filesNavigationOrder,
  openFilesFolderIds,
} from "@/lib/files-navigation";
import {
  filesRootHintScope,
  prefetchPagedFilesRoot,
  readPagedFilesRootHint,
  rememberPagedFilesRoot,
} from "@/lib/files-root-hint";
import {
  consumeLiveLocalFolderActivation,
  liveLocalFolderSourceId,
  pendingLiveLocalFolderActivation,
  subscribeLiveLocalFolderActivation,
} from "@/lib/local-folder-live-sync";
import {
  clearDocumentCreationConfirmed,
  clearDocumentCreationPending,
  clearDocumentCreateIntent,
  markDocumentCreationConfirmed,
  markDocumentCreationPending,
  readDocumentCreateIntent,
  readDocumentCreateIntents,
  isDocumentCreateInFlight,
  shouldAutoRetryDocumentCreate,
  shouldCreateDocumentOptimistically,
  withDocumentCreateInFlight,
  writeDocumentCreateIntent,
  writeDocumentCreateIntentBestEffort,
  type DocumentCreateIntent,
  type DocumentCreateIntentScope,
} from "@/lib/optimistic-document";
import {
  keepParentRevealAsToggled,
  settleParentReveal,
  startParentReveal,
  type ParentReveals,
} from "@/lib/parent-reveals";
import {
  readSidebarLayoutHint,
  rememberSidebarLayout,
  withShownFilesBranch,
  type SidebarLayoutHint,
  type SidebarRowsHint,
} from "@/lib/sidebar-layout-hint";
import { startupAnchor } from "@/lib/startup-timing";
import { cn } from "@/lib/utils";

import {
  navigationAfterConfirmedDelete,
  remainingPageAfterDelete,
  stillOnPageOpenedForDelete,
} from "./document-sidebar-actions";
import {
  firstLocalSourceDocumentId,
  localSourceItemIdentity,
  projectLocalSourceHierarchy,
} from "./local-source-hierarchy";
import { PersonalSidebarSections } from "./PersonalSidebarSections";
import {
  contentSpaceActionArgs,
  contentSpaceAvailability,
  contentSpaceRouteReconciliation,
  contentSidebarSubsetReorder,
  contentSpaceForStoredSelection,
  createContentSidebarStateWriteQueue,
  createContentSpaceSelectionQueue,
  SELECTED_CONTENT_SPACE_STORAGE_KEY,
  selectContentSpace,
  toggleExpandedWorkspaceIds,
} from "./select-content-space";
import {
  SidebarDrawerList,
  SidebarListFrame,
  useSidebarDrawer,
} from "./sidebar-drawer";
import { type SidebarReorderLabels } from "./sidebar-reorder";
import { SidebarRowsSkeleton } from "./SidebarNavigationRow";
import { sidebarRowClassName } from "./SidebarNavigationRow";
import {
  SidebarPageActionsProvider,
  type SidebarPageActions,
} from "./SidebarRowActions";
import { useMovePageDialog } from "./use-move-page-dialog";
import {
  WorkspaceSourceMenu,
  type CreatedWorkspace,
} from "./WorkspaceSourceMenu";

function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

interface DocumentSidebarProps {
  activeDocumentId: string | null;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate?: () => void;
  onOpenSearch?: () => void;
  width?: number;
  onResize?: (width: number) => void;
  minWidth?: number;
  maxWidth?: number;
}

export function readCreateRecoveryDraft(
  read: () => PageDraftJournalEntry | null,
):
  | { kind: "readable"; entry: PageDraftJournalEntry | null }
  | { kind: "unreadable"; error: unknown } {
  try {
    return { kind: "readable", entry: read() };
  } catch (error) {
    return { kind: "unreadable", error };
  }
}

type DraftRead = () =>
  | PageDraftJournalEntry
  | null
  | Promise<PageDraftJournalEntry | null>;

export async function retryCreateAfterDraftRead<T>(
  read: DraftRead,
  create: () => Promise<T>,
): Promise<{ created: T; draft: PageDraftJournalEntry | null }> {
  // An unreadable journal stops the create before it starts.
  await read();
  const created = await create();
  return { created, draft: await read() };
}

/**
 * Re-sends a pending page's create only when the server doesn't have the page.
 * The tab that created it clears the intent before it frees the create lock,
 * but the next tab can still read the cleared intent: localStorage reaches
 * other tabs asynchronously, and nothing orders it with the lock hand-off.
 */
export function retryCreateAfterIntentWrite<T>(
  scope: DocumentCreateIntentScope,
  intent: DocumentCreateIntent,
  read: DraftRead,
  readCommitted: () => Promise<Document>,
  create: () => Promise<T>,
): Promise<{ created: Document | T; draft: PageDraftJournalEntry | null }> {
  writeDocumentCreateIntentBestEffort(scope, { ...intent, status: "pending" });
  return retryCreateAfterDraftRead(read, async () => {
    const resolution = await readDocumentBeforeCreateDiscard(readCommitted);
    return resolution.kind === "committed" ? resolution.document : create();
  });
}

/**
 * Reads the draft to replay into a page this tab creates for a pending intent.
 * An editor open in another tab saves its own draft, and replaying that draft
 * here would race its save, so its entries are skipped. Each read asks again
 * which editors are open: one can open while the page is being created.
 */
export function readReplayableDraft(
  scope: Parameters<typeof readPageDraftJournal>[0],
): () => Promise<PageDraftJournalEntry | null> {
  return async () => {
    let skipped = await liveDraftWriterIds();
    for (;;) {
      const entry = readPageDraftJournal(scope, skipped ?? undefined);
      if (!entry || !skipped) return entry;
      // An editor can open and write its first entry between the lock query
      // and the read, so the entry's writer is checked after reading it.
      const live = await liveDraftWriterIds();
      if (!live?.has(entry.scope.writerId)) return entry;
      skipped = new Set([...skipped, ...live]);
    }
  };
}

export async function readDocumentBeforeCreateDiscard(
  read: () => Promise<Document>,
): Promise<{ kind: "committed"; document: Document } | { kind: "missing" }> {
  try {
    return { kind: "committed", document: await read() };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      (error as { status?: unknown }).status === 404
    ) {
      return { kind: "missing" };
    }
    throw error;
  }
}

export function mergeCreatedDocumentWithDraft(
  created: Document,
  entry: PageDraftJournalEntry | null,
): Document {
  return entry
    ? {
        ...created,
        title: entry.snapshot.title,
        content: entry.snapshot.content,
      }
    : created;
}

export function prepareCreatedDraftReplay(
  created: Document,
  entry: PageDraftJournalEntry,
): {
  snapshot: PageDraftJournalSnapshot;
  request: DocumentUpdateRequestWithCas;
} | null {
  const snapshot = entry.snapshot;
  if (snapshot.title === created.title && snapshot.content === created.content)
    return null;

  const baseMatchesCreated =
    snapshot.baseTitle === created.title &&
    snapshot.baseContent === created.content;
  const baseUpdatedAt = baseMatchesCreated
    ? (created.updatedAt ?? null)
    : snapshot.baseUpdatedAt;
  const baseRevision = baseMatchesCreated
    ? created.revision
    : snapshot.baseRevision;
  if (!baseUpdatedAt && !baseRevision) throw new Error();

  const saveAttemptId = snapshot.saveAttemptId ?? crypto.randomUUID();
  const replaySnapshot: PageDraftJournalSnapshot = {
    ...snapshot,
    ...(baseMatchesCreated
      ? {
          baseUpdatedAt,
          baseRevision,
          ...(snapshot.authoredBaseRevision &&
          snapshot.authoredBaseContent !== undefined &&
          snapshot.authoredCandidateContent === snapshot.content
            ? {}
            : baseRevision && snapshot.content !== created.content
              ? {
                  authoredBaseRevision: baseRevision,
                  authoredBaseContent: created.content,
                  authoredCandidateContent: snapshot.content,
                }
              : {}),
        }
      : {}),
    saveAttemptId,
  };
  const replayBaseTitle = baseMatchesCreated
    ? created.title
    : snapshot.baseTitle;
  const replayBaseContent = baseMatchesCreated
    ? created.content
    : snapshot.baseContent;
  const hasAuthoredIntent =
    snapshot.content !== replayBaseContent &&
    (replaySnapshot.authoredBaseRevision !== undefined ||
      replaySnapshot.authoredBaseContent !== undefined);

  return {
    snapshot: replaySnapshot,
    request: {
      id: created.id,
      title: snapshot.title,
      content: snapshot.content,
      baseTitle: replayBaseTitle,
      ...(baseUpdatedAt
        ? { baseUpdatedAt, loadedUpdatedAt: baseUpdatedAt }
        : {}),
      ...(baseRevision ? { baseRevision } : {}),
      loadedContentWasEmpty: replayBaseContent === "",
      editorSessionId: entry.scope.writerId,
      editorEditGeneration: snapshot.editGeneration,
      browserSaveAttemptId: saveAttemptId,
      editorSnapshotTitle: snapshot.title,
      editorSnapshotContent: snapshot.content,
      ...(hasAuthoredIntent && replaySnapshot.authoredBaseRevision
        ? {
            authoredBaseRevision: replaySnapshot.authoredBaseRevision,
            authoredBaseContent: replaySnapshot.authoredBaseContent,
            authoredCandidateContent: replaySnapshot.authoredCandidateContent,
          }
        : {}),
    },
  };
}

function openCommandMenuFrom(trigger: HTMLButtonElement | null) {
  openContentCommandMenu(trigger ?? undefined);
}

const LIST_DOCUMENTS_QUERY_KEY = [
  "action",
  "list-documents",
  undefined,
] as const;

function withDocumentsCacheShape(old: unknown, documents: Document[]) {
  if (Array.isArray(old)) return documents;
  return {
    ...(old && typeof old === "object" ? old : {}),
    documents,
  };
}

function compareDocumentsByPosition(a: Document, b: Document) {
  return (
    a.position - b.position ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  );
}

function collectDocumentSubtreeIds(documents: Document[], rootId: string) {
  const deletedIds = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (deletedIds.has(id)) continue;
    deletedIds.add(id);
    for (const doc of documents) {
      if (doc.parentId === id) queue.push(doc.id);
    }
  }
  return deletedIds;
}

type SidebarSectionId =
  | "favorites"
  | "local-files"
  | "shared-copies"
  | "private"
  | "organization"
  | "trash";

type CollapsedSectionsState = Record<SidebarSectionId, boolean>;

const SIDEBAR_SECTION_COLLAPSE_STORAGE_KEY =
  "content-sidebar-collapsed-sections";
const TRASH_COLLAPSED_DEFAULT_MIGRATION_KEY =
  "content-sidebar-trash-collapsed-default-v2";
const CONTENT_SIDEBAR_STATE_VERSION = 2 as const;

interface ContentSidebarStateSnapshot {
  version: typeof CONTENT_SIDEBAR_STATE_VERSION;
  spaceId?: string;
  expandedWorkspaceIds?: string[];
  expandedDocumentIds?: string[];
}
const DEFAULT_COLLAPSED_SECTIONS: CollapsedSectionsState = {
  favorites: false,
  "local-files": false,
  "shared-copies": false,
  private: false,
  organization: false,
  trash: true,
};

function normalizeCollapsedSections(
  value: Partial<Record<SidebarSectionId, boolean>> | null | undefined,
): CollapsedSectionsState {
  return {
    favorites: value?.favorites ?? false,
    "local-files": value?.["local-files"] ?? false,
    "shared-copies": value?.["shared-copies"] ?? false,
    private: value?.private ?? false,
    organization: value?.organization ?? false,
    trash: value?.trash ?? true,
  };
}

interface RemoveLocalFileSourceResult {
  success: boolean;
  deleted: number;
}

/**
 * Pinned's list while the first pin creates the Favorites collection: just
 * the pinned pages, newest first, with the default view.
 */
function firstPinsCollection(documents: Document[]): ContentDatabaseResponse {
  const now = new Date().toISOString();
  return {
    database: {
      id: "",
      documentId: "",
      title: "",
      systemRole: "favorites",
      viewConfig: defaultDatabaseViewConfig(),
      createdAt: now,
      updatedAt: now,
    },
    properties: [],
    source: null,
    items: documents.map((document, index) => ({
      id: optimisticFavoriteItemId(document.id),
      databaseId: "",
      position: index - documents.length,
      properties: [],
      document,
    })),
  };
}

function personalSidebarOrderForDatabase(
  data: ContentDatabaseResponse | undefined,
  overrides: ContentDatabasePersonalViewOverrides | null | undefined,
) {
  const savedActiveViewId =
    data?.database.viewConfig.activeViewId ??
    data?.database.viewConfig.views[0]?.id ??
    "default";
  const activeViewId =
    overrides?.activeViewId &&
    data?.database.viewConfig.views.some(
      (view) => view.id === overrides.activeViewId,
    )
      ? overrides.activeViewId
      : savedActiveViewId;
  const saved = overrides?.views.find((view) => view.id === activeViewId);
  return {
    activeViewId,
    order: saved?.sidebarOrder ?? {
      mode: "custom" as const,
      itemIds: data?.items.map((item) => item.id) ?? [],
    },
  };
}

function withPersonalSidebarOrder(
  data: ContentDatabaseResponse | undefined,
  overrides: ContentDatabasePersonalViewOverrides | null | undefined,
  activeViewId: string,
  order: ContentSidebarViewOrder,
): ContentDatabasePersonalViewOverrides {
  const savedView = data?.database.viewConfig.views.find(
    (view) => view.id === activeViewId,
  );
  const existingView = overrides?.views.find(
    (view) => view.id === activeViewId,
  );
  const nextView = {
    id: activeViewId,
    sorts: existingView?.sorts ?? savedView?.sorts ?? [],
    filters: existingView?.filters ?? savedView?.filters ?? [],
    filterMode:
      existingView?.filterMode ?? savedView?.filterMode ?? ("and" as const),
    sidebarOrder: order,
  };
  return {
    version: CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION,
    activeViewId,
    views: [
      ...(overrides?.views ?? []).filter((view) => view.id !== activeViewId),
      nextView,
    ],
  };
}

const INITIAL_EXPANDED_WORKSPACE_READ_DELAY_MS = 250;
const DATABASE_PAGE_READY_FALLBACK_MS = 15_000;
const DATABASE_ROWS_VISIBLE_EVENT = "content-database-rows-visible";

function useDeferredFilesDatabaseId(
  databaseId: string,
  expanded: boolean,
  deferUntilDocumentId: string | null,
) {
  const previouslyExpanded = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const wasExpanded = previouslyExpanded.current;
    previouslyExpanded.current = expanded;
    if (!expanded) {
      setReady(false);
      return;
    }
    if (!wasExpanded) {
      setReady(true);
      return;
    }

    if (deferUntilDocumentId) {
      if (
        window.document.documentElement.dataset
          .contentDatabaseRowsVisibleDocumentId === deferUntilDocumentId
      ) {
        setReady(true);
        return;
      }
      setReady(false);
      const handleRowsVisible = (event: Event) => {
        if (
          (event as CustomEvent<{ documentId?: string }>).detail?.documentId ===
          deferUntilDocumentId
        ) {
          setReady(true);
        }
      };
      window.addEventListener(DATABASE_ROWS_VISIBLE_EVENT, handleRowsVisible);
      const fallback = window.setTimeout(
        () => setReady(true),
        DATABASE_PAGE_READY_FALLBACK_MS,
      );
      return () => {
        window.removeEventListener(
          DATABASE_ROWS_VISIBLE_EVENT,
          handleRowsVisible,
        );
        window.clearTimeout(fallback);
      };
    }

    setReady(false);
    const timeout = window.setTimeout(
      () => setReady(true),
      INITIAL_EXPANDED_WORKSPACE_READ_DELAY_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [databaseId, deferUntilDocumentId, expanded]);

  return { databaseId: expanded ? databaseId : null, enabled: ready };
}

function WorkspaceSidebarItem({
  space,
  selected,
  expanded,
  localFileMode,
  deferInitialReadUntilDocumentId,
  reorder,
  createDocumentPending,
  createDatabasePending,
  activeDocumentId,
  expandedDocumentIds,
  documentMetadata,
  activePathDocuments,
  onDocumentExpandedChange,
  onActivate,
  onToggleExpanded,
  onCreatePageInSpace,
  onCreateDatabaseInSpace,
  onCreateChildPage,
  onCreateChildDatabase,
  onDeleteItem,
  onToggleFavorite,
  compact = false,
  filesPlaceholder,
  onFilesRootShown,
  filesBranchPlaceholders,
  onFilesBranchShown,
}: {
  space: ContentSpaceSummary;
  selected: boolean;
  expanded: boolean;
  localFileMode: boolean;
  deferInitialReadUntilDocumentId: string | null;
  reorder?: ContentFilesSidebarRenderReorder;
  createDocumentPending: boolean;
  createDatabasePending: boolean;
  activeDocumentId: string | null;
  expandedDocumentIds: ReadonlySet<string>;
  documentMetadata: ReadonlyMap<string, Document>;
  activePathDocuments: readonly ActivePathDocument[];
  onDocumentExpandedChange: (documentId: string, expanded: boolean) => void;
  onActivate: (space: ContentSpaceSummary, documentId?: string) => void;
  onToggleExpanded: () => void;
  onCreatePageInSpace: (space: ContentSpaceSummary) => void;
  onCreateDatabaseInSpace: (space: ContentSpaceSummary) => void;
  onCreateChildPage: (
    space: ContentSpaceSummary,
    item: ContentDatabaseItem,
  ) => void;
  onCreateChildDatabase: (
    space: ContentSpaceSummary,
    item: ContentDatabaseItem,
  ) => void;
  onDeleteItem: (item: ContentDatabaseItem) => void;
  onToggleFavorite: (item: ContentDatabaseItem) => void;
  compact?: boolean;
  filesPlaceholder?: SidebarRowsHint;
  onFilesRootShown?: (shown: SidebarRowsHint) => void;
  filesBranchPlaceholders?: Readonly<Record<string, SidebarRowsHint>>;
  onFilesBranchShown?: (documentId: string, shown: SidebarRowsHint) => void;
}) {
  const t = useT();
  const [localWorkingCopies, setLocalWorkingCopies] = useState<
    DesktopContentFilesFolder[]
  >([]);
  const [selectedWorkingCopyId, setSelectedWorkingCopyId] = useState<
    string | null
  >(null);
  useEffect(() => {
    const desktop = getDesktopContentFiles();
    if (!desktop) return;
    let active = true;
    const refresh = async (preferFolderId?: string) => {
      const result = await desktop.getFolder(
        preferFolderId ? { folderId: preferFolderId } : undefined,
      );
      if (!active || !result.ok) return;
      const folders = result.folders ?? [result.folder];
      const main = folders.find((folder) => folder.kind !== "temporary");
      const repositoryId = main?.repository?.localId;
      const related = repositoryId
        ? folders.filter(
            (folder) => folder.repository?.localId === repositoryId,
          )
        : folders;
      setLocalWorkingCopies(related);
      setSelectedWorkingCopyId((current) =>
        preferFolderId && related.some((folder) => folder.id === preferFolderId)
          ? preferFolderId
          : current && related.some((folder) => folder.id === current)
            ? current
            : (main?.id ?? related[0]?.id ?? null),
      );
      if (
        preferFolderId &&
        related.some((folder) => folder.id === preferFolderId)
      ) {
        consumeLiveLocalFolderActivation(preferFolderId);
      }
    };
    void refresh(pendingLiveLocalFolderActivation() ?? undefined);
    const remove = desktop.onChange?.((event) => {
      void refresh(event.reason === "attached" ? event.folderId : undefined);
    });
    const removeActivation = subscribeLiveLocalFolderActivation((folderId) => {
      void refresh(folderId);
    });
    return () => {
      active = false;
      remove?.();
      removeActivation();
    };
  }, []);
  const deferredFilesDatabase = useDeferredFilesDatabaseId(
    space.filesDatabaseId,
    expanded,
    deferInitialReadUntilDocumentId,
  );
  // The paged tree draws cloud Files; only local-source matching needs rows.
  const needsFilesRows = localFileMode || localWorkingCopies.length > 0;
  const filesDatabase = useContentDatabaseById(
    deferredFilesDatabase.databaseId,
    {
      enabled: deferredFilesDatabase.enabled,
      systemRole: "files",
      ...(needsFilesRows ? {} : { limit: 0 }),
    },
  );
  const filesDatabaseData = isContentDatabaseUnavailable(filesDatabase.data)
    ? undefined
    : filesDatabase.data;
  const workspaceSourceIds = new Set(
    filesDatabaseData?.items.flatMap((item) => {
      const identity = localSourceItemIdentity(item);
      return identity ? [identity] : [];
    }) ?? [],
  );
  const workspaceRootPaths = new Set(
    filesDatabaseData?.items.flatMap((item) => {
      const rootPath = item.document.source?.rootPath;
      return rootPath ? [rootPath] : [];
    }) ?? [],
  );
  const relatedWorkingCopies = localWorkingCopies.filter((folder) => {
    const sourceId = folder.id ? liveLocalFolderSourceId(folder.id) : null;
    const rootPath =
      folder.kind === "temporary"
        ? folder.name
        : (folder.sourcePrefix ?? folder.name);
    return (
      (typeof sourceId === "string" && workspaceSourceIds.has(sourceId)) ||
      workspaceRootPaths.has(folder.id ?? rootPath) ||
      workspaceRootPaths.has(rootPath)
    );
  });
  const selectedWorkingCopy =
    relatedWorkingCopies.find(
      (folder) => folder.id === selectedWorkingCopyId,
    ) ??
    relatedWorkingCopies.find((folder) => folder.kind !== "temporary") ??
    relatedWorkingCopies[0];
  const selectedSourceRoot = selectedWorkingCopy
    ? (selectedWorkingCopy.id ??
      (selectedWorkingCopy.kind === "temporary"
        ? selectedWorkingCopy.name
        : (selectedWorkingCopy.sourcePrefix ?? selectedWorkingCopy.name)))
    : undefined;
  const selectedSourceId = selectedWorkingCopy?.id
    ? liveLocalFolderSourceId(selectedWorkingCopy.id)
    : undefined;
  const workingCopySourceIds = new Set(
    relatedWorkingCopies.flatMap((folder) => {
      const sourceId = folder.id ? liveLocalFolderSourceId(folder.id) : null;
      return sourceId ? [sourceId] : [];
    }),
  );
  const hasRelatedLocalFiles = filesDatabaseData?.items.some(
    (item) =>
      item.document.source?.mode === "local-files" &&
      (workingCopySourceIds.has(localSourceItemIdentity(item) ?? "") ||
        relatedWorkingCopies.some(
          (folder) =>
            item.document.source?.rootPath ===
            (folder.id ??
              (folder.kind === "temporary"
                ? folder.name
                : (folder.sourcePrefix ?? folder.name))),
        )),
  );
  const visibleFilesDatabaseData = filesDatabaseData
    ? {
        ...filesDatabaseData,
        items: projectLocalSourceHierarchy(filesDatabaseData.items, {
          sourceId: selectedSourceId,
          rootPath: selectedSourceRoot,
        }),
      }
    : undefined;
  const openedWorkingCopyIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      selectedWorkingCopy?.kind !== "temporary" ||
      !selectedWorkingCopy.id ||
      openedWorkingCopyIdRef.current === selectedWorkingCopy.id
    ) {
      return;
    }
    const firstDocumentId = firstLocalSourceDocumentId(
      visibleFilesDatabaseData?.items ?? [],
    );
    if (!firstDocumentId) return;
    openedWorkingCopyIdRef.current = selectedWorkingCopy.id;
    onActivate(space, firstDocumentId);
  }, [onActivate, selectedWorkingCopy, space, visibleFilesDatabaseData]);
  const resolvedFilesDatabaseId = localFileMode
    ? (filesDatabaseData?.database.id ?? null)
    : space.filesDatabaseId;
  const filesPersonalView = useContentDatabasePersonalView(
    resolvedFilesDatabaseId,
  );
  const updateFilesPersonalView = useUpdateContentDatabasePersonalView(
    resolvedFilesDatabaseId,
  );
  const failed = filesDatabase.isError || filesPersonalView.isError;
  const pagedOverrides = filesPersonalView.data?.overrides;
  const { activeViewId, order: sidebarOrder } = localFileMode
    ? personalSidebarOrderForDatabase(filesDatabaseData, pagedOverrides)
    : filesNavigationOrder(pagedOverrides);
  const queryClient = useQueryClient();
  const { session } = useSession();
  const filesRootScope = filesRootHintScope(session?.email, session?.orgId);
  const filesRootConfirmed = !localFileMode && expanded;
  useEffect(() => {
    if (!filesRootScope || !filesRootConfirmed) return;
    rememberPagedFilesRoot(filesRootScope, {
      databaseId: space.filesDatabaseId,
    });
  }, [filesRootConfirmed, filesRootScope, space.filesDatabaseId]);
  const reorderLabels: SidebarReorderLabels = {
    drag: (label) => t("sidebar.dragToReorder", { label }),
    moveUp: t("sidebar.moveUp"),
    moveDown: t("sidebar.moveDown"),
    moveTo: t("sidebar.moveToPosition"),
    moveToPosition: (position) => t("sidebar.positionNumber", { position }),
  };
  const sidebarOrderModeLabels = {
    custom: t("sidebar.orderMode.custom"),
    last_edited: t("sidebar.orderMode.last_edited"),
    name: t("sidebar.orderMode.name"),
    created: t("sidebar.orderMode.created"),
  };

  function updateSidebarOrder(order: ContentSidebarViewOrder) {
    updateFilesPersonalView.mutate(
      {
        databaseId: space.filesDatabaseId,
        overrides: withPersonalSidebarOrder(
          filesDatabaseData,
          filesPersonalView.data?.overrides,
          activeViewId,
          order,
        ),
      },
      {
        onError: (error) => {
          toast.error(t("sidebar.failedSaveOrder"), {
            description:
              error instanceof Error ? error.message : t("empty.genericError"),
          });
        },
      },
    );
  }

  return (
    <div className="min-w-0">
      {!compact && (
        <div
          className={cn(
            "group/workspace-header flex h-7 w-full min-w-0 items-center rounded-md",
            selected
              ? "text-foreground"
              : "text-muted-foreground hover:bg-accent/40 hover:text-foreground",
          )}
        >
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={
              expanded
                ? t("sidebar.collapseItem", { title: space.name })
                : t("sidebar.expandItem", { title: space.name })
            }
            className="group/workspace-toggle relative flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-background/60"
            onClick={onToggleExpanded}
          >
            <span className="group-hover/workspace-header:opacity-0 group-focus-within/workspace-header:opacity-0 group-focus-visible/workspace-toggle:opacity-0">
              {expanded ? (
                <IconFolderOpen size={14} />
              ) : (
                <IconFolder size={14} />
              )}
            </span>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/workspace-header:opacity-100 group-focus-within/workspace-header:opacity-100 group-focus-visible/workspace-toggle:opacity-100">
              {expanded ? (
                <IconChevronDown size={14} />
              ) : (
                <IconChevronRight size={14} />
              )}
            </span>
          </button>
          <Link
            to={`/page/${space.filesDocumentId}`}
            {...reorder?.controls.attributes}
            {...reorder?.controls.listeners}
            data-sidebar-reorder-item-id={reorder?.controls.itemId}
            role="link"
            className={cn(
              "flex h-7 min-w-0 flex-1 items-center pe-2 text-start text-[10px] font-semibold uppercase leading-none tracking-wider",
              reorder && "touch-none cursor-pointer select-none",
              reorder?.controls.isDragging && "cursor-grabbing",
            )}
            onClick={(event) => {
              if (
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey
              ) {
                event.preventDefault();
                onActivate(space);
              }
            }}
          >
            <span className="min-w-0 flex-1 truncate">{space.name}</span>
          </Link>
          {expanded ? (
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground disabled:opacity-50"
                      aria-label={t("sidebar.orderButton", {
                        order: sidebarOrderModeLabels[sidebarOrder.mode],
                      })}
                      disabled={
                        filesDatabase.isLoading ||
                        filesPersonalView.isLoading ||
                        updateFilesPersonalView.isPending
                      }
                    >
                      <IconArrowsSort size={14} />
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>
                  {t("sidebar.orderButton", {
                    order: sidebarOrderModeLabels[sidebarOrder.mode],
                  })}
                </TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                  value={sidebarOrder.mode}
                  onValueChange={(value) =>
                    updateSidebarOrder({
                      ...sidebarOrder,
                      mode: value as ContentSidebarViewOrder["mode"],
                    })
                  }
                >
                  {(
                    Object.keys(
                      sidebarOrderModeLabels,
                    ) as ContentSidebarViewOrder["mode"][]
                  ).map((mode) => (
                    <DropdownMenuRadioItem key={mode} value={mode}>
                      {sidebarOrderModeLabels[mode]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background/60 hover:text-foreground disabled:opacity-50"
                disabled={createDocumentPending || createDatabasePending}
                aria-label={`${t("sidebar.new")} — ${space.name}`}
              >
                <IconPlus size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => onCreatePageInSpace(space)}>
                {t("sidebar.page")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onCreateDatabaseInSpace(space)}>
                {t("sidebar.collection")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
      {expanded ? (
        <div className={cn("min-w-0 pb-1", !compact && "ps-4")}>
          {relatedWorkingCopies.some((folder) => folder.kind === "temporary") &&
          selectedWorkingCopy &&
          hasRelatedLocalFiles ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="mb-1 flex min-h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-start text-xs hover:bg-accent/40"
                  title={selectedWorkingCopy.updatedAt}
                  data-working-copy-switcher
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {selectedWorkingCopy.kind === "temporary"
                        ? selectedWorkingCopy.name
                        : t("localFiles.mainFolder")}
                    </span>
                    {selectedWorkingCopy.repository?.branch ||
                    selectedWorkingCopy.repository?.commit ? (
                      <span className="flex items-center gap-1 truncate font-mono text-[10px] text-muted-foreground">
                        <IconGitBranch size={11} />
                        {selectedWorkingCopy.repository.branch ??
                          selectedWorkingCopy.repository.commit?.slice(0, 8)}
                      </span>
                    ) : null}
                  </span>
                  <IconChevronDown size={13} className="shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                {relatedWorkingCopies.map((folder) => (
                  <DropdownMenuItem
                    key={folder.id}
                    onSelect={() => setSelectedWorkingCopyId(folder.id ?? null)}
                    title={folder.updatedAt}
                  >
                    <span className="min-w-0">
                      <span className="block truncate">
                        {folder.kind === "temporary"
                          ? folder.name
                          : t("localFiles.mainFolder")}
                      </span>
                      {folder.repository?.branch ||
                      folder.repository?.commit ? (
                        <span className="flex items-center gap-1 truncate font-mono text-[10px] text-muted-foreground">
                          {folder.repository.branch ??
                            folder.repository.commit?.slice(0, 8)}
                        </span>
                      ) : null}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {failed ? (
            <QueryErrorState
              compact
              onRetry={() => {
                void filesDatabase.refetch();
                void filesPersonalView.refetch();
              }}
              retrying={
                filesDatabase.isFetching || filesPersonalView.isFetching
              }
            />
          ) : localFileMode ? (
            <ContentFilesSidebarView
              data={visibleFilesDatabaseData}
              overrides={filesPersonalView.data?.overrides}
              isLoading={filesDatabase.isLoading || filesPersonalView.isLoading}
              activeDocumentId={activeDocumentId}
              expandedDocumentIds={expandedDocumentIds}
              onDocumentExpandedChange={onDocumentExpandedChange}
              onSelectView={(viewId) => {
                const current = filesPersonalView.data?.overrides;
                updateFilesPersonalView.mutate(
                  {
                    databaseId: space.filesDatabaseId,
                    overrides: {
                      version:
                        current?.version ??
                        CONTENT_DATABASE_PERSONAL_VIEW_OVERRIDES_VERSION,
                      activeViewId: viewId,
                      views: current?.views ?? [],
                    },
                  },
                  { onError: (error) => reportWriteFailure(error) },
                );
              }}
              sidebarOrder={sidebarOrder}
              manualReorder={
                updateFilesPersonalView.isPending
                  ? undefined
                  : {
                      labels: reorderLabels,
                      onReorder: (itemIds) =>
                        updateSidebarOrder({ ...sidebarOrder, itemIds }),
                    }
              }
              onOpenItem={(item: ContentDatabaseItem) => {
                if (selected) return false;
                onActivate(space, item.document.id);
                return true;
              }}
              onCreateChildPage={(item) => onCreateChildPage(space, item)}
              onCreateChildDatabase={(item) =>
                onCreateChildDatabase(space, item)
              }
              onDeleteItem={onDeleteItem}
              onToggleFavorite={onToggleFavorite}
              scroll={false}
              labels={{
                noMatchesLabel: t("database.noRowsMatchThisView"),
                clearLabel: t("database.clearSearchAndFilters"),
                navigationLabel: `${space.name} ${t("sidebar.files")}`,
                untitledLabel: t("sidebar.untitled"),
              }}
            />
          ) : (
            <PagedContentFilesSidebarView
              databaseId={space.filesDatabaseId}
              activeDocumentId={activeDocumentId}
              expandedDocumentIds={expandedDocumentIds}
              onDocumentExpandedChange={onDocumentExpandedChange}
              documentMetadata={documentMetadata}
              activePathDocuments={activePathDocuments.filter(
                (document) => document.id !== space.filesDocumentId,
              )}
              onOpenItem={(item) => {
                if (selected) {
                  // The link opens the page; its reads start with the click
                  // rather than after the route renders.
                  startPageOpenDocumentReads(queryClient, item.document.id);
                  return false;
                }
                onActivate(space, item.document.id);
                return true;
              }}
              onCreateChildPage={(item) => onCreateChildPage(space, item)}
              onCreateChildDatabase={(item) =>
                onCreateChildDatabase(space, item)
              }
              onDeleteItem={onDeleteItem}
              onToggleFavorite={onToggleFavorite}
              navigationLabel={`${space.name} ${t("sidebar.files")}`}
              untitledLabel={t("sidebar.untitled")}
              rootPlaceholder={filesPlaceholder}
              onRootPageShown={onFilesRootShown}
              branchPlaceholders={filesBranchPlaceholders}
              onBranchShown={onFilesBranchShown}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

export function DocumentSidebar({
  activeDocumentId,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  onOpenSearch,
  width,
  onResize,
  minWidth,
  maxWidth,
}: DocumentSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const queryClient = useQueryClient();
  const t = useT();
  const drawer = useSidebarDrawer();
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const handleOpenSearch = useCallback(() => {
    if (onOpenSearch) {
      onOpenSearch();
      return;
    }
    openCommandMenuFrom(searchTriggerRef.current);
  }, [onOpenSearch]);
  const sidebarReorderLabels = useMemo<SidebarReorderLabels>(
    () => ({
      drag: (label) => t("sidebar.dragToReorder", { label }),
      moveUp: t("sidebar.moveUp"),
      moveDown: t("sidebar.moveDown"),
      moveTo: t("sidebar.moveToPosition"),
      moveToPosition: (position) => t("sidebar.positionNumber", { position }),
    }),
    [t],
  );
  const contentSpacesQuery = useContentSpaces();
  const { session } = useSession();
  const filesRootScope = filesRootHintScope(session?.email, session?.orgId);
  const canPrefetchFilesRoot = useActionQueryCanFetch();
  useEffect(() => {
    if (!filesRootScope || !canPrefetchFilesRoot) return;
    const root = readPagedFilesRootHint(filesRootScope);
    if (!root) return;
    const { branches } = readSidebarLayoutHint(filesRootScope, null);
    prefetchPagedFilesRoot(queryClient, root, Object.keys(branches ?? {}));
  }, [canPrefetchFilesRoot, filesRootScope, queryClient]);
  const localFileMode = contentSpacesQuery.data?.sourceMode === "local-files";
  const documentsQuery = useDocuments({ enabled: localFileMode });
  const { data: documents = [] } = documentsQuery;
  const createDocument = useCreateDocument();
  const createDocumentAsync = createDocument.mutateAsync;
  const createDatabase = useCreateContentDatabase(null, {
    skipListDocumentsInvalidation: true,
  });
  const deleteContentDatabase = useDeleteContentDatabase();
  const deleteDocument = useDeleteDocument();
  const permanentlyDeleteDocument = usePermanentlyDeleteDocument();

  const restoreDocument = useRestoreDocument();
  const restoreContentDatabase = useRestoreContentDatabase();
  const { isCodeMode } = useCodeMode();
  const updateDocument = useUpdateDocument();
  const updateDocumentAsync = updateDocument.mutateAsync;
  const ensureContentSpaces = useEnsureContentSpaces();
  const workspaceSelectionQueueRef = useRef(createContentSpaceSelectionQueue());
  const lastSyncedSpaceIdRef = useRef<string | null>(null);
  const explicitSpaceSelectionRef = useRef<string | null>(null);
  const contentSpaces = contentSpacesQuery.data?.spaces ?? [];
  const [storedSpaceId, setStoredSpaceId] = useLocalStorage<string | null>(
    SELECTED_CONTENT_SPACE_STORAGE_KEY,
    null,
    { syncAcrossTabs: false },
  );
  const selectedSpace = contentSpaceForStoredSelection({
    spaces: contentSpaces,
    storedSpaceId,
  });
  const selectedSpaceId = selectedSpace?.id ?? null;
  // Read once per space: the hint sizes this load's placeholders, and what
  // this load draws is remembered for the next one.
  const sidebarLayoutHint = useMemo(
    () => readSidebarLayoutHint(filesRootScope, selectedSpaceId),
    [filesRootScope, selectedSpaceId],
  );
  const rememberLayout = useCallback(
    (shown: SidebarLayoutHint) =>
      rememberSidebarLayout(filesRootScope, selectedSpaceId, shown),
    [filesRootScope, selectedSpaceId],
  );
  const rememberFilesRoot = useCallback(
    (files: SidebarRowsHint) => rememberLayout({ files }),
    [rememberLayout],
  );
  const favoritesDatabaseId =
    contentSpacesQuery.data?.favoritesDatabaseId ?? null;
  const favoritesDatabase = useContentDatabaseById(favoritesDatabaseId, {
    limit: 50,
    contentSpaceId: selectedSpace?.id,
  });
  const favoritesPersonalView =
    useContentDatabasePersonalView(favoritesDatabaseId);
  const favoritesData = isContentDatabaseUnavailable(favoritesDatabase.data)
    ? undefined
    : favoritesDatabase.data;
  // A first pin shows at once, before the Favorites collection it creates
  // has loaded, and stays ahead of a Favorites read from before its answer.
  const firstPins = useFirstPins(selectedSpace?.id);
  const pinnedData = useMemo(() => {
    const drawn = firstPinsToDraw(
      firstPins,
      favoritesData,
      favoritesDatabase.dataUpdatedAt,
    );
    if (drawn.length === 0) return favoritesData;
    const pins = firstPinsCollection(drawn);
    return favoritesData
      ? { ...favoritesData, items: [...pins.items, ...favoritesData.items] }
      : pins;
  }, [favoritesData, favoritesDatabase.dataUpdatedAt, firstPins]);
  const firstPinsOnly = !favoritesData && pinnedData !== undefined;
  // A page or collection on its way to Trash leaves Favorites with the click.
  const pendingTrash = usePendingTrash();
  const favoriteItems = useMemo(
    () =>
      (pinnedData?.items ?? []).filter(
        (item) =>
          !pendingTrash.documentIds.has(item.document.id) &&
          !(
            item.document.database &&
            pendingTrash.databaseIds.has(item.document.database.id)
          ),
      ),
    [pinnedData?.items, pendingTrash],
  );
  const updateFavoritesPersonalView = useUpdateContentPersonalNavigation(
    favoritesDatabaseId,
    favoritesData?.database.viewConfig.views,
  );
  const favoritesOrder = personalSidebarOrderForDatabase(
    favoritesData,
    favoritesPersonalView.data?.overrides,
  );
  const attemptedSpaceReconciliationKeyRef = useRef<string | null>(null);
  const spaceReconciliationRetryTimerRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);
  const [spaceReconciliationRetryNonce, setSpaceReconciliationRetryNonce] =
    useState(0);
  useEffect(
    () => () => {
      if (spaceReconciliationRetryTimerRef.current) {
        clearTimeout(spaceReconciliationRetryTimerRef.current);
      }
    },
    [],
  );
  useEffect(() => {
    const reconciliationNeeded =
      contentSpacesQuery.data?.needsReconciliation ?? false;
    if (contentSpacesQuery.isSuccess && !reconciliationNeeded) {
      attemptedSpaceReconciliationKeyRef.current = null;
    }
    const reconciliationKey = contentSpacesQuery.data?.reconciliationKey ?? "";
    if (
      shouldAutoEnsureContentSpaces({
        querySucceeded: contentSpacesQuery.isSuccess,
        reconciliationNeeded,
        reconciliationKey,
        attemptedReconciliationKey: attemptedSpaceReconciliationKeyRef.current,
        provisioningPending: ensureContentSpaces.isPending,
      })
    ) {
      attemptedSpaceReconciliationKeyRef.current = reconciliationKey;
      ensureContentSpaces.mutate(
        {},
        {
          onError: () => {
            if (spaceReconciliationRetryTimerRef.current) return;
            spaceReconciliationRetryTimerRef.current = setTimeout(() => {
              attemptedSpaceReconciliationKeyRef.current = null;
              spaceReconciliationRetryTimerRef.current = null;
              setSpaceReconciliationRetryNonce((nonce) => nonce + 1);
            }, 5_000);
          },
        },
      );
    }
  }, [
    contentSpacesQuery.data?.needsReconciliation,
    contentSpacesQuery.data?.reconciliationKey,
    contentSpacesQuery.isSuccess,
    ensureContentSpaces,
    ensureContentSpaces.isPending,
    spaceReconciliationRetryNonce,
  ]);
  const sidebarStateArgs = contentSpaceActionArgs(selectedSpace?.id);
  const sidebarStateQuery = useActionQuery(
    "get-content-sidebar-state",
    sidebarStateArgs,
    { enabled: Boolean(sidebarStateArgs) },
  );
  const updateSidebarState = useActionMutation<
    unknown,
    ContentSidebarStateSnapshot
  >("update-content-sidebar-state", {
    skipActionQueryInvalidation: true,
    onSuccess: (data, snapshot) => {
      queryClient.setQueryData(
        [
          "action",
          "get-content-sidebar-state",
          contentSpaceActionArgs(snapshot.spaceId),
        ],
        data,
      );
    },
  });
  const updateSidebarStateRef = useRef(updateSidebarState);
  updateSidebarStateRef.current = updateSidebarState;
  const sidebarStateWriteQueueRef = useRef<
    ((snapshot: ContentSidebarStateSnapshot) => Promise<unknown>) | null
  >(null);
  if (!sidebarStateWriteQueueRef.current) {
    sidebarStateWriteQueueRef.current = createContentSidebarStateWriteQueue(
      (snapshot: ContentSidebarStateSnapshot) =>
        updateSidebarStateRef.current.mutateAsync(snapshot),
    );
  }
  const [expandedWorkspaceIds, setExpandedWorkspaceIds] = useState<string[]>(
    [],
  );
  const [expandedDocumentIds, setExpandedDocumentIds] = useState<string[]>([]);
  const sidebarStateHydratedRef = useRef(false);
  const expandedWorkspaceIdsRef = useRef<string[]>([]);
  const expandedDocumentIdsRef = useRef<string[]>([]);
  const contentSpaceState = contentSpaceAvailability({
    hasSelectedSpace: Boolean(selectedSpace),
    contentSpacesLoading: contentSpacesQuery.isLoading,
    contentSpacesFetching: contentSpacesQuery.isFetching,
    contentSpacesError: contentSpacesQuery.isError,
    provisioningAttempted: attemptedSpaceReconciliationKeyRef.current !== null,
    provisioningPending: ensureContentSpaces.isPending,
    provisioningError: ensureContentSpaces.isError,
  });
  // Null only while Pinned's reads are in flight. Every settled read gives a
  // count, so a failed or unavailable database draws its own state instead of
  // holding the placeholder.
  const pinnedCount = firstPinsOnly
    ? favoriteItems.length
    : !favoritesDatabaseId
      ? contentSpacesQuery.isSuccess
        ? 0
        : null
      : favoritesDatabase.isError || favoritesPersonalView.isError
        ? 0
        : favoritesDatabase.isPending || favoritesPersonalView.isPending
          ? null
          : favoriteItems.length;
  const handleRetryContentSpaces = useCallback(() => {
    if (contentSpacesQuery.isError) {
      attemptedSpaceReconciliationKeyRef.current = null;
      void contentSpacesQuery.refetch();
      return;
    }
    attemptedSpaceReconciliationKeyRef.current =
      contentSpacesQuery.data?.reconciliationKey ?? "manual-retry";
    ensureContentSpaces.mutate({});
  }, [contentSpacesQuery, ensureContentSpaces]);
  useEffect(() => {
    sidebarStateHydratedRef.current = false;
    expandedWorkspaceIdsRef.current = [];
    expandedDocumentIdsRef.current = [];
    setExpandedWorkspaceIds([]);
    setExpandedDocumentIds([]);
  }, [selectedSpace?.id]);
  useEffect(() => {
    if (
      sidebarStateHydratedRef.current ||
      !contentSpacesQuery.isSuccess ||
      sidebarStateQuery.isLoading
    ) {
      return;
    }
    const stored = sidebarStateQuery.data?.state;
    const workspaceIds =
      stored?.expandedWorkspaceIds ?? contentSpaces.map((space) => space.id);
    const documentIds = stored?.expandedDocumentIds ?? [];
    expandedWorkspaceIdsRef.current = workspaceIds;
    expandedDocumentIdsRef.current = documentIds;
    setExpandedWorkspaceIds(workspaceIds);
    setExpandedDocumentIds(documentIds);
    sidebarStateHydratedRef.current = true;
  }, [
    contentSpaces,
    contentSpacesQuery.isSuccess,
    sidebarStateQuery.data?.state,
    sidebarStateQuery.isLoading,
  ]);

  const queueSidebarStateWrite = useCallback(
    (workspaceIds: string[], documentIds: string[]) => {
      if (!sidebarStateHydratedRef.current) return;
      void sidebarStateWriteQueueRef
        .current?.({
          version: CONTENT_SIDEBAR_STATE_VERSION,
          spaceId: selectedSpace?.id,
          expandedWorkspaceIds: workspaceIds,
          expandedDocumentIds: documentIds,
        })
        .catch((error) => {
          toast.error(t("sidebar.failedSaveSidebarState"), {
            description: error instanceof Error ? error.message : String(error),
          });
        });
    },
    [selectedSpace?.id, t],
  );

  const updateExpandedWorkspaceIds = useCallback(
    (update: (current: string[]) => string[]) => {
      setExpandedWorkspaceIds((current) => {
        const next = update(current);
        if (next === current) return current;
        expandedWorkspaceIdsRef.current = next;
        queueSidebarStateWrite(next, expandedDocumentIdsRef.current);
        return next;
      });
    },
    [queueSidebarStateWrite],
  );

  const handleDocumentExpandedChange = useCallback(
    (documentId: string, expanded: boolean) => {
      setExpandedDocumentIds((current) => {
        const nextSet = new Set(current);
        if (expanded) nextSet.add(documentId);
        else nextSet.delete(documentId);
        const next = [...nextSet];
        expandedDocumentIdsRef.current = next;
        queueSidebarStateWrite(expandedWorkspaceIdsRef.current, next);
        return next;
      });
    },
    [queueSidebarStateWrite],
  );

  const parentCreationRevealsRef = useRef<ParentReveals>(new Map());

  const revealParentForCreation = useCallback(
    (parentId?: string | null) => {
      if (!parentId) {
        return (_succeeded: boolean) => {};
      }
      if (
        startParentReveal(
          parentCreationRevealsRef.current,
          parentId,
          expandedDocumentIdsRef.current.includes(parentId),
        )
      ) {
        handleDocumentExpandedChange(parentId, true);
      }
      return (succeeded: boolean) => {
        if (
          settleParentReveal(
            parentCreationRevealsRef.current,
            parentId,
            succeeded,
          )
        ) {
          handleDocumentExpandedChange(parentId, false);
        }
      };
    },
    [handleDocumentExpandedChange],
  );

  // A person who opens or closes a folder that a create or move revealed
  // decides from then on: a failed write doesn't close it again.
  const handleDocumentToggled = useCallback(
    (documentId: string, expanded: boolean) => {
      keepParentRevealAsToggled(parentCreationRevealsRef.current, documentId);
      handleDocumentExpandedChange(documentId, expanded);
    },
    [handleDocumentExpandedChange],
  );

  const handleSelectContentSpace = useCallback(
    async (
      space: (typeof contentSpaces)[number],
      targetDocumentId?: string | null,
      explicitSelection = targetDocumentId === undefined,
    ) => {
      const previousExplicitSelection = explicitSpaceSelectionRef.current;
      if (explicitSelection) {
        explicitSpaceSelectionRef.current = space.id;
      }
      try {
        await workspaceSelectionQueueRef.current(() =>
          selectContentSpace({
            space,
            syncApplicationState: async (selected) => {
              await setClientAppState(
                "content-space",
                {
                  spaceId: selected.id,
                  name: selected.name,
                  kind: selected.kind,
                  filesDatabaseId: selected.filesDatabaseId,
                },
                { requestSource: "content-sidebar" },
              );
              lastSyncedSpaceIdRef.current = selected.id;
            },
            persistSelection: setStoredSpaceId,
            openSpace: (spaceId) => {
              if (targetDocumentId === null) return;
              void navigate(
                targetDocumentId
                  ? `/page/${targetDocumentId}`
                  : `/home?spaceId=${encodeURIComponent(spaceId)}`,
                {
                  flushSync: true,
                },
              );
            },
          }),
        );
        return true;
      } catch (error) {
        if (
          explicitSelection &&
          explicitSpaceSelectionRef.current === space.id
        ) {
          explicitSpaceSelectionRef.current = previousExplicitSelection;
        }
        toast.error(error instanceof Error ? error.message : String(error));
        return false;
      }
    },
    [navigate, setStoredSpaceId],
  );
  const handleWorkspaceCreated = useCallback(
    (created: CreatedWorkspace) =>
      handleSelectContentSpace({
        id: created.spaceId,
        name: created.name,
        kind: created.kind,
        filesDatabaseId: created.filesDatabaseId,
        filesDocumentId: created.filesDocumentId,
        orgId: null,
        role: "owner",
        catalogItemId: created.catalogItemId,
        catalogDocumentId: created.catalogDocumentId,
        catalogPosition: Number.MAX_SAFE_INTEGER,
      }),
    [handleSelectContentSpace],
  );
  useEffect(() => {
    if (!selectedSpace || lastSyncedSpaceIdRef.current === selectedSpace.id)
      return;
    void workspaceSelectionQueueRef
      .current(async () => {
        if (lastSyncedSpaceIdRef.current === selectedSpace.id) return;
        await setClientAppState(
          "content-space",
          {
            spaceId: selectedSpace.id,
            name: selectedSpace.name,
            kind: selectedSpace.kind,
            filesDatabaseId: selectedSpace.filesDatabaseId,
          },
          { requestSource: "content-sidebar" },
        );
        lastSyncedSpaceIdRef.current = selectedSpace.id;
      })
      .catch(() => {
        // Space selection remains usable when best-effort agent context sync fails.
      });
  }, [selectedSpace]);
  const removeLocalFileSource = useContentActionMutation<
    RemoveLocalFileSourceResult,
    { sourceRootPath?: string | null }
  >("remove-local-file-source", {
    invalidates: [
      contentDatabaseNavigationQueryFilter(),
      ["action", "get-document"],
      ["action", "get-content-database"],
      ["action", "get-content-navigation-context"],
      ["action", "get-content-recent"],
      ["action", "list-content-spaces"],
    ],
  });
  const [isMac, setIsMac] = useState(false);
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad|iPod/.test(navigator.platform));
  }, []);
  const expandedIdsRef = useRef(new Set<string>());
  const [isResizing, setIsResizing] = useState(false);
  const [storedCollapsedSections, setStoredCollapsedSections] = useLocalStorage<
    Partial<Record<SidebarSectionId, boolean>>
  >(SIDEBAR_SECTION_COLLAPSE_STORAGE_KEY, DEFAULT_COLLAPSED_SECTIONS);
  const collapsedSections = useMemo(
    () => normalizeCollapsedSections(storedCollapsedSections),
    [storedCollapsedSections],
  );
  const { data: trashedDocuments } = useTrashedDocuments({
    enabled: !collapsedSections.trash,
  });
  const { data: trashedDatabases } = useTrashedContentDatabases({
    enabled: !collapsedSections.trash,
  });
  useEffect(() => {
    try {
      if (
        window.localStorage.getItem(TRASH_COLLAPSED_DEFAULT_MIGRATION_KEY) ===
        "1"
      ) {
        return;
      }
      setStoredCollapsedSections((current) => ({
        ...normalizeCollapsedSections(current),
        trash: true,
      }));
      window.localStorage.setItem(TRASH_COLLAPSED_DEFAULT_MIGRATION_KEY, "1");
    } catch {}
  }, [setStoredCollapsedSections]);
  const [removeLocalFilesDialogOpen, setRemoveLocalFilesDialogOpen] =
    useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [pendingCreateDiscard, setPendingCreateDiscard] = useState<{
    scope: DocumentCreateIntentScope;
    intent: DocumentCreateIntent;
  } | null>(null);
  const confirmedDeleteIdRef = useRef<string | null>(null);
  const pendingOptimisticCreationIdsRef = useRef(new Set<string>());
  const restoredCreateIntentsRef = useRef(new Set<string>());
  const settleOptimisticListRefresh = useCallback(
    (id: string) => {
      pendingOptimisticCreationIdsRef.current.delete(id);
      if (localFileMode && pendingOptimisticCreationIdsRef.current.size === 0) {
        void queryClient.invalidateQueries({
          queryKey: LIST_DOCUMENTS_QUERY_KEY,
        });
      }
    },
    [localFileMode, queryClient],
  );
  const discardPendingCreate = useCallback(async () => {
    if (!pendingCreateDiscard) return;
    const { intent, scope } = pendingCreateDiscard;
    const draftScope = {
      accountId: scope.accountId,
      orgId: scope.orgId,
      documentId: intent.id,
    };
    try {
      await withDocumentCreateInFlight(
        intent.id,
        async () => {
          const resolution = await readDocumentBeforeCreateDiscard(() =>
            callAction<Document>(
              "get-document",
              { id: intent.id },
              { method: "GET" },
            ),
          );
          let drafts: ReturnType<typeof listPageDraftJournal>;
          try {
            drafts = listPageDraftJournal(draftScope);
          } catch (error) {
            toast.error(t("sidebar.failedCreatePage"), {
              description:
                error instanceof Error
                  ? error.message
                  : t("empty.genericError"),
            });
            return;
          }

          let intentCleared = false;
          const clearedDrafts: typeof drafts = [];
          try {
            intentCleared = clearDocumentCreateIntent(scope, intent.id);
            for (const draft of drafts) {
              if (!clearPageDraftJournal(draft.scope, draft.snapshot)) {
                throw new Error(t("editor.pageSaveBeforeNavigationFailed"));
              }
              clearedDrafts.push(draft);
            }
          } catch (error) {
            for (const draft of clearedDrafts) {
              try {
                writePageDraftJournal({
                  scope: draft.scope,
                  snapshot: draft.snapshot,
                });
              } catch (restoreError) {
                console.error(
                  "Could not restore a discarded page draft.",
                  restoreError,
                );
              }
            }
            if (intentCleared) {
              try {
                writeDocumentCreateIntent(scope, intent);
              } catch (restoreError) {
                console.error(
                  "Could not restore a pending page creation.",
                  restoreError,
                );
              }
            }
            toast.error(t("sidebar.failedCreatePage"), {
              description:
                error instanceof Error
                  ? error.message
                  : t("empty.genericError"),
            });
            return;
          }

          if (resolution.kind === "committed") {
            const confirmed = markDocumentCreationConfirmed(
              queryClient,
              resolution.document,
            );
            queryClient.setQueryData(documentQueryKey(intent.id), confirmed);
            queryClient.setQueryData(
              LIST_DOCUMENTS_QUERY_KEY,
              (old: unknown) => {
                const docs: Document[] =
                  (old as { documents?: Document[] })?.documents ??
                  (Array.isArray(old) ? old : []);
                const documents = docs.some(
                  (document) => document.id === intent.id,
                )
                  ? docs.map((document) =>
                      document.id === intent.id ? confirmed : document,
                    )
                  : [...docs, confirmed];
                return withDocumentsCacheShape(old, documents);
              },
            );
            seedCreatedDocumentNavigation(
              queryClient,
              confirmed,
              intent.filesDatabaseId ?? null,
            );
            void queryClient.invalidateQueries(documentQueryFilter(intent.id));
          } else {
            clearDocumentCreationPending(queryClient, { id: intent.id });
            queryClient.removeQueries(documentQueryFilter(intent.id));
            removeCreatedDocumentNavigation(queryClient, intent);
            queryClient.setQueryData(
              LIST_DOCUMENTS_QUERY_KEY,
              (old: unknown) => {
                const docs: Document[] =
                  (old as { documents?: Document[] })?.documents ??
                  (Array.isArray(old) ? old : []);
                return withDocumentsCacheShape(
                  old,
                  docs.filter((document) => document.id !== intent.id),
                );
              },
            );
          }
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-documents"],
          });
          if (intent.filesDatabaseId) {
            void queryClient.invalidateQueries({
              queryKey: contentDatabaseByIdQueryKey(intent.filesDatabaseId),
            });
          }
          settleOptimisticListRefresh(intent.id);
          toast.dismiss(`create-page-retry-${intent.id}`);
          if (locationRef.current.pathname === `/page/${intent.id}`) {
            void navigate("/home", { replace: true, flushSync: true });
          }
          setPendingCreateDiscard(null);
        },
        scope,
      );
    } catch (error) {
      toast.error(t("sidebar.failedCreatePage"), {
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
    }
  }, [
    navigate,
    pendingCreateDiscard,
    queryClient,
    settleOptimisticListRefresh,
    t,
  ]);
  const sidebarActiveDocumentId = location.pathname.startsWith("/trash")
    ? null
    : activeDocumentId;

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!onResize || width === undefined) return;
      e.preventDefault();
      setIsResizing(true);
      const startX = e.clientX;
      const startWidth = width;

      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";

      const handleMouseMove = (e: MouseEvent) => {
        onResize(startWidth + e.clientX - startX);
      };

      const handleMouseUp = () => {
        setIsResizing(false);
        document.body.style.userSelect = "";
        document.body.style.cursor = "";
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [onResize, width],
  );

  const navigationContextQuery = useContentNavigationContext(activeDocumentId);
  useEffect(() => {
    const filesDatabaseId =
      navigationContextQuery.data?.workspaceFilesDatabaseId ?? null;
    const reconciliation = contentSpaceRouteReconciliation({
      activeDocumentId,
      routeDocumentId: navigationContextQuery.data?.document.id,
      routeFilesDatabaseId: filesDatabaseId,
      selectedSpace,
      explicitSpaceId: explicitSpaceSelectionRef.current,
      spaces: contentSpaces,
    });
    if (reconciliation.explicitSelectionReachedRoute) {
      explicitSpaceSelectionRef.current = null;
    }
    if (reconciliation.routeSpace) {
      void handleSelectContentSpace(reconciliation.routeSpace, null);
    }
  }, [
    activeDocumentId,
    contentSpaces,
    handleSelectContentSpace,
    navigationContextQuery.data,
    selectedSpace?.filesDatabaseId,
  ]);
  const activeDocument = navigationContextQuery.data?.document ?? null;
  const trashItems = trashedDatabases?.databases ?? [];
  const trashedPageItems = trashedDocuments?.documents ?? [];
  const activePathDocuments = useMemo(
    () =>
      localFileMode
        ? documents.filter((document) =>
            navigationContextQuery.data?.path.some(
              (entry) => entry.id === document.id,
            ),
          )
        : (navigationContextQuery.data?.path.map(
            ({
              databaseId,
              databaseDocumentId,
              canMove,
              ...entry
            }): ActivePathDocument => ({
              ...entry,
              ...(canMove === false ? { canMove: false } : {}),
              content: "",
              description: "",
              position: 0,
              hideFromSearch: false,
              ...(databaseId
                ? {
                    databaseMembership: {
                      databaseId,
                      databaseDocumentId,
                      databaseTitle: null,
                      position: null,
                    },
                  }
                : {}),
            }),
          ) ?? []),
    [documents, localFileMode, navigationContextQuery.data?.path],
  );
  const documentMetadata = useMemo(
    () => new Map(activePathDocuments.map((doc) => [doc.id, doc])),
    [activePathDocuments],
  );

  const activeAncestorIds = useMemo(() => {
    const ids = new Set<string>();
    for (const entry of navigationContextQuery.data?.path ?? []) {
      if (entry.id !== activeDocumentId) ids.add(entry.id);
    }
    return ids;
  }, [activeDocumentId, navigationContextQuery.data?.path]);
  const visibleExpandedDocumentIds = useMemo(
    () => openFilesFolderIds(activeAncestorIds, expandedDocumentIds),
    [activeAncestorIds, expandedDocumentIds],
  );
  // Open folders are kept by ID with the rows they drew, so the next load
  // reads them with the tree and holds their rows. Until the stored open
  // folders arrive, only the active page's ancestors are known to be open, so
  // folders are dropped from the hint only after that.
  const rememberFilesBranches = useCallback(
    (shown?: { documentId: string; rows: SidebarRowsHint }) => {
      const current = readSidebarLayoutHint(
        filesRootScope,
        selectedSpaceId,
      ).branches;
      const branches = shown
        ? withShownFilesBranch(current, shown.documentId, shown.rows)
        : { ...current };
      rememberLayout({
        branches: Object.fromEntries(
          Object.entries(branches).filter(
            ([documentId]) =>
              !sidebarStateHydratedRef.current ||
              visibleExpandedDocumentIds.has(documentId),
          ),
        ),
      });
    },
    [
      filesRootScope,
      rememberLayout,
      selectedSpaceId,
      visibleExpandedDocumentIds,
    ],
  );
  const rememberFilesBranch = useCallback(
    (documentId: string, rows: SidebarRowsHint) =>
      rememberFilesBranches({ documentId, rows }),
    [rememberFilesBranches],
  );
  useEffect(() => {
    if (sidebarStateHydratedRef.current) rememberFilesBranches();
  }, [rememberFilesBranches]);

  const expandedIds = new Set(expandedIdsRef.current);
  for (const id of activeAncestorIds) expandedIds.add(id);

  const navigateToDocument = useCallback(
    (id: string) => {
      void navigate(`/page/${id}`, { flushSync: true });
    },
    [navigate],
  );

  useEffect(() => {
    if (!session?.email) return;
    const scope = {
      accountId: session.email,
      orgId: session.orgId ?? null,
    };
    let intents;
    try {
      intents = readDocumentCreateIntents(scope);
    } catch (error) {
      console.error("Could not read pending Content page creations.", error);
      toast.error(t("sidebar.failedCreatePage"), {
        id: "pending-create-intents-read",
        description:
          error instanceof Error ? error.message : t("empty.genericError"),
      });
      return;
    }

    for (const intent of intents) {
      const restoreKey = `${scope.accountId}:${scope.orgId ?? ""}:${intent.id}`;
      if (isDocumentCreateInFlight(intent.id)) continue;
      if (restoredCreateIntentsRef.current.has(restoreKey)) continue;
      restoredCreateIntentsRef.current.add(restoreKey);

      const draftScope = {
        accountId: scope.accountId,
        orgId: scope.orgId,
        documentId: intent.id,
      };
      const journalRead = readCreateRecoveryDraft(() =>
        readPageDraftJournal(draftScope),
      );
      const journal =
        journalRead.kind === "readable" ? journalRead.entry : null;
      if (journalRead.kind === "unreadable") {
        console.error(
          "Could not read the draft for a pending Content page.",
          journalRead.error,
        );
      }

      const documentQueryKey = ["action", "get-document", { id: intent.id }];
      const cached = queryClient.getQueryData<Document>(documentQueryKey);
      let pendingDocument: Document | undefined;
      if (journalRead.kind === "readable") {
        const tempDoc = markDocumentCreationPending(queryClient, {
          ...(cached?.id === intent.id ? cached : {}),
          id: intent.id,
          parentId: intent.parentId,
          title: journal?.snapshot.title ?? cached?.title ?? "",
          content: journal?.snapshot.content ?? cached?.content ?? "",
          icon: cached?.icon ?? null,
          position: cached?.position ?? 9999,
          isFavorite: cached?.isFavorite ?? false,
          hideFromSearch: cached?.hideFromSearch ?? false,
          visibility: cached?.visibility ?? "private",
          accessRole: cached?.accessRole ?? "owner",
          canEdit: cached?.canEdit ?? true,
          canManage: cached?.canManage ?? true,
          createdAt: intent.createdAt,
          updatedAt: cached?.updatedAt ?? intent.createdAt,
        });
        pendingDocument = tempDoc;
        pendingOptimisticCreationIdsRef.current.add(intent.id);
        queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: any) => {
          const docs: Document[] =
            old?.documents ?? (Array.isArray(old) ? old : []);
          const documents = docs.some((item) => item.id === tempDoc.id)
            ? docs.map((item) => (item.id === tempDoc.id ? tempDoc : item))
            : [...docs, tempDoc];
          return withDocumentsCacheShape(old, documents);
        });
        queryClient.setQueryData(documentQueryKey, tempDoc);
        seedCreatedDocumentNavigation(
          queryClient,
          tempDoc,
          intent.filesDatabaseId ?? null,
        );
        if (intent.filesDatabaseId) {
          const optimisticItem: ContentDatabaseItem = {
            id: `optimistic-${intent.id}`,
            databaseId: intent.filesDatabaseId,
            document: tempDoc,
            position: tempDoc.position,
            properties: [],
          };
          queryClient.setQueryData<ContentDatabaseResponse>(
            contentDatabaseByIdQueryKey(intent.filesDatabaseId),
            (current) =>
              applyOptimisticItemToContentDatabase(current, optimisticItem),
          );
        }
      }

      const retryToastId = "create-page-retry-" + intent.id;
      let retrying = false;
      const showRetry = (
        error?: unknown,
        draftPreserved = Boolean(journal),
      ) => {
        const errorDescription = error
          ? error instanceof PageDraftJournalError ||
            !(error instanceof Error && error.message)
            ? t("editor.pageSaveBeforeNavigationFailed")
            : error instanceof Error
              ? error.message
              : t("empty.genericError")
          : null;
        toast.error(t("sidebar.failedCreatePage"), {
          id: retryToastId,
          ...(errorDescription || draftPreserved
            ? {
                description: [
                  errorDescription,
                  draftPreserved
                    ? t("sidebar.failedCreatePageDraftDescription")
                    : null,
                ]
                  .filter(Boolean)
                  .join(" "),
              }
            : {}),
          duration: Infinity,
          action: {
            label: t("root.searchRetry"),
            onClick: () => void retry(true),
          },
          cancel: {
            label: t("editor.discardSuggestionDraft"),
            onClick: () => setPendingCreateDiscard({ scope, intent }),
          },
        });
      };
      const retry = async (manual = false) => {
        if (retrying) return;
        retrying = true;
        try {
          await withDocumentCreateInFlight(
            intent.id,
            async () => {
              let currentIntent = intent;
              try {
                const storedIntent = readDocumentCreateIntent(scope, intent.id);
                if (!storedIntent) {
                  const resolution = await readDocumentBeforeCreateDiscard(() =>
                    callAction<Document>(
                      "get-document",
                      { id: intent.id },
                      { method: "GET" },
                    ),
                  );
                  if (resolution.kind === "committed") {
                    const confirmed = markDocumentCreationConfirmed(
                      queryClient,
                      resolution.document,
                    );
                    queryClient.setQueryData(documentQueryKey, confirmed);
                    queryClient.setQueryData(
                      LIST_DOCUMENTS_QUERY_KEY,
                      (old: unknown) => {
                        const docs: Document[] =
                          (old as { documents?: Document[] })?.documents ??
                          (Array.isArray(old) ? old : []);
                        const documents = docs.some(
                          (document) => document.id === intent.id,
                        )
                          ? docs.map((document) =>
                              document.id === intent.id ? confirmed : document,
                            )
                          : [...docs, confirmed];
                        return withDocumentsCacheShape(old, documents);
                      },
                    );
                    seedCreatedDocumentNavigation(
                      queryClient,
                      confirmed,
                      intent.filesDatabaseId ?? null,
                    );
                  } else {
                    clearDocumentCreationPending(queryClient, {
                      id: intent.id,
                    });
                    queryClient.removeQueries(documentQueryFilter(intent.id));
                    removeCreatedDocumentNavigation(queryClient, intent);
                    queryClient.setQueryData(
                      LIST_DOCUMENTS_QUERY_KEY,
                      (old: unknown) => {
                        const docs: Document[] =
                          (old as { documents?: Document[] })?.documents ??
                          (Array.isArray(old) ? old : []);
                        return withDocumentsCacheShape(
                          old,
                          docs.filter((document) => document.id !== intent.id),
                        );
                      },
                    );
                  }
                  void queryClient.invalidateQueries(
                    documentQueryFilter(intent.id),
                  );
                  void queryClient.invalidateQueries({
                    queryKey: ["action", "list-documents"],
                  });
                  if (intent.filesDatabaseId) {
                    void queryClient.invalidateQueries({
                      queryKey: contentDatabaseByIdQueryKey(
                        intent.filesDatabaseId,
                      ),
                    });
                  }
                  settleOptimisticListRefresh(intent.id);
                  toast.dismiss(retryToastId);
                  return;
                }
                currentIntent = storedIntent;
                if (!manual && currentIntent.status === "failed") {
                  showRetry();
                  return;
                }
                const read = readReplayableDraft(draftScope);
                const { created, draft } = await retryCreateAfterIntentWrite(
                  scope,
                  currentIntent,
                  read,
                  () =>
                    callAction<Document>(
                      "get-document",
                      { id: currentIntent.id },
                      { method: "GET" },
                    ),
                  () =>
                    createDocumentAsync({
                      id: currentIntent.id,
                      title: "",
                      parentId: currentIntent.parentId ?? undefined,
                      spaceId: currentIntent.parentId
                        ? undefined
                        : (currentIntent.spaceId ?? undefined),
                    }),
                );
                let confirmedDocument: Document = created;
                if (draft) {
                  const replay = prepareCreatedDraftReplay(created, draft);
                  if (replay) {
                    const requeued = writePageDraftJournal({
                      scope: draft.scope,
                      snapshot: replay.snapshot,
                    });
                    const replayWithLatest = prepareCreatedDraftReplay(
                      created,
                      {
                        ...draft,
                        snapshot: requeued.snapshot,
                      },
                    );
                    if (replayWithLatest) {
                      const current = writePageDraftJournal({
                        scope: draft.scope,
                        snapshot: replayWithLatest.snapshot,
                      });
                      const finalReplay = prepareCreatedDraftReplay(created, {
                        ...draft,
                        snapshot: current.snapshot,
                      });
                      if (finalReplay) {
                        const result = await updateDocumentAsync(
                          finalReplay.request,
                        );
                        if (
                          isDocumentUpdateConflict(result) ||
                          isDocumentUpdatePreservationRequired(result) ||
                          isDocumentUpdateSuperseded(result)
                        ) {
                          throw new Error(
                            t("editor.pageSaveBeforeNavigationFailed"),
                          );
                        }
                        const intentOutcome = (
                          result as Document & {
                            bodyIntentOutcome?: {
                              status: "applied" | "displaced-preserved";
                            };
                          }
                        ).bodyIntentOutcome;
                        const confirmsBodyIntent =
                          intentOutcome?.status === "applied" ||
                          intentOutcome?.status === "displaced-preserved";
                        if (
                          result.title !== finalReplay.snapshot.title ||
                          (result.content !== finalReplay.snapshot.content &&
                            !confirmsBodyIntent)
                        ) {
                          throw new Error(
                            t("editor.pageSaveBeforeNavigationFailed"),
                          );
                        }
                        confirmedDocument = result;
                        clearPageDraftJournal(
                          draft.scope,
                          finalReplay.snapshot,
                        );
                      }
                    } else {
                      clearPageDraftJournal(draft.scope, requeued.snapshot);
                    }
                  } else {
                    clearPageDraftJournal(draft.scope, draft.snapshot);
                  }
                }
                const remainingDraft = await read();
                confirmedDocument = mergeCreatedDocumentWithDraft(
                  confirmedDocument,
                  remainingDraft,
                );
                markDocumentCreationConfirmed(queryClient, created);
                queryClient.setQueryData(documentQueryKey, confirmedDocument);
                queryClient.setQueryData(
                  LIST_DOCUMENTS_QUERY_KEY,
                  (old: any) => {
                    const docs: Document[] =
                      old?.documents ?? (Array.isArray(old) ? old : []);
                    const documents = docs.some(
                      (item) => item.id === confirmedDocument.id,
                    )
                      ? docs.map((item) =>
                          item.id === confirmedDocument.id
                            ? confirmedDocument
                            : item,
                        )
                      : [...docs, confirmedDocument];
                    return withDocumentsCacheShape(old, documents);
                  },
                );
                try {
                  clearDocumentCreateIntent(scope, intent.id);
                } catch (error) {
                  console.error(
                    "Could not clear the confirmed Content create intent.",
                    error,
                  );
                }
                if (locationRef.current.pathname !== `/page/${created.id}`) {
                  clearDocumentCreationConfirmed(queryClient, {
                    id: created.id,
                  });
                }
                void queryClient.invalidateQueries(
                  documentQueryFilter(intent.id),
                );
                void queryClient.invalidateQueries({
                  queryKey: ["action", "list-documents"],
                });
                settleOptimisticListRefresh(intent.id);
                if (intent.filesDatabaseId) {
                  void queryClient.invalidateQueries({
                    queryKey: contentDatabaseByIdQueryKey(
                      intent.filesDatabaseId,
                    ),
                  });
                }
                toast.dismiss(retryToastId);
              } catch (error) {
                const currentDraft = readCreateRecoveryDraft(() =>
                  readPageDraftJournal(draftScope),
                );
                const preserved =
                  currentDraft.kind === "readable" && currentDraft.entry
                    ? currentDraft.entry
                    : journal;
                if (preserved) {
                  const current =
                    queryClient.getQueryData<Document>(documentQueryKey) ??
                    pendingDocument;
                  if (current) {
                    const nextPending = markDocumentCreationPending(
                      queryClient,
                      {
                        ...current,
                        title: preserved.snapshot.title,
                        content: preserved.snapshot.content,
                      },
                    );
                    pendingDocument = nextPending;
                    queryClient.setQueryData(documentQueryKey, nextPending);
                    queryClient.setQueryData(
                      LIST_DOCUMENTS_QUERY_KEY,
                      (old: any) => {
                        const docs: Document[] =
                          old?.documents ?? (Array.isArray(old) ? old : []);
                        const documents = docs.some(
                          (item) => item.id === nextPending.id,
                        )
                          ? docs.map((item) =>
                              item.id === nextPending.id ? nextPending : item,
                            )
                          : [...docs, nextPending];
                        return withDocumentsCacheShape(old, documents);
                      },
                    );
                  }
                } else {
                  if (pendingDocument)
                    queryClient.setQueryData(documentQueryKey, pendingDocument);
                }
                try {
                  writeDocumentCreateIntent(scope, {
                    ...currentIntent,
                    status: "failed",
                  });
                } catch (statusError) {
                  console.error(
                    "Could not save the failed Content create state.",
                    statusError,
                  );
                }
                showRetry(error, Boolean(preserved));
              }
            },
            scope,
          );
        } catch (error) {
          showRetry(error, Boolean(journal));
        } finally {
          retrying = false;
        }
      };
      if (shouldAutoRetryDocumentCreate(intent)) {
        void retry();
      } else {
        showRetry(
          journalRead.kind === "unreadable" ? journalRead.error : undefined,
          Boolean(journal),
        );
      }
    }
  }, [
    createDocumentAsync,
    queryClient,
    session?.email,
    session?.orgId,
    settleOptimisticListRefresh,
    t,
    updateDocumentAsync,
  ]);

  const handleCreatePage = useCallback(
    async (
      parentId?: string,
      rootSpaceId = selectedSpace?.id,
      optimisticId?: string,
      rootFilesDatabaseId?: string,
    ) => {
      const settleParentExpansion = revealParentForCreation(parentId);
      if (
        !shouldCreateDocumentOptimistically({
          localFileMode,
          filesDatabaseId: rootFilesDatabaseId,
        })
      ) {
        try {
          const created = await createDocument.mutateAsync({
            title: "",
            parentId: parentId ?? undefined,
            spaceId: parentId ? undefined : rootSpaceId,
          });
          queryClient.setQueryData(
            ["action", "get-document", { id: created.id }],
            markDocumentCreationConfirmed(queryClient, created),
          );
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-documents"],
          });
          settleParentExpansion(true);
          navigateToDocument(created.id);
          onNavigate?.();
        } catch (err) {
          settleParentExpansion(false);
          toast.error(t("sidebar.failedCreatePage"), {
            description:
              err instanceof Error ? err.message : t("empty.genericError"),
          });
        }
        return;
      }

      const id = optimisticId ?? nanoid();
      const now = new Date().toISOString();
      const createIntentScope = session?.email
        ? { accountId: session.email, orgId: session.orgId ?? null }
        : null;
      const createIntent: DocumentCreateIntent = {
        id,
        parentId: parentId ?? null,
        spaceId: parentId ? null : (rootSpaceId ?? null),
        ...(rootFilesDatabaseId
          ? { filesDatabaseId: rootFilesDatabaseId }
          : {}),
        createdAt: now,
      };
      const tempDoc = markDocumentCreationPending(queryClient, {
        id,
        parentId: parentId ?? null,
        title: "",
        content: "",
        icon: null,
        position: 9999,
        isFavorite: false,
        hideFromSearch: false,
        visibility: "private",
        accessRole: "owner",
        canEdit: true,
        canManage: true,
        createdAt: now,
        updatedAt: now,
      });
      pendingOptimisticCreationIdsRef.current.add(id);

      queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: any) => {
        const docs: Document[] =
          old?.documents ?? (Array.isArray(old) ? old : []);
        return withDocumentsCacheShape(old, [...docs, tempDoc]);
      });
      queryClient.setQueryData(["action", "get-document", { id }], tempDoc);
      seedCreatedDocumentNavigation(
        queryClient,
        tempDoc,
        rootFilesDatabaseId ?? null,
      );
      if (rootFilesDatabaseId) {
        const optimisticItem: ContentDatabaseItem = {
          id: `optimistic-${id}`,
          databaseId: rootFilesDatabaseId,
          document: tempDoc,
          position: tempDoc.position,
          properties: [],
        };
        queryClient.setQueryData<ContentDatabaseResponse>(
          contentDatabaseByIdQueryKey(rootFilesDatabaseId),
          (current) =>
            applyOptimisticItemToContentDatabase(current, optimisticItem),
        );
      }

      navigateToDocument(id);
      onNavigate?.();

      const persistCreatedPage = async () =>
        withDocumentCreateInFlight(
          id,
          async () => {
            if (createIntentScope) {
              writeDocumentCreateIntentBestEffort(createIntentScope, {
                ...createIntent,
                status: "pending",
              });
            }
            try {
              const created = await createDocument.mutateAsync({
                id,
                title: "",
                parentId: parentId ?? undefined,
                spaceId: parentId ? undefined : rootSpaceId,
              });
              const nextId = created?.id || id;
              const confirmed = markDocumentCreationConfirmed(
                queryClient,
                created,
              );
              if (createIntentScope) {
                try {
                  clearDocumentCreateIntent(createIntentScope, id);
                } catch (error) {
                  console.error(
                    "Could not clear the confirmed Content create intent.",
                    error,
                  );
                }
              }
              queryClient.setQueryData(
                ["action", "get-document", { id: nextId }],
                confirmed,
              );
              if (nextId !== id) {
                queryClient.removeQueries(documentQueryFilter(id));
                navigateToDocument(nextId);
              }
              if (locationRef.current.pathname !== `/page/${nextId}`) {
                clearDocumentCreationConfirmed(queryClient, { id: nextId });
              }
              void queryClient.invalidateQueries(documentQueryFilter(nextId));
              settleOptimisticListRefresh(id);
              if (rootFilesDatabaseId) {
                void queryClient.invalidateQueries({
                  queryKey: contentDatabaseByIdQueryKey(rootFilesDatabaseId),
                });
              }
            } catch (error) {
              if (createIntentScope) {
                try {
                  writeDocumentCreateIntent(createIntentScope, {
                    ...createIntent,
                    status: "failed",
                  });
                } catch (statusError) {
                  console.error(
                    "Could not save the failed Content create state.",
                    statusError,
                  );
                }
              }
              throw error;
            }
          },
          createIntentScope,
        );
      const retryToastId = `create-page-retry-${id}`;
      let retrying = false;
      function showCreatePageRetry(err: unknown) {
        const recoveryDraft = createIntentScope
          ? readCreateRecoveryDraft(() =>
              readPageDraftJournal({
                accountId: createIntentScope.accountId,
                orgId: createIntentScope.orgId,
                documentId: id,
              }),
            )
          : null;
        const draftPreserved =
          recoveryDraft?.kind === "readable" && recoveryDraft.entry !== null;
        toast.error(t("sidebar.failedCreatePage"), {
          id: retryToastId,
          description: [
            err instanceof Error && err.message
              ? err.message
              : t("empty.genericError"),
            draftPreserved
              ? t("sidebar.failedCreatePageDraftDescription")
              : null,
          ]
            .filter(Boolean)
            .join(" "),
          duration: Infinity,
          action: {
            label: t("root.searchRetry"),
            onClick: () => {
              void retryCreatedPage();
            },
          },
          ...(createIntentScope
            ? {
                cancel: {
                  label: t("editor.discardSuggestionDraft"),
                  onClick: () =>
                    setPendingCreateDiscard({
                      scope: createIntentScope,
                      intent: createIntent,
                    }),
                },
              }
            : {}),
        });
      }
      async function retryCreatedPage() {
        if (retrying) return;
        retrying = true;
        try {
          await persistCreatedPage();
          toast.dismiss(retryToastId);
        } catch (retryErr) {
          showCreatePageRetry(retryErr);
        } finally {
          retrying = false;
        }
      }

      try {
        await persistCreatedPage();
        settleParentExpansion(true);
      } catch (err) {
        settleParentExpansion(true);
        showCreatePageRetry(err);
      }
    },
    [
      createDocument,
      localFileMode,
      navigateToDocument,
      onNavigate,
      queryClient,
      revealParentForCreation,
      selectedSpace?.id,
      session?.email,
      session?.orgId,
      settleOptimisticListRefresh,
      t,
    ],
  );

  const handleCreateDatabase = useCallback(
    async (parentId?: string | null, rootSpaceId = selectedSpace?.id) => {
      const settleParentExpansion = revealParentForCreation(parentId);
      const id = nanoid();
      const now = new Date().toISOString();
      const title = t("editor.untitledDatabase");
      const tempDoc = markDocumentCreationPending(queryClient, {
        id,
        parentId: parentId ?? null,
        title,
        content: "",
        icon: null,
        position: 9999,
        isFavorite: false,
        hideFromSearch: false,
        visibility: "private",
        accessRole: "owner",
        canEdit: true,
        canManage: true,
        createdAt: now,
        updatedAt: now,
      });
      const previousDocuments = localFileMode
        ? queryClient.getQueryData(LIST_DOCUMENTS_QUERY_KEY)
        : undefined;
      const previousPath = `${location.pathname}${location.search}${location.hash}`;
      pendingOptimisticCreationIdsRef.current.add(id);

      if (localFileMode) {
        queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: any) => {
          const docs: Document[] =
            old?.documents ?? (Array.isArray(old) ? old : documents);
          return withDocumentsCacheShape(old, [...docs, tempDoc]);
        });
      }
      queryClient.setQueryData(["action", "get-document", { id }], tempDoc);
      seedCreatedDocumentNavigation(
        queryClient,
        tempDoc,
        contentSpaces.find((space) => space.id === rootSpaceId)
          ?.filesDatabaseId ?? null,
        "database",
      );
      navigateToDocument(id);
      onNavigate?.();

      try {
        const parentFilesDocumentId = parentId
          ? documents.find((document) => document.id === parentId)
              ?.databaseMembership?.databaseDocumentId
          : undefined;
        const spaceId = parentFilesDocumentId
          ? contentSpaces.find(
              (space) => space.filesDocumentId === parentFilesDocumentId,
            )?.id
          : rootSpaceId;
        const result = await createDatabase.mutateAsync(
          contentDatabaseCreationRequest({
            newDocumentId: id,
            parentId: parentId ?? null,
            spaceId,
            title,
          }),
        );
        const nextId = result.database.documentId;
        clearDocumentCreationPending(queryClient, { id });
        if (nextId !== id) {
          queryClient.removeQueries(documentQueryFilter(id));
          navigateToDocument(nextId);
        }
        startPageOpenDocumentReads(queryClient, nextId);
        settleOptimisticListRefresh(id);
        settleParentExpansion(true);
      } catch (err) {
        settleParentExpansion(false);
        if (localFileMode) {
          rollbackOptimisticCreatedDocument(
            queryClient,
            id,
            previousDocuments !== undefined,
          );
        }
        queryClient.removeQueries(documentQueryFilter(id));
        removeCreatedDocumentNavigation(queryClient, tempDoc);
        settleOptimisticListRefresh(id);
        if (locationRef.current.pathname === `/page/${id}`) {
          void navigate(previousPath, {
            replace: true,
            flushSync: true,
          });
        }
        toast.error(t("sidebar.failedCreateDatabase"), {
          description:
            err instanceof Error ? err.message : t("empty.genericError"),
        });
      }
    },
    [
      createDatabase,
      contentSpaces,
      documents,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      navigateToDocument,
      onNavigate,
      queryClient,
      revealParentForCreation,
      selectedSpace?.id,
      settleOptimisticListRefresh,
      t,
    ],
  );

  const selectSpaceForCreation = useCallback(
    async (space: ContentSpaceSummary) => {
      if (selectedSpace?.id !== space.id) {
        return handleSelectContentSpace(space, null, true);
      }
      return true;
    },
    [handleSelectContentSpace, selectedSpace?.id],
  );

  const handleCreatePageInSpace = useCallback(
    async (space: ContentSpaceSummary) => {
      const id = nanoid();
      if (!(await selectSpaceForCreation(space))) return;
      await handleCreatePage(undefined, space.id, id, space.filesDatabaseId);
    },
    [handleCreatePage, selectSpaceForCreation],
  );

  const handleCreateDatabaseInSpace = useCallback(
    async (space: ContentSpaceSummary) => {
      if (!(await selectSpaceForCreation(space))) return;
      await handleCreateDatabase(undefined, space.id);
    },
    [handleCreateDatabase, selectSpaceForCreation],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      const deletedDocument = documentMetadata.get(id) ?? null;
      const deletedIds = localFileMode
        ? collectDocumentSubtreeIds(documents, id)
        : new Set([id]);
      // A hosted sidebar knows only the open page's path, root first, which
      // is enough to tell whether the open page goes with the deleted one.
      const navigationPath = navigationContextQuery.data?.path ?? [];
      const activePath =
        navigationPath[navigationPath.length - 1]?.id === activeDocumentId
          ? navigationPath
          : [];
      const activeDeleted = activeDocumentId
        ? deletedIds.has(activeDocumentId) ||
          (!localFileMode && activePath.some((entry) => entry.id === id))
        : false;
      const survivingDocuments = documents.filter(
        (doc) => !deletedIds.has(doc.id),
      );
      const navigationCandidates = localFileMode
        ? survivingDocuments.filter((doc) => doc.source?.kind !== "folder")
        : survivingDocuments;
      const nextDocument =
        navigationCandidates.find((doc) => doc.isFavorite) ??
        navigationCandidates.reduce<Document | null>(
          (first, doc) =>
            first === null || compareDocumentsByPosition(doc, first) < 0
              ? doc
              : first,
          null,
        );
      const previousDocuments = queryClient.getQueryData(
        LIST_DOCUMENTS_QUERY_KEY,
      );
      const previousDocumentQueries = [...deletedIds].flatMap((deletedId) =>
        queryClient.getQueriesData(documentQueryFilter(deletedId)),
      );
      const previousPath = `${location.pathname}${location.search}${location.hash}`;

      if (localFileMode) {
        queryClient.setQueryData(LIST_DOCUMENTS_QUERY_KEY, (old: unknown) => {
          const cachedDocs: Document[] =
            (old as { documents?: Document[] })?.documents ??
            (Array.isArray(old) ? old : documents);
          return withDocumentsCacheShape(
            old,
            cachedDocs.filter((doc) => !deletedIds.has(doc.id)),
          );
        });
      }
      for (const deletedId of deletedIds) {
        queryClient.removeQueries(documentQueryFilter(deletedId));
      }

      // Home would reopen the last page visited, which is the one going to
      // Trash, so the sidebar opens a remaining page itself or, knowing none,
      // stays until the server confirms and names a destination.
      const nextLocalPageId = nextDocument?.id ?? null;
      const remainingPageId = !activeDeleted
        ? null
        : localFileMode
          ? nextLocalPageId
          : remainingPageAfterDelete(id, {
              activePath,
              siblingDocumentIds: cachedFilesSiblingDocumentIds(
                queryClient,
                id,
                activePath,
              ),
              filesRootDocumentIds: cachedFilesRootDocumentIds(queryClient, id),
              pendingTrashIds: pendingTrash.documentIds,
            });
      const leftDeletedPage = remainingPageId !== null;
      if (leftDeletedPage) {
        void navigate(`/page/${remainingPageId}`, {
          replace: true,
          flushSync: true,
        });
      }

      try {
        const result = deletedDocument?.database
          ? await deleteContentDatabase.mutateAsync({
              databaseId: deletedDocument.database.id,
              ...(activeDocumentId ? { activeDocumentId } : {}),
            })
          : await deleteDocument.mutateAsync({
              id,
              ...(activeDocumentId ? { activeDocumentId } : {}),
            });
        const navigationPath = navigationAfterConfirmedDelete(
          result.navigationPath,
          { leftDeletedPage },
        );
        if (navigationPath) {
          void navigate(navigationPath, {
            replace: true,
            flushSync: true,
          });
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
      } catch (err) {
        if (localFileMode) {
          restoreDeletedDocumentSnapshots(
            queryClient,
            previousDocuments,
            previousDocumentQueries,
            deletedIds,
          );
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
        if (
          stillOnPageOpenedForDelete(window.location.pathname, remainingPageId)
        ) {
          void navigate(previousPath, {
            replace: true,
            flushSync: true,
          });
        }
        toast.error(t("sidebar.failedDeletePage"), {
          description:
            workspaceReferenceErrorMessage(
              err,
              t("sidebar.workspaceReferenceProtected"),
            ) ?? (err instanceof Error ? err.message : t("empty.genericError")),
        });
      }
    },
    [
      activeDocumentId,
      deleteContentDatabase,
      deleteDocument,
      documents,
      localFileMode,
      location.hash,
      location.pathname,
      location.search,
      navigate,
      navigationContextQuery.data,
      pendingTrash.documentIds,
      queryClient,
      t,
    ],
  );

  const requestDelete = useCallback((id: string, title: string) => {
    afterBodyPointerUnlock(() => {
      setPendingDelete({ id, title });
    });
  }, []);

  const handlePinnedReorder = useCallback(
    (itemIds: string[], previousItemIds: string[]) => {
      // A pin the Favorites list doesn't list yet has no item there to order.
      const listed = (ids: string[]) =>
        ids.filter((id) => !isOptimisticFavoriteItemId(id));
      const order = listed(itemIds);
      const previousOrder = listed(previousItemIds);
      if (
        !favoritesDatabaseId ||
        order.every((id, index) => id === previousOrder[index])
      )
        return;
      updateFavoritesPersonalView.mutate(
        {
          databaseId: favoritesDatabaseId,
          navigation: {
            sidebarOrder: {
              viewId: favoritesOrder.activeViewId,
              ...contentSidebarSubsetReorder(order, previousOrder),
            },
          },
        },
        {
          onError: (error) =>
            reportWriteFailure(error, { label: t("sidebar.failedSaveOrder") }),
        },
      );
    },
    [
      favoritesDatabaseId,
      favoritesOrder,
      favoritesPersonalView.data?.overrides,
      updateFavoritesPersonalView,
      t,
    ],
  );
  const handleToggleFavorite = useCallback(
    (id: string, isFavorite: boolean) => {
      updateDocument.mutate(
        { id, isFavorite },
        {
          onError: (error) => {
            void queryClient.invalidateQueries({
              queryKey: ["action", "get-content-recent"],
            });
            toast.error(t("sidebar.failedUpdateFavorite"), {
              description:
                error instanceof Error
                  ? error.message
                  : t("empty.genericError"),
            });
          },
        },
      );
    },
    [queryClient, t, updateDocument],
  );

  const duplicateDocument = useActionMutation("duplicate-page", {
    skipActionQueryInvalidation: true,
    onSuccess: (_result, { documentId }) =>
      invalidateContentQueries(queryClient, [
        ...contentRowTargets(queryClient, [documentId]),
        contentFilesCollectionFilter(),
        ...SEARCH_QUERY_KEYS,
      ]),
  });
  // The new parent opens with the move and closes again if it fails.
  const { startMove, dialog: movePageDialog } = useMovePageDialog({
    onMove: (_page, { parentId }) => revealParentForCreation(parentId),
  });
  const sidebarPageActions = useMemo<SidebarPageActions>(
    () => ({
      renamePage: async (documentId, title) => {
        try {
          await updateDocument.mutateAsync({ id: documentId, title });
        } catch (error) {
          toast.error(t("sidebar.failedRenamePage"), {
            description:
              error instanceof Error ? error.message : t("empty.genericError"),
          });
          throw error;
        }
      },
      duplicatePage: (documentId) => {
        duplicateDocument.mutate(
          { documentId },
          {
            onSuccess: (result) => {
              if (result?.copiedFromLastSave?.length) {
                toast.info(t("sidebar.duplicatedFromLastSave"));
              }
            },
            onError: (error) => {
              toast.error(t("sidebar.failedDuplicatePage"), {
                description:
                  error instanceof Error
                    ? error.message
                    : t("empty.genericError"),
              });
            },
          },
        );
      },
      movePage: ({ documentId, title, spaceId }) =>
        startMove({
          documentId,
          title,
          spaceId: spaceId ?? selectedSpace?.id ?? null,
        }),
    }),
    [duplicateDocument, selectedSpace?.id, startMove, t, updateDocument],
  );
  const handleRestoreDatabase = useCallback(
    async (databaseId: string) => {
      try {
        await restoreContentDatabase.mutateAsync({ databaseId });
        toast.success(t("sidebar.databaseRestored"));
      } catch (err) {
        toast.error(t("sidebar.failedRestoreDatabase"), {
          description: isRestoreBusyError(err)
            ? t("trash.restoreBusy")
            : err instanceof Error
              ? err.message
              : t("empty.genericError"),
        });
      }
    },
    [restoreContentDatabase, t],
  );

  const handlePermanentDeleteDatabase = useCallback(
    async (documentId: string) => {
      try {
        await permanentlyDeleteDocument.mutateAsync({ id: documentId });
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-documents"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["action", "list-trashed-content-databases"],
        });
        toast.success(t("sidebar.databasePermanentlyDeleted"));
      } catch (err) {
        toast.error(t("sidebar.failedPermanentDeleteDatabase"), {
          description:
            err instanceof Error ? err.message : t("empty.genericError"),
        });
      }
    },
    [permanentlyDeleteDocument, queryClient, t],
  );

  const handleRestoreDocument = useCallback(
    async (documentId: string) => {
      try {
        await restoreDocument.mutateAsync({ id: documentId });
        toast.success(t("sidebar.pageRestored"));
      } catch (err) {
        toast.error(t("sidebar.failedRestorePage"), {
          description: isRestoreBusyError(err)
            ? t("trash.restoreBusy")
            : err instanceof Error
              ? err.message
              : t("empty.genericError"),
        });
      }
    },
    [restoreDocument, t],
  );

  const handlePermanentDeleteDocument = useCallback(
    async (documentId: string) => {
      try {
        await permanentlyDeleteDocument.mutateAsync({ id: documentId });
        toast.success(t("sidebar.pagePermanentlyDeleted"));
      } catch (err) {
        toast.error(t("sidebar.failedPermanentDeletePage"), {
          description:
            err instanceof Error ? err.message : t("empty.genericError"),
        });
      }
    },
    [permanentlyDeleteDocument, t],
  );

  const handleRemoveLocalFiles = useCallback(async () => {
    try {
      const result = await removeLocalFileSource.mutateAsync({});
      void queryClient.invalidateQueries({
        queryKey: ["action", "list-documents"],
      });
      setRemoveLocalFilesDialogOpen(false);
      toast.success(t("sidebar.localFilesRemoved"), {
        description: t("sidebar.localFilesRemovedDescription", {
          count: result.deleted,
        }),
      });
    } catch (err) {
      toast.error(t("sidebar.failedRemoveLocalFiles"), {
        description:
          err instanceof Error ? err.message : t("empty.genericError"),
      });
    }
  }, [queryClient, removeLocalFileSource, t]);

  const renderCollapsedNewButton = () =>
    selectedSpace ? (
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground"
                aria-label={`${t("sidebar.new")} — ${selectedSpace.name}`}
                disabled={createDocument.isPending || createDatabase.isPending}
              >
                <IconPlus size={16} />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{t("sidebar.new")}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent side="right" align="start" className="w-44">
          <DropdownMenuItem
            onClick={() => void handleCreatePageInSpace(selectedSpace)}
          >
            {t("sidebar.page")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => void handleCreateDatabaseInSpace(selectedSpace)}
          >
            {t("sidebar.collection")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const collapseButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
          className={cn(
            "flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground",
            drawer &&
              "relative size-11 before:absolute before:inset-y-0 before:start-0 before:-end-2",
          )}
          onClick={onToggleCollapsed}
        >
          {collapsed ? (
            <IconLayoutSidebarLeftExpand size={16} />
          ) : (
            <IconLayoutSidebarLeftCollapse size={16} />
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        {collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
      </TooltipContent>
    </Tooltip>
  );
  const collapsedSearchButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={searchTriggerRef}
          type="button"
          aria-label={t("sidebar.search")}
          variant="ghost"
          size="icon-lg"
          className="text-muted-foreground hover:text-foreground"
          onClick={handleOpenSearch}
        >
          <IconSearch size={16} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="right">{t("sidebar.search")}</TooltipContent>
    </Tooltip>
  );
  const searchButton = (
    <Button
      {...startupAnchor("sidebar-search")}
      ref={searchTriggerRef}
      type="button"
      variant="ghost"
      className={cn(
        "grid h-8 w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-0 rounded p-0 pe-2 text-sm font-normal text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground !px-0",
        drawer &&
          "h-11 grid-cols-[2.5rem_minmax(0,1fr)_auto] rounded-lg border border-border bg-background text-base hover:bg-background !pe-3",
      )}
      onClick={handleOpenSearch}
    >
      <IconSearch className="size-4 justify-self-center" />
      <span className="min-w-0 truncate text-start">{t("sidebar.search")}</span>
      <kbd className="font-sans text-[11px] font-normal text-muted-foreground/70 [@media(hover:none)]:hidden [@media(pointer:coarse)]:hidden">
        {isMac ? "⌘ K" : "Ctrl K"}
      </kbd>
    </Button>
  );
  const contentSpaceSelector = selectedSpace ? (
    <div
      {...startupAnchor("sidebar-space")}
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)_2rem] items-center gap-1 ps-2 pe-2 pt-2",
        drawer && "grid-cols-[minmax(0,1fr)_2.75rem]",
      )}
    >
      <WorkspaceSourceMenu
        onCreated={handleWorkspaceCreated}
        contentClassName="w-[var(--radix-dropdown-menu-trigger-width)] min-w-[var(--radix-dropdown-menu-trigger-width)] max-w-[calc(100vw-1rem)]"
        menuStart={
          <DropdownMenuRadioGroup
            value={selectedSpace.id}
            onValueChange={(spaceId) => {
              const space = contentSpaces.find(
                (candidate) => candidate.id === spaceId,
              );
              if (space) void handleSelectContentSpace(space);
            }}
          >
            {contentSpaces.map((space) => (
              <Tooltip key={space.id}>
                <TooltipTrigger asChild>
                  <DropdownMenuRadioItem value={space.id} className="min-w-0">
                    <span className="min-w-0 flex-1 truncate">
                      {space.name}
                    </span>
                  </DropdownMenuRadioItem>
                </TooltipTrigger>
                <TooltipContent side="right">{space.name}</TooltipContent>
              </Tooltip>
            ))}
          </DropdownMenuRadioGroup>
        }
      >
        <Button
          variant="ghost"
          className={cn(
            "grid h-8 min-w-0 grid-cols-[1.75rem_minmax(0,1fr)_1.75rem] items-center gap-0 p-0 hover:bg-sidebar-accent/60 !px-0",
            drawer && "h-11 grid-cols-[0.75rem_minmax(0,1fr)_2.5rem] text-base",
          )}
          aria-label={`${t("sidebar.contentSpace")}: ${selectedSpace.name}`}
        >
          <span className="col-start-2 min-w-0 truncate text-start">
            {selectedSpace.name}
          </span>
          <IconChevronDown className="col-start-3 size-3.5 justify-self-center" />
        </Button>
      </WorkspaceSourceMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn(
              "shrink-0 hover:bg-sidebar-accent/60",
              drawer && "size-11",
            )}
            aria-label={`${t("sidebar.new")} — ${selectedSpace.name}`}
            disabled={createDocument.isPending || createDatabase.isPending}
          >
            <IconPlus className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem
            onClick={() => void handleCreatePageInSpace(selectedSpace)}
          >
            {t("sidebar.page")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => void handleCreateDatabaseInSpace(selectedSpace)}
          >
            {t("sidebar.collection")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ) : contentSpaceState === "loading" ? (
    <div
      {...startupAnchor("sidebar-space")}
      aria-hidden="true"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)_2rem] items-center gap-1 ps-3 pe-2 pt-2"
    >
      <div className={cn("flex h-8 items-center ps-2", drawer && "h-11")}>
        <Skeleton className="h-3.5 w-24 rounded bg-sidebar-foreground/12 dark:bg-sidebar-foreground/10" />
      </div>
    </div>
  ) : null;
  const feedbackButton = (
    <FeedbackButton
      variant={collapsed ? "icon" : "sidebar"}
      side="right"
      className={cn(
        drawer &&
          "relative min-h-11 text-sm before:absolute before:inset-y-0 before:-inset-x-2",
      )}
    />
  );
  const toggleSection = (id: SidebarSectionId) => {
    setStoredCollapsedSections((current) => {
      const normalized = normalizeCollapsedSections(current);
      return {
        ...normalized,
        [id]: !normalized[id],
      };
    });
  };

  // The Files list's own boxes, holding the rows it last drew.
  const renderTreeSkeleton = () => (
    <div className="min-w-0 pb-1">
      <div
        aria-hidden="true"
        className="grid min-w-0 gap-0.5 overflow-x-hidden py-1 ps-1"
      >
        <SidebarRowsSkeleton
          framed={false}
          rows={sidebarLayoutHint.files?.rows ?? 3}
          more={sidebarLayoutHint.files?.more}
          firstRowProps={startupAnchor("sidebar-files-first-row")}
        />
      </div>
    </div>
  );

  const renderWorkspaceRoot = (
    space: ContentSpaceSummary,
    reorder?: ContentFilesSidebarRenderReorder,
    compact = false,
  ) => (
    <WorkspaceSidebarItem
      space={space}
      selected={selectedSpace?.id === space.id}
      expanded={compact || expandedWorkspaceIds.includes(space.id)}
      compact={compact}
      localFileMode={localFileMode}
      deferInitialReadUntilDocumentId={
        activeDocumentId &&
        navigationContextQuery.data?.workspaceFilesDatabaseId ===
          space.filesDatabaseId
          ? activeDocumentId
          : null
      }
      reorder={reorder}
      createDocumentPending={createDocument.isPending}
      createDatabasePending={createDatabase.isPending}
      activeDocumentId={sidebarActiveDocumentId}
      expandedDocumentIds={visibleExpandedDocumentIds}
      documentMetadata={documentMetadata}
      activePathDocuments={
        activePathDocuments.some(
          (document) =>
            document.databaseMembership?.databaseId === space.filesDatabaseId,
        )
          ? activePathDocuments
          : []
      }
      onDocumentExpandedChange={handleDocumentToggled}
      onToggleExpanded={() =>
        updateExpandedWorkspaceIds((current) =>
          toggleExpandedWorkspaceIds(current, space.id),
        )
      }
      onActivate={(nextSpace, documentId) =>
        void handleSelectContentSpace(nextSpace, documentId)
      }
      onCreatePageInSpace={(nextSpace) =>
        void handleCreatePageInSpace(nextSpace)
      }
      onCreateDatabaseInSpace={(nextSpace) =>
        void handleCreateDatabaseInSpace(nextSpace)
      }
      onCreateChildPage={async (nextSpace, item) => {
        if (!(await selectSpaceForCreation(nextSpace))) return;
        await handleCreatePage(
          item.document.id,
          nextSpace.id,
          undefined,
          nextSpace.filesDatabaseId,
        );
      }}
      onCreateChildDatabase={async (nextSpace, item) => {
        if (!(await selectSpaceForCreation(nextSpace))) return;
        await handleCreateDatabase(item.document.id, nextSpace.id);
      }}
      onDeleteItem={(item) =>
        requestDelete(
          item.document.id,
          item.document.title || t("sidebar.untitled"),
        )
      }
      onToggleFavorite={(item) =>
        handleToggleFavorite(item.document.id, !item.document.isFavorite)
      }
      filesPlaceholder={compact ? sidebarLayoutHint.files : undefined}
      onFilesRootShown={compact ? rememberFilesRoot : undefined}
      filesBranchPlaceholders={compact ? sidebarLayoutHint.branches : undefined}
      onFilesBranchShown={compact ? rememberFilesBranch : undefined}
    />
  );

  const renderWorkspaceNavigation = () => (
    <div className="mb-2 min-w-0 overflow-x-hidden">
      {contentSpaceState === "ready" && selectedSpace ? (
        <div className="grid gap-1">
          {renderWorkspaceRoot(selectedSpace, undefined, true)}
        </div>
      ) : contentSpaceState === "loading" ? (
        renderTreeSkeleton()
      ) : (
        <QueryErrorState
          compact
          onRetry={handleRetryContentSpaces}
          retrying={
            contentSpacesQuery.isFetching || ensureContentSpaces.isPending
          }
        />
      )}
    </div>
  );

  const renderTrashSection = () => {
    const trashActive = location.pathname.startsWith("/trash");
    return (
      <div
        className={cn(
          "shrink-0 border-t border-border/70 px-2 py-2",
          drawer && "py-0",
        )}
      >
        <Link
          to="/trash"
          aria-current={trashActive ? "page" : undefined}
          className={cn(
            sidebarRowClassName(trashActive, drawer),
            "ms-1",
            drawer &&
              "relative ms-0 h-11 min-h-11 gap-2 py-0 ps-2 text-sm before:absolute before:inset-y-0 before:-inset-x-2",
          )}
          onClick={onNavigate}
        >
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center",
              drawer && "size-4",
            )}
          >
            <IconTrash className="size-4 text-muted-foreground" />
          </span>
          <span className="truncate">{t("sidebar.trash")}</span>
        </Link>
      </div>
    );

    /* i18n-copy-ignore legacy fallback retained until the dedicated route is proven */
    const collapsed = collapsedSections.trash;

    return (
      <div className="mt-3 pt-2">
        <div className="px-2">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? t("sidebar.expand") : t("sidebar.collapse")} ${t("sidebar.trash")}`}
            className="group/trash flex h-7 w-full min-w-0 items-center rounded-md px-1 text-start text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:bg-accent/40 hover:text-foreground"
            onClick={() => toggleSection("trash")}
          >
            <span className="flex size-7 shrink-0 items-center justify-center">
              <span className="relative size-3.5">
                <IconTrash
                  aria-hidden="true"
                  className="absolute inset-0 size-3.5 transition-opacity group-hover/trash:opacity-0 group-focus-visible/trash:opacity-0"
                />
                <IconChevronRight
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-0 size-3.5 opacity-0 transition-[opacity,transform] group-hover/trash:opacity-100 group-focus-visible/trash:opacity-100 rtl:-scale-x-100",
                    !collapsed && "rotate-90",
                  )}
                />
              </span>
            </span>
            <span className="min-w-0 flex-1 truncate">
              {t("sidebar.trash")}
            </span>
          </button>
        </div>
        {!collapsed && (
          <div className="px-1 py-1">
            {trashedPageItems.map((document) => {
              const title = document.title || t("sidebar.untitled");
              return (
                <div
                  key={document.documentId}
                  className="group flex min-w-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                >
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("sidebar.restorePageNamed", { title })}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
                        disabled={restoreDocument.isPending}
                        onClick={() =>
                          void handleRestoreDocument(document.documentId)
                        }
                      >
                        <IconRestore size={14} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("sidebar.restorePage")}</TooltipContent>
                  </Tooltip>
                  <AlertDialog>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <AlertDialogTrigger asChild>
                          <button
                            type="button"
                            aria-label={t(
                              "sidebar.deletePageNamedPermanently",
                              {
                                title,
                              },
                            )}
                            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                            disabled={permanentlyDeleteDocument.isPending}
                          >
                            <IconTrashX size={14} />
                          </button>
                        </AlertDialogTrigger>
                      </TooltipTrigger>
                      <TooltipContent>
                        {t("sidebar.deletePermanently")}
                      </TooltipContent>
                    </Tooltip>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>
                          {t("sidebar.deletePagePermanentlyQuestion")}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          {t("sidebar.deletePagePermanentlyDescription", {
                            title,
                          })}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>
                          {t("comments.cancel")}
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          onClick={() =>
                            void handlePermanentDeleteDocument(
                              document.documentId,
                            )
                          }
                        >
                          {t("sidebar.deletePermanently")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              );
            })}
            {trashedPageItems.length === 0 && trashItems.length === 0 ? (
              <div className="px-2 py-1.5 text-sm text-muted-foreground">
                {t("sidebar.trashEmpty")}
              </div>
            ) : null}
            {trashItems.map((database) => {
              const title = database.title || t("editor.untitledDatabase");
              return (
                <div
                  key={database.databaseId}
                  className="group flex min-w-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                >
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("sidebar.restoreDatabaseNamed", {
                          title,
                        })}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
                        disabled={restoreContentDatabase.isPending}
                        onClick={() =>
                          void handleRestoreDatabase(database.databaseId)
                        }
                      >
                        <IconRestore size={14} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      {t("sidebar.restoreDatabase")}
                    </TooltipContent>
                  </Tooltip>
                  {database.canPermanentlyDelete && (
                    <AlertDialog>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <AlertDialogTrigger asChild>
                            <button
                              type="button"
                              aria-label={t(
                                "sidebar.deleteDatabaseNamedPermanently",
                                { title },
                              )}
                              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                              disabled={permanentlyDeleteDocument.isPending}
                            >
                              <IconTrashX size={14} />
                            </button>
                          </AlertDialogTrigger>
                        </TooltipTrigger>
                        <TooltipContent>
                          {t("sidebar.deletePermanently")}
                        </TooltipContent>
                      </Tooltip>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("sidebar.deleteDatabasePermanentlyQuestion")}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("sidebar.deleteDatabasePermanentlyDescription", {
                              title,
                            })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>
                            {t("comments.cancel")}
                          </AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() =>
                              void handlePermanentDeleteDatabase(
                                database.documentId,
                              )
                            }
                          >
                            {t("sidebar.deletePermanently")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const createDiscardDialog = (
    <AlertDialog
      open={pendingCreateDiscard !== null}
      onOpenChange={(open) => {
        if (!open) setPendingCreateDiscard(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("sidebar.discardFailedCreatePageQuestion")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("sidebar.discardFailedCreatePageDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("comments.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={discardPendingCreate}
          >
            {t("editor.discardSuggestionDraft")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  if (collapsed) {
    return (
      <div className="agent-layout-left-drawer flex h-full w-14 flex-col items-center border-e border-border bg-sidebar transition-[width] duration-200 ease-out">
        <AppSidebarHeader
          brandName="Content"
          appId="content"
          brandHref="/home"
          collapsed
          onBrandClick={onToggleCollapsed}
        />
        <div className="flex flex-col items-center gap-1 px-2 py-3">
          {renderCollapsedNewButton()}
          {collapsedSearchButton}
        </div>
        <div className="mt-auto shrink-0 w-full">
          <AppSidebarFooter
            collapsed
            collapsible={false}
            feedback={feedbackButton}
            orgSwitcher={
              <OrgSwitcher
                compact
                reserveSpace
                className="!size-9 !p-0 [&>svg]:!size-4 !bg-transparent !text-primary hover:!bg-accent/60 hover:!text-primary"
              />
            }
            footerExtras={
              <>
                {isCodeMode ? <DevDatabaseLink /> : null}
                {collapseButton}
              </>
            }
          />
        </div>
        {createDiscardDialog}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "agent-layout-left-drawer relative flex h-full min-h-0 flex-col border-e border-border bg-sidebar",
        !isResizing && "transition-[width] duration-200 ease-out",
        width === undefined && "w-full",
        drawer && "[&>[data-sidebar-footer-feedback-row]]:pb-0",
      )}
      style={width === undefined ? undefined : { width, flexShrink: 0 }}
    >
      {/* Header */}
      <AppSidebarHeader
        brandName="Content"
        appId="content"
        brandHref="/home"
        collapsed={false}
        onBrandClick={onToggleCollapsed}
        className={drawer ? "h-12 [&>a]:min-h-11" : undefined}
      />
      {contentSpaceSelector}
      <div className="shrink-0 ps-2 pe-2 py-2">{searchButton}</div>

      <SidebarPageActionsProvider value={sidebarPageActions}>
        <SidebarListFrame>
          {selectedSpace || contentSpaceState === "loading" ? (
            <PersonalSidebarSections
              spaceId={selectedSpaceId}
              pinnedCount={pinnedCount}
              pinnedError={
                favoritesDatabase.isError || favoritesPersonalView.isError
              }
              renderFiles={renderWorkspaceNavigation}
              activeDocumentId={sidebarActiveDocumentId}
              onNavigate={onNavigate}
              onToggleFavorite={handleToggleFavorite}
              reorderLabels={sidebarReorderLabels}
              layoutHint={sidebarLayoutHint}
              onLayoutShown={rememberLayout}
              seeAllHrefs={
                selectedSpace
                  ? {
                      pinned: `/favorites?spaceId=${encodeURIComponent(selectedSpace.id)}`,
                      recent: `/favorites?view=recent&spaceId=${encodeURIComponent(selectedSpace.id)}`,
                      files: `/page/${selectedSpace.filesDocumentId}`,
                    }
                  : null
              }
              renderPinned={(limit) => {
                const serverOrdered = favoritesOrder.order.mode !== "custom";
                const renderedItems = (
                  serverOrdered
                    ? favoriteItems
                    : contentSidebarOrderedItems(
                        favoriteItems,
                        favoritesOrder.order,
                      )
                ).slice(0, limit);
                return favoritesDatabase.isError ||
                  favoritesPersonalView.isError ? (
                  <QueryErrorState
                    compact
                    onRetry={() => {
                      void favoritesDatabase.refetch();
                      void favoritesPersonalView.refetch();
                    }}
                  />
                ) : (
                  <ContentFilesSidebarView
                    data={
                      pinnedData
                        ? {
                            ...pinnedData,
                            items: renderedItems,
                          }
                        : undefined
                    }
                    overrides={favoritesPersonalView.data?.overrides}
                    sidebarOrder={favoritesOrder.order}
                    serverOrdered={serverOrdered}
                    isLoading={
                      !firstPinsOnly &&
                      (favoritesDatabase.isLoading ||
                        favoritesPersonalView.isLoading)
                    }
                    activeDocumentId={sidebarActiveDocumentId}
                    manualReorder={{
                      labels: sidebarReorderLabels,
                      onReorder: (itemIds) =>
                        handlePinnedReorder(
                          itemIds,
                          renderedItems.map((item) => item.id),
                        ),
                    }}
                    onOpenItem={(item) => {
                      const space = contentSpaces.find(
                        (candidate) =>
                          candidate.filesDatabaseId ===
                          item.workspaceFilesDatabaseId,
                      );
                      if (!space || selectedSpace?.id === space.id) {
                        onNavigate?.();
                        return false;
                      }
                      void handleSelectContentSpace(space, item.document.id);
                      onNavigate?.();
                      return true;
                    }}
                    onCreateChildPage={(item) =>
                      void handleCreatePage(item.document.id)
                    }
                    onCreateChildDatabase={(item) =>
                      void handleCreateDatabase(item.document.id)
                    }
                    onDeleteItem={(item) =>
                      requestDelete(
                        item.document.id,
                        item.document.title || t("sidebar.untitled"),
                      )
                    }
                    onToggleFavorite={(item) =>
                      handleToggleFavorite(item.document.id, false)
                    }
                    scroll={false}
                    labels={{
                      noMatchesLabel: t("database.noRowsMatchThisView"),
                      clearLabel: t("database.clearSearchAndFilters"),
                      navigationLabel: t("sidebar.pinned"),
                      untitledLabel: t("sidebar.untitled"),
                    }}
                  />
                );
              }}
            />
          ) : drawer ? (
            <SidebarDrawerList>{renderWorkspaceNavigation()}</SidebarDrawerList>
          ) : (
            renderWorkspaceNavigation()
          )}
        </SidebarListFrame>
      </SidebarPageActionsProvider>

      {renderTrashSection()}

      <div className="shrink-0">
        <ExtensionSlot
          id="content.sidebar.bottom"
          context={{
            documentId: activeDocumentId,
            documentTitle: activeDocument?.title ?? null,
            documentSource: activeDocument?.source ?? null,
            localFileMode,
          }}
          className="px-2 py-2"
          toolClassName="overflow-hidden rounded-md"
        />
      </div>

      <AppSidebarFooter
        collapsed={false}
        collapsible={false}
        feedback={feedbackButton}
        className={
          drawer ? "py-0 [&>[data-sidebar-footer-utilities]]:gap-0" : undefined
        }
        orgSwitcher={
          <OrgSwitcher
            reserveSpace
            className={cn(
              "min-w-0 flex-1 !bg-transparent !text-primary hover:!bg-accent/60 hover:!text-primary",
              drawer &&
                "relative min-h-11 before:absolute before:inset-y-0 before:-start-2 before:end-0",
            )}
          />
        }
        footerExtras={
          <>
            {isCodeMode ? <DevDatabaseLink /> : null}
            {collapseButton}
          </>
        }
      />

      {movePageDialog}

      {createDiscardDialog}

      {/* Resize handle */}
      {onResize && width !== undefined && (
        <div
          className={cn(
            "absolute top-0 end-0 w-1 h-full cursor-col-resize hover:bg-primary/20 active:bg-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            isResizing && "bg-primary/30",
          )}
          role="separator"
          tabIndex={0}
          aria-label={t("sidebar.resize")}
          aria-orientation="vertical"
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={width}
          onKeyDown={(event) => {
            let nextWidth: number;
            switch (event.key) {
              case "ArrowLeft":
                nextWidth = width - 10;
                break;
              case "ArrowRight":
                nextWidth = width + 10;
                break;
              case "Home":
                if (minWidth === undefined) return;
                nextWidth = minWidth;
                break;
              case "End":
                if (maxWidth === undefined) return;
                nextWidth = maxWidth;
                break;
              default:
                return;
            }
            event.preventDefault();
            onResize(nextWidth);
          }}
          onMouseDown={handleMouseDown}
        />
      )}
      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (open) return;
          setPendingDelete(null);
          const confirmedDeleteId = confirmedDeleteIdRef.current;
          confirmedDeleteIdRef.current = null;
          if (confirmedDeleteId) {
            afterBodyPointerUnlock(() => {
              void handleDelete(confirmedDeleteId);
            });
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("sidebar.deletePageQuestion")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? t("sidebar.deletePageDescription", {
                    title: pendingDelete.title,
                  })
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("comments.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={
                deleteDocument.isPending || deleteContentDatabase.isPending
              }
              onClick={() => {
                confirmedDeleteIdRef.current = pendingDelete?.id ?? null;
              }}
            >
              {t("database.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={removeLocalFilesDialogOpen}
        onOpenChange={setRemoveLocalFilesDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("sidebar.removeLocalFilesQuestion")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("sidebar.removeLocalFilesDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("comments.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={removeLocalFileSource.isPending}
              onClick={(event) => {
                event.preventDefault();
                void handleRemoveLocalFiles();
              }}
            >
              {t("sidebar.removeLocalFilesFromSidebar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
