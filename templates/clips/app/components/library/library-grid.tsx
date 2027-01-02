import { trackEvent } from "@agent-native/core/client/analytics";
import {
  getBrowserTabId,
  setClientAppState,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { normalizeDocumentTitle } from "@agent-native/core/shared";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import { withLibrarySource } from "@shared/library-filters";
import { sendRecordingBatches } from "@shared/recording-batch";
import { IconAlertTriangle, IconFilter, IconPhoto } from "@tabler/icons-react";
import {
  type DragEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";

import { CreateFolderDialog } from "@/components/library/create-folder-dialog";
import { ShareRecordingDialog } from "@/components/player/share-dialog";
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
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useDropVideoUpload } from "@/hooks/use-drop-video-upload";
import type { VideoStorageGateIssue } from "@/hooks/use-drop-video-upload";
import {
  useFolders,
  useOrganizations,
  useInfiniteRecordings,
  useLibraryFilterSummary,
  useRecordingsCount,
  useTrashRecording,
  useArchiveRecording,
  useSetRecordingsVisibility,
  useRestoreRecording,
  useMoveRecording,
  useAddRecordingToSpace,
  useSpaces,
  type ListRecordingsArgs,
  type RecordingSummary,
  dedupeRecordingsById,
} from "@/hooks/use-library";
import { useUploadVideoPicker } from "@/hooks/use-upload-video-picker";
import {
  fetchVideoStorageStatus,
  useVideoStorageStatus,
} from "@/hooks/use-video-storage-status";
import { OPEN_CREATE_FOLDER_EVENT } from "@/lib/command-events";
import {
  LocalCopyInUseError,
  retryRecordingUploadFromBackup,
} from "@/lib/recording-retry";
import { sendRecordingVisibility } from "@/lib/recording-visibility-batch";
import { cn } from "@/lib/utils";
import { resolveVideoMimeType } from "@/lib/video-metadata";

import {
  BulkActionToolbar,
  type BulkMoveTarget,
  type BulkVisibility,
} from "./bulk-action-toolbar";
import { DroppedUploadCard } from "./dropped-upload-card";
import { AppEmptyState, EmptyState } from "./empty-state";
import { FilterChips, type FilterChip } from "./filter-chips";
import { FolderCard } from "./folder-card";
import { buildLibraryActionHrefs } from "./library-action-hrefs";
import { LibraryFilterButton, useLibraryFilter } from "./library-filters";
import {
  PageBreadcrumb,
  PageHeader,
  type PageBreadcrumbItem,
} from "./page-header";
import { RecordingCard } from "./recording-card";
import { SearchBar } from "./search-bar";
import { SortMenu, type SortKey } from "./sort-menu";

interface LibraryGridProps {
  view: "library" | "shared" | "space" | "archive" | "trash" | "all";
  /** "image" narrows the same list to screenshots; defaults to everything. */
  kind?: "video" | "image" | "all";
  folderId?: string | null;
  spaceId?: string | null;
  emptyKind?: "library" | "shared" | "folder" | "space" | "archive" | "trash";
  title?: string;
  breadcrumbItems?: readonly PageBreadcrumbItem[];
  filterable?: boolean;
  extraActions?: React.ReactNode;
}

function Skeleton() {
  return (
    <div className="animate-pulse rounded-lg border border-border/60 bg-card overflow-hidden">
      <div className="aspect-video bg-muted" />
      <div className="p-3 space-y-2">
        <div className="h-3.5 w-3/4 rounded bg-muted" />
        <div className="h-3 w-1/2 rounded bg-muted" />
      </div>
    </div>
  );
}

const PAGE_SIZE = 20;

interface FolderTargetRow {
  id: string;
  parentId: string | null;
  name: string;
}

type CreateFolderTarget =
  | { kind: "single"; recording: RecordingSummary }
  | { kind: "bulk"; recordingIds: string[] };

function LibraryCanvasContextMenu({
  enabled,
  onCreateFolder,
  uploadHref,
  importLoomHref,
  children,
}: {
  enabled: boolean;
  onCreateFolder: () => void;
  uploadHref: string;
  importLoomHref: string;
  children: ReactElement;
}) {
  const t = useT();
  const { input, openUploadPicker } = useUploadVideoPicker();

  if (!enabled) return children;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem
          onSelect={() => {
            setTimeout(onCreateFolder, 0);
          }}
        >
          {t("navigation.newFolder")}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          onSelect={(event) => {
            event.preventDefault();
            openUploadPicker(uploadHref);
          }}
        >
          {t("preRecord.uploadVideo")}
        </ContextMenuItem>
        <ContextMenuItem asChild>
          <Link to={importLoomHref}>{t("preRecord.importLoom")}</Link>
        </ContextMenuItem>
      </ContextMenuContent>
      {input}
    </ContextMenu>
  );
}

function buildMoveTargets(
  folders: FolderTargetRow[],
  currentFolderId: string | null,
  rootLabel: string,
): BulkMoveTarget[] {
  const byParent = new Map<string | null, FolderTargetRow[]>();
  for (const folder of folders) {
    const parentId = folder.parentId ?? null;
    byParent.set(parentId, [...(byParent.get(parentId) ?? []), folder]);
  }

  const targets: BulkMoveTarget[] = [{ id: null, name: rootLabel }];
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of byParent.get(parentId) ?? []) {
      targets.push({
        id: folder.id,
        name: folder.name,
        depth,
        disabled: folder.id === currentFolderId,
      });
      walk(folder.id, depth + 1);
    }
  };

  walk(null, 0);
  return targets;
}

export function LibraryGrid({
  view,
  kind = "all",
  folderId = null,
  spaceId = null,
  emptyKind,
  title,
  breadcrumbItems,
  filterable = false,
  extraActions,
}: LibraryGridProps) {
  const t = useT();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("q")?.trim() || "";
  const recordingsHeading =
    kind === "image" ? t("navigation.screenshots") : t("navigation.recordings");
  const [sort, setSort] = useState<SortKey>("recent");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);
  const selectionMode = selected.size > 0;
  const [sharingRec, setSharingRec] = useState<RecordingSummary | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [confirmPublicOpen, setConfirmPublicOpen] = useState(false);
  const [createFolderTarget, setCreateFolderTarget] =
    useState<CreateFolderTarget | null>(null);
  const [isBulkPending, setIsBulkPending] = useState(false);
  const [trashingIds, setTrashingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const markTrashing = useCallback((ids: readonly string[], on: boolean) => {
    setTrashingIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }, []);
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
  const nextPageInFlightRef = useRef<string | null>(null);
  const initialPreloadRequestRef = useRef<string | null>(null);
  const [isLargeViewport, setIsLargeViewport] = useState(false);
  const libraryFilter = useLibraryFilter();
  const filterQuery = filterable ? libraryFilter.query : undefined;
  const handleSortChange = useCallback(
    (nextSort: SortKey) => {
      setSort(nextSort);
      trackEvent("recording_sort_changed", {
        app_name: "clips",
        template_name: "clips",
        surface: view,
        sort: nextSort,
      });
    },
    [view],
  );
  const selectionStateKey = useMemo(() => `selection:${getBrowserTabId()}`, []);
  const pageBreadcrumbItems =
    breadcrumbItems ?? (title ? [{ label: title }] : []);
  const { uploadHref, importLoomHref } = buildLibraryActionHrefs({
    folderId,
    spaceId,
  });

  useEffect(() => {
    if (!title) return;
    const nextTitle = `${normalizeDocumentTitle(title, "Clips")} — Clips`;
    const previousTitle = document.title;
    document.title = nextTitle;
    return () => {
      if (document.title === nextTitle) document.title = previousTitle;
    };
  }, [title]);

  useEffect(() => {
    setSelected(new Set());
    setLastSelectedId(null);
  }, [view, kind, folderId, spaceId, filterQuery, searchQuery, sort]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsLargeViewport(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const handleOpenCreateFolder = () => setCreateFolderOpen(true);
    window.addEventListener(OPEN_CREATE_FOLDER_EVENT, handleOpenCreateFolder);
    return () =>
      window.removeEventListener(
        OPEN_CREATE_FOLDER_EVENT,
        handleOpenCreateFolder,
      );
  }, []);

  const countArgs = useMemo(
    () => ({
      view,
      kind,
      folderId: folderId ?? null,
      spaceId: spaceId ?? null,
      ...(filterQuery === undefined ? {} : { filters: filterQuery }),
      ...(searchQuery ? { search: searchQuery } : {}),
    }),
    [view, kind, folderId, spaceId, filterQuery, searchQuery],
  );
  const { data: totalCount } = useRecordingsCount(countArgs);
  const { data: filterSummary } = useLibraryFilterSummary(countArgs, {
    enabled: filterable,
  });
  const filterHidden = filterSummary?.counts.hiddenByPinned ?? 0;
  const filtering = filterable && !libraryFilter.isDefault;
  const filterInUse = filtering || (filterable && filterHidden > 0);
  const showAllSources = () =>
    libraryFilter.setState(withLibrarySource(libraryFilter.state, "all"));

  const args: ListRecordingsArgs = useMemo(
    () => ({
      view,
      kind,
      folderId: folderId ?? null,
      spaceId: spaceId ?? null,
      ...(filterQuery === undefined ? {} : { filters: filterQuery }),
      ...(searchQuery ? { search: searchQuery } : {}),
      sort,
      limit: PAGE_SIZE,
    }),
    [view, kind, folderId, spaceId, filterQuery, searchQuery, sort],
  );

  const totalKnown = typeof totalCount === "number";
  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = useInfiniteRecordings(args, totalKnown ? totalCount : undefined);

  const requestKey = JSON.stringify(args);
  const fetchNextPageIfIdle = useCallback(() => {
    if (nextPageInFlightRef.current === requestKey) return;
    nextPageInFlightRef.current = requestKey;
    const releaseRequest = () => {
      if (nextPageInFlightRef.current === requestKey) {
        nextPageInFlightRef.current = null;
      }
    };
    void fetchNextPage().then(releaseRequest, releaseRequest);
  }, [fetchNextPage, requestKey]);

  useEffect(() => {
    if (
      !isLargeViewport ||
      isLoading ||
      !hasNextPage ||
      isFetchingNextPage ||
      data?.pages.length !== 1 ||
      initialPreloadRequestRef.current === requestKey
    ) {
      return;
    }
    initialPreloadRequestRef.current = requestKey;
    fetchNextPageIfIdle();
  }, [
    data?.pages.length,
    fetchNextPageIfIdle,
    hasNextPage,
    isFetchingNextPage,
    isLargeViewport,
    isLoading,
    requestKey,
  ]);

  useEffect(() => {
    const root = scrollRootRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (
      !root ||
      !sentinel ||
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          fetchNextPageIfIdle();
        }
      },
      { root, rootMargin: "320px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    data?.pages.length,
    fetchNextPageIfIdle,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
  ]);

  const trashRecording = useTrashRecording();
  const archiveRecording = useArchiveRecording();
  const restoreRecording = useRestoreRecording();
  const setVisibility = useSetRecordingsVisibility();
  const moveRecording = useMoveRecording();
  const addRecordingToSpace = useAddRecordingToSpace();
  const canManageRecordings = view !== "shared";
  const canMoveSelection = view === "library" || view === "space";
  const canUploadByDrop = canMoveSelection;
  const [storageGateIssue, setStorageGateIssue] =
    useState<VideoStorageGateIssue | null>(null);
  const storageStatus = useVideoStorageStatus(storageGateIssue !== null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragDepthRef = useRef(0);
  const { uploads, uploadFiles } = useDropVideoUpload(
    { spaceId, folderId },
    setStorageGateIssue,
  );
  const activeUploadIds = useMemo(
    () =>
      new Set(
        uploads
          .map((upload) => upload.recordingId)
          .filter((id): id is string => Boolean(id)),
      ),
    [uploads],
  );
  const recordings = useMemo(
    () =>
      dedupeRecordingsById(
        data?.pages.flatMap((page) => page.recordings) ?? [],
      ).filter((recording) => !activeUploadIds.has(recording.id)),
    [activeUploadIds, data?.pages],
  );
  const { data: organizations } = useOrganizations({
    enabled: canMoveSelection,
  });
  const currentOrganizationId =
    organizations?.currentId ?? organizations?.organizations?.[0]?.id;
  const { data: spaceData } = useSpaces(currentOrganizationId, {
    enabled: canMoveSelection && Boolean(currentOrganizationId),
  });
  const { data: scopedFolders, isLoading: isFoldersLoading } = useFolders(
    {
      organizationId: currentOrganizationId,
      spaceId: view === "space" ? (spaceId ?? null) : null,
    },
    {
      enabled:
        canMoveSelection &&
        Boolean(currentOrganizationId) &&
        (view !== "space" || Boolean(spaceId)),
    },
  );
  const visibleFolders = useMemo(
    () =>
      (view === "library" || view === "space") && !filtering
        ? ((scopedFolders?.folders ?? []) as FolderTargetRow[]).filter(
            (folder) =>
              (folder.parentId ?? null) === (folderId ?? null) &&
              (!searchQuery ||
                folder.name.toLowerCase().includes(searchQuery.toLowerCase())),
          )
        : [],
    [filtering, folderId, scopedFolders, searchQuery, view],
  );
  const isEmptyState =
    !searchQuery &&
    !isLoading &&
    !(view !== "shared" && isFoldersLoading) &&
    !isError &&
    recordings.length === 0 &&
    visibleFolders.length === 0 &&
    uploads.length === 0 &&
    !filterInUse;
  const selectedIds = useMemo(() => Array.from(selected), [selected]);
  const selectedRecordings = useMemo(
    () => (selected.size ? recordings.filter((r) => selected.has(r.id)) : []),
    [recordings, selected],
  );
  const moveTargets = useMemo(
    () =>
      canMoveSelection
        ? buildMoveTargets(
            ((scopedFolders?.folders ?? []) as FolderTargetRow[]).map(
              (folder) => ({
                id: folder.id,
                parentId: folder.parentId ?? null,
                name: folder.name,
              }),
            ),
            folderId ?? null,
            view === "space"
              ? t("libraryGrid.spaceRoot")
              : t("libraryGrid.libraryRoot"),
          )
        : [],
    [canMoveSelection, folderId, scopedFolders, t, view],
  );

  useEffect(() => {
    const state =
      selectedIds.length > 0
        ? {
            type: "recordings",
            recordingIds: selectedIds,
            view,
            folderId: folderId ?? null,
            spaceId: spaceId ?? null,
          }
        : null;

    void setClientAppState(selectionStateKey, state, {
      keepalive: true,
      requestSource: "clips-library-selection",
    }).catch(() => {});
  }, [folderId, selectedIds, selectionStateKey, spaceId, view]);

  useEffect(() => {
    return () => {
      void setClientAppState(selectionStateKey, null, {
        keepalive: true,
        requestSource: "clips-library-selection",
      }).catch(() => {});
    };
  }, [selectionStateKey]);

  const handleToggleSelect = useCallback(
    (id: string, shiftKey = false) => {
      setSelected((prev) => {
        if (shiftKey && lastSelectedId && lastSelectedId !== id) {
          const ids = recordings.map((r) => r.id);
          const fromIndex = ids.indexOf(lastSelectedId);
          const toIndex = ids.indexOf(id);
          if (fromIndex !== -1 && toIndex !== -1) {
            const [start, end] =
              fromIndex < toIndex ? [fromIndex, toIndex] : [toIndex, fromIndex];
            const next = new Set(prev);
            for (let i = start; i <= end; i++) next.add(ids[i]);
            return next;
          }
        }
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      setLastSelectedId(id);
    },
    [lastSelectedId, recordings],
  );

  const allSelected =
    recordings.length > 0 && recordings.every(({ id }) => selected.has(id));

  const toggleSelectAll = useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev);
      const visibleIds = recordings.map(({ id }) => id);
      const allVisibleSelected = visibleIds.every((id) => prev.has(id));

      for (const id of visibleIds) {
        if (allVisibleSelected) next.delete(id);
        else next.add(id);
      }

      return next;
    });
    setLastSelectedId(null);
  }, [recordings]);

  const clearSelection = () => {
    setSelected(new Set());
    setLastSelectedId(null);
  };

  const addToSpace = async (clips: RecordingSummary[], destination: string) => {
    if (isBulkPending || addRecordingToSpace.isPending) return;
    const ids: string[] = [];
    const existing: string[] = [];
    for (const clip of clips) {
      if (clip.spaceIds.includes(destination)) existing.push(clip.id);
      else ids.push(clip.id);
    }
    if (!ids.length) return;
    setIsBulkPending(true);
    try {
      const { succeededIds, failedCount, firstError } =
        await sendRecordingBatches(ids, (recordingIds) =>
          addRecordingToSpace.mutateAsync({
            recordingIds,
            spaceId: destination,
            op: "add",
          }),
        );
      if (succeededIds.length > 0) {
        toast.success(
          t("libraryGrid.addedToSpace", { count: succeededIds.length }),
        );
      }
      if (succeededIds.length || existing.length) {
        setSelected((prev) => {
          const next = new Set(prev);
          existing.forEach((id) => next.delete(id));
          succeededIds.forEach((id) => next.delete(id));
          return next;
        });
      }
      if (failedCount > 0) {
        toast.error(t("libraryGrid.addToSpaceFailed", { count: failedCount }), {
          description: firstError ?? undefined,
        });
      }
    } finally {
      setIsBulkPending(false);
    }
  };
  const spaceActions =
    canMoveSelection && currentOrganizationId && spaceData.spaces.length > 0
      ? {
          spaces: spaceData.spaces,
          add: addToSpace,
          isPending: isBulkPending || addRecordingToSpace.isPending,
        }
      : undefined;

  const moveRecordings = async (
    ids: string[],
    targetFolderId: string | null,
  ) => {
    if (ids.length === 0) return;
    setIsBulkPending(true);
    try {
      await moveRecording.mutateAsync({
        ids,
        folderId: targetFolderId,
      });
      toast.success(t("libraryGrid.clipsMoved", { count: ids.length }));
      clearSelection();
    } catch (err: any) {
      toast.error(err?.message ?? t("libraryGrid.moveFailed"));
    } finally {
      setIsBulkPending(false);
    }
  };

  const setSelectedVisibility = async (visibility: BulkVisibility) => {
    const targets = selectedRecordings;
    const notLoaded = selected.size - targets.length;
    if (selected.size === 0) return;
    setIsBulkPending(true);
    try {
      const { succeededIds, failedCount, firstError, heldForRedactions } =
        await sendRecordingVisibility(targets, visibility, (resourceIds) =>
          setVisibility.mutateAsync({
            resourceType: "recording",
            resourceIds,
            visibility,
          }),
        );
      if (succeededIds.length > 0) {
        toast.success(
          t("libraryGrid.clipsVisibilityChanged", {
            count: succeededIds.length,
            visibility: t(`shareUi.visibility.${visibility}.label`),
          }),
        );
        setSelected((prev) => {
          const next = new Set(prev);
          succeededIds.forEach((id) => next.delete(id));
          return next;
        });
      }
      if (heldForRedactions > 0) {
        toast.warning(t("shareDialog.redactionsPendingTitle"), {
          description: t("libraryGrid.clipsVisibilityHeldForRedactions", {
            count: heldForRedactions,
          }),
        });
      }
      if (failedCount + notLoaded > 0) {
        toast.error(
          t("libraryGrid.clipsVisibilityFailed", {
            count: failedCount + notLoaded,
          }),
          { description: firstError ?? undefined },
        );
      }
    } finally {
      setIsBulkPending(false);
    }
  };

  const requestSelectedVisibility = (visibility: BulkVisibility) => {
    if (visibility === "public") setConfirmPublicOpen(true);
    else void setSelectedVisibility(visibility);
  };

  const moveSelected = (targetFolderId: string | null) =>
    moveRecordings(selectedIds, targetFolderId);

  const moveSingle = async (
    rec: RecordingSummary,
    targetFolderId: string | null,
  ) => {
    try {
      await moveRecording.mutateAsync({
        id: rec.id,
        folderId: targetFolderId,
      });
      toast.success(t("libraryGrid.clipsMoved", { count: 1 }));
    } catch (err: any) {
      toast.error(err?.message ?? t("libraryGrid.moveFailed"));
    }
  };

  const handleRetry = async (rec: RecordingSummary) => {
    let storageConfigured = false;
    try {
      storageConfigured = (await fetchVideoStorageStatus()).configured;
    } catch {
      setStorageGateIssue("unavailable");
      return;
    }
    if (!storageConfigured) {
      setStorageGateIssue("missing");
      return;
    }
    try {
      await retryRecordingUploadFromBackup(rec.id);
    } catch (err: any) {
      toast.error(
        err instanceof LocalCopyInUseError
          ? t("recordRoute.localRecordingOpenElsewhere")
          : (err?.message ?? t("clipsFinalRaw.retryFailed")),
      );
    } finally {
      void refetch();
    }
  };

  const hasFilesDrag = (event: DragEvent) =>
    Array.from(event.dataTransfer.types).includes("Files");
  const handleDragEnter = (event: DragEvent) => {
    if (!canUploadByDrop || !hasFilesDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  };
  const handleDragOver = (event: DragEvent) => {
    if (!canUploadByDrop || !hasFilesDrag(event)) return;
    event.preventDefault();
  };
  const handleDragLeave = (event: DragEvent) => {
    if (!canUploadByDrop || !hasFilesDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFile(false);
  };
  const handleDrop = (event: DragEvent) => {
    if (!canUploadByDrop || !hasFilesDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
    const files = Array.from(event.dataTransfer.files).filter(
      (file) => resolveVideoMimeType(file) !== null,
    );
    if (files.length === 0) {
      toast.error(t("recordRoute.uploadFailed"));
      return;
    }
    uploadFiles(files);
  };

  const retryStorageStatus = async () => {
    const result = await storageStatus.refetch();
    if (result.isError || !result.data) {
      setStorageGateIssue("unavailable");
    } else if (result.data.configured) {
      setStorageGateIssue(null);
    } else {
      setStorageGateIssue("missing");
    }
  };

  const chips: FilterChip[] = searchQuery
    ? [
        {
          key: `search:${searchQuery}`,
          label: `"${searchQuery}"`,
          active: true,
          onRemove: () =>
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.delete("q");
                return next;
              },
              { replace: true },
            ),
        },
      ]
    : [];
  const resolvedEmptyKind = searchQuery
    ? "search"
    : (emptyKind ??
      (view === "archive"
        ? "archive"
        : view === "trash"
          ? "trash"
          : view === "shared"
            ? "shared"
            : view === "space"
              ? "space"
              : folderId
                ? "folder"
                : "library"));

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <FileStorageSetupPopover
        open={storageGateIssue !== null}
        onOpenChange={(open) => {
          if (!open) setStorageGateIssue(null);
        }}
        onConnected={() => void retryStorageStatus()}
        {...(storageGateIssue === "unavailable"
          ? {
              status: "unavailable" as const,
              onRetry: () => void retryStorageStatus(),
            }
          : { status: "missing" as const })}
      />

      {/* Share dialog — programmatically opened from the card context menu */}
      {sharingRec && (
        <ShareRecordingDialog
          recordingId={sharingRec.id}
          pendingRedactions={sharingRec.pendingRedactions ?? 0}
          recordingTitle={sharingRec.title}
          ownerEmail={sharingRec.ownerEmail}
          initialVisibility={sharingRec.visibility}
          hasPassword={sharingRec.hasPassword}
          expiresAt={sharingRec.expiresAt}
          open={!!sharingRec}
          onOpenChange={(open) => {
            if (!open) setSharingRec(null);
          }}
        />
      )}
      <AlertDialog open={confirmPublicOpen} onOpenChange={setConfirmPublicOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("libraryGrid.makePublicTitle", { count: selected.size })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("libraryGrid.makePublicDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void setSelectedVisibility("public")}
            >
              {t("libraryGrid.makePublicAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CreateFolderDialog
        open={Boolean(createFolderTarget) || createFolderOpen}
        onOpenChange={(open) => {
          if (!open) {
            setCreateFolderOpen(false);
            setCreateFolderTarget(null);
          }
        }}
        spaceId={view === "space" ? spaceId : null}
        parentId={folderId}
        onCreated={(folder) => {
          if (!createFolderTarget) return;
          if (createFolderTarget.kind === "single") {
            void moveSingle(createFolderTarget.recording, folder.id);
          } else {
            void moveRecordings(createFolderTarget.recordingIds, folder.id);
          }
        }}
      />

      {/* Page header — rendered into the top app bar */}
      <PageHeader>
        <div className="flex min-w-0 flex-1 items-center gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem_auto]">
          <div className="min-w-0 flex-1 lg:flex-none">
            {pageBreadcrumbItems.length > 0 ? (
              <PageBreadcrumb items={pageBreadcrumbItems} />
            ) : null}
          </div>
          {!isEmptyState && (
            <SearchBar
              side="bottom"
              className="hidden min-w-0 max-w-80 flex-1 md:block lg:w-full lg:max-w-none"
            />
          )}
          <div className="ms-auto flex shrink-0 items-center gap-2 lg:col-start-3 lg:ms-0 lg:justify-self-end">
            {(!isEmptyState || kind === "image") && extraActions}
            {!isEmptyState && (
              <SortMenu value={sort} onChange={handleSortChange} />
            )}
            {filterable && !isEmptyState ? (
              <LibraryFilterButton
                filter={libraryFilter}
                counts={filterSummary?.counts}
                tags={filterSummary?.tags}
              />
            ) : null}
          </div>
        </div>
      </PageHeader>

      {chips.length > 0 && (
        <div className="px-4">
          <FilterChips chips={chips} />
        </div>
      )}

      {/* Grid body */}
      <div
        className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {canUploadByDrop && isDraggingFile && (
          <div className="pointer-events-none absolute inset-2 z-20 rounded-lg border-2 border-dashed border-primary bg-primary/5" />
        )}
        <div
          ref={scrollRootRef}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto",
            selected.size > 0 && "pb-20",
          )}
          aria-busy={isLoading}
        >
          {uploads.length > 0 && (
            <div className="p-5 pb-0">
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
                {uploads.map((item) => (
                  <DroppedUploadCard key={item.key} item={item} />
                ))}
              </div>
            </div>
          )}
          <LibraryCanvasContextMenu
            enabled={canMoveSelection}
            onCreateFolder={() => setCreateFolderOpen(true)}
            uploadHref={uploadHref}
            importLoomHref={importLoomHref}
          >
            <div className="flex min-h-full flex-col p-5">
              {isLoading || (view !== "shared" && isFoldersLoading) ? (
                <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} />
                  ))}
                </div>
              ) : isError && recordings.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-20 px-8 text-center">
                  <div className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-destructive/10">
                    <IconAlertTriangle className="h-10 w-10 text-destructive" />
                  </div>
                  <h2 className="text-base font-semibold text-foreground mb-1">
                    {t("libraryGrid.loadFailedTitle")}
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-sm mb-5">
                    {t("libraryGrid.loadFailedBody")}
                  </p>
                  <Button
                    onClick={() => refetch()}
                    disabled={isRefetching}
                    size="sm"
                  >
                    {t("libraryGrid.retry")}
                  </Button>
                </div>
              ) : recordings.length === 0 &&
                visibleFolders.length === 0 &&
                uploads.length === 0 ? (
                kind === "image" ? (
                  <AppEmptyState
                    icon={IconPhoto}
                    title={t("navigation.screenshots")}
                  />
                ) : filtering ? (
                  <AppEmptyState
                    icon={IconFilter}
                    title={t("libraryFilters.emptyTitle")}
                    description={t("libraryFilters.emptyBody")}
                    content={
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={libraryFilter.clear}
                        >
                          {t("libraryFilters.clear")}
                        </Button>
                        {filterHidden > 0 ? (
                          <Button size="sm" onClick={showAllSources}>
                            {t("libraryFilters.showAll")}
                          </Button>
                        ) : null}
                      </div>
                    }
                  />
                ) : (
                  <EmptyState
                    kind={resolvedEmptyKind}
                    spaceId={spaceId}
                    folderId={folderId}
                    extra={
                      filterHidden > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={showAllSources}
                        >
                          {t("libraryFilters.showAll")}
                        </Button>
                      ) : undefined
                    }
                  />
                )
              ) : (
                <div className="flex flex-col gap-8">
                  {visibleFolders.length > 0 && (
                    <section aria-labelledby="library-folders-heading">
                      <h2
                        id="library-folders-heading"
                        className="mb-3 text-sm font-semibold text-foreground"
                      >
                        {t("navigation.folders")}
                      </h2>
                      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr))]">
                        {visibleFolders.map((folder) => (
                          <div
                            key={folder.id}
                            className="min-w-0"
                            onContextMenu={(event) => event.stopPropagation()}
                          >
                            <FolderCard
                              folder={folder}
                              href={
                                view === "space"
                                  ? `/spaces/${spaceId}/folder/${folder.id}`
                                  : `/library/folder/${folder.id}`
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {recordings.length > 0 && (
                    <section aria-label={recordingsHeading}>
                      {visibleFolders.length > 0 && (
                        <h2
                          id="library-recordings-heading"
                          className="mb-3 text-sm font-semibold text-foreground"
                        >
                          {recordingsHeading}
                        </h2>
                      )}
                      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
                        {recordings.map((r: RecordingSummary) => (
                          <div
                            key={r.id}
                            className="min-w-0"
                            onContextMenu={(event) => event.stopPropagation()}
                          >
                            <RecordingCard
                              recording={r}
                              selected={
                                canManageRecordings
                                  ? selected.has(r.id)
                                  : undefined
                              }
                              selectionMode={
                                canManageRecordings && selectionMode
                              }
                              onToggleSelect={
                                canManageRecordings
                                  ? handleToggleSelect
                                  : undefined
                              }
                              onShare={(rec) => setSharingRec(rec)}
                              moveTargets={moveTargets}
                              spaceActions={spaceActions}
                              onMove={canMoveSelection ? moveSingle : undefined}
                              isMovePending={moveRecording.isPending}
                              onRetry={
                                canManageRecordings ? handleRetry : undefined
                              }
                              onCreateFolder={() => {
                                setCreateFolderTarget({
                                  kind: "single",
                                  recording: r,
                                });
                              }}
                              trashing={trashingIds.has(r.id)}
                              onTrash={
                                canManageRecordings
                                  ? (rec) => {
                                      if (trashingIds.has(rec.id)) return;
                                      markTrashing([rec.id], true);
                                      trashRecording.mutate(
                                        { id: rec.id },
                                        {
                                          onSettled: () =>
                                            markTrashing([rec.id], false),
                                          onSuccess: () =>
                                            toast.success(
                                              t("libraryGrid.movedToTrash"),
                                            ),
                                        },
                                      );
                                    }
                                  : undefined
                              }
                              onArchive={
                                canManageRecordings
                                  ? (rec) => {
                                      if (rec.archivedAt) {
                                        restoreRecording.mutate(
                                          { id: rec.id },
                                          {
                                            onSuccess: () =>
                                              toast.success(
                                                t(
                                                  "libraryGrid.restoredFromArchive",
                                                ),
                                              ),
                                          },
                                        );
                                      } else {
                                        archiveRecording.mutate(
                                          { id: rec.id },
                                          {
                                            onSuccess: () =>
                                              toast.success(
                                                t("libraryGrid.archived"),
                                              ),
                                          },
                                        );
                                      }
                                    }
                                  : undefined
                              }
                              readOnly={!canManageRecordings}
                            />
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          </LibraryCanvasContextMenu>

          {isFetchingNextPage && (
            <div
              className="grid gap-4 px-5 pb-5 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]"
              role="status"
            >
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} />
              ))}
            </div>
          )}
          {isFetchNextPageError && (
            <div className="flex justify-center px-5 pb-5">
              <Button size="sm" variant="outline" onClick={fetchNextPageIfIdle}>
                {t("libraryGrid.retry")}
              </Button>
            </div>
          )}
          {hasNextPage && <div ref={loadMoreSentinelRef} className="h-px" />}
        </div>

        {/* Keep selected-library actions visible while the recording list scrolls. */}
        {canManageRecordings && selected.size > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4">
            <div className="pointer-events-auto max-w-full overflow-x-auto">
              <BulkActionToolbar
                count={selected.size}
                allSelected={allSelected}
                onSelectAll={toggleSelectAll}
                moveTargets={moveTargets}
                spaceActions={spaceActions}
                selectedRecordings={selectedRecordings}
                archiveAction={view === "archive" ? "unarchive" : "archive"}
                onArchive={async () => {
                  setIsBulkPending(true);
                  try {
                    const { succeededIds, failedCount, firstError } =
                      await sendRecordingBatches(Array.from(selected), (ids) =>
                        view === "archive"
                          ? restoreRecording.mutateAsync({ ids })
                          : archiveRecording.mutateAsync({ ids }),
                      );
                    if (succeededIds.length > 0) {
                      toast.success(
                        t(
                          view === "archive"
                            ? "trashRoute.clipsRestored"
                            : "libraryGrid.clipsArchived",
                          { count: succeededIds.length },
                        ),
                      );
                      setSelected((prev) => {
                        const next = new Set(prev);
                        succeededIds.forEach((id) => next.delete(id));
                        return next;
                      });
                    }
                    if (failedCount > 0) {
                      toast.error(
                        t(
                          view === "archive"
                            ? "trashRoute.clipsRestoreFailed"
                            : "libraryGrid.clipsArchiveFailed",
                          { count: failedCount },
                        ),
                        { description: firstError ?? undefined },
                      );
                    }
                  } finally {
                    setIsBulkPending(false);
                  }
                }}
                onTrash={async () => {
                  const pendingIds = Array.from(selected).filter(
                    (id) => !trashingIds.has(id),
                  );
                  if (pendingIds.length === 0) return;
                  setIsBulkPending(true);
                  markTrashing(pendingIds, true);
                  try {
                    const { succeededIds, failedCount, firstError } =
                      await sendRecordingBatches(pendingIds, (ids) =>
                        trashRecording.mutateAsync({ ids }),
                      );
                    if (succeededIds.length > 0) {
                      toast.success(
                        t("libraryGrid.clipsMovedToTrash", {
                          count: succeededIds.length,
                        }),
                      );
                      setSelected((prev) => {
                        const next = new Set(prev);
                        succeededIds.forEach((id) => next.delete(id));
                        return next;
                      });
                    }
                    if (failedCount > 0) {
                      toast.error(
                        t("libraryGrid.clipsTrashFailed", {
                          count: failedCount,
                        }),
                        { description: firstError ?? undefined },
                      );
                    }
                  } finally {
                    markTrashing(pendingIds, false);
                    setIsBulkPending(false);
                  }
                }}
                onMove={canMoveSelection ? moveSelected : undefined}
                onSetVisibility={requestSelectedVisibility}
                onCreateFolder={() => {
                  setCreateFolderTarget({
                    kind: "bulk",
                    recordingIds: selectedIds,
                  });
                }}
                onClear={clearSelection}
                isPending={isBulkPending || moveRecording.isPending}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
