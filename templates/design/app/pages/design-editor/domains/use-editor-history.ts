import {
  builderPreviewOrigin,
  isBuilderPreviewUrl,
} from "@shared/builder-preview-url";
import {
  clearCodeLayerProjectionCache,
  readQaCodeLayerOwnership,
} from "@shared/code-layer";
import type { InteractionState } from "@shared/interaction-states";
import { createSourceDocumentProvenance } from "@shared/preview-source-provenance";
import { clearQaScreenAnnotationCache } from "@shared/screen-annotation";
import { clearShaderRuntimeScriptCache } from "@shared/shader-fills";
import { clearSourceContentHashCache } from "@shared/source-workspace";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from "react";
import * as Y from "yjs";

import { runtimeSrcSpans } from "@/components/design/design-canvas/runtime-src-spans";
import {
  recordDesignPerformance,
  trace,
} from "@/components/design/design-trace";
import { type StyleChangeMeta } from "@/components/design/EditPanel";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";
import { isDesignHotkeyEditableTarget } from "@/hooks/useDesignHotkeys";
import {
  type DesignHostMessage,
  getDesignHostChannel,
} from "@/host/design-host-channel";
import { type ClipboardContentLineage } from "@/lib/clipboard-content-lineage";
import { shellContextChanged, type ShellDesignInput } from "@/lib/shell-design";
import {
  captureHistorySelectionSources,
  captureHistorySelectionFromOwners,
} from "@/pages/design-editor/history-identity";
import { clearScreenContentSignatureCache } from "@/pages/design-editor/selection-state";

import {
  type CodeLayerOwner,
  collectCodeLayerAncestors,
} from "../code-layer-state";
import { type DuplicateScreenRecoveryEntry } from "../commands/duplicate-screen";
import {
  flushPendingFileCreationHistoryEntries as flushFileCreationHistoryEntries,
  recordFileCreationHistoryEntry as recordFileCreationHistoryEntryCommand,
  type PendingFileCreationHistoryEntry,
} from "../commands/file-creation-history";
import { createLinkedComponentMutationQueue } from "../commands/linked-component-mutation";
import { runStartSidebarResize } from "../commands/start-sidebar-resize";
import { reloadRunningAppPreviewFrames } from "../editor-helpers";
import {
  removeUndoRedoOrderKind,
  undoRedoOrderKind,
  type UndoRedoOrderKind,
} from "../editor-state";
import { focusAgentComposer } from "../effects/focus-agent-composer";
import {
  type ContentHistoryChange,
  type ContentHistoryEntry,
  type FileCreationHistoryEntry,
  type FileDeletionHistoryEntry,
  finalizeTextCreationHistory,
  findLastContentHistoryChangeIndex,
  hasContentHistoryChange,
  contentHistoryScopeForViewMode,
  getContentHistoryChanges,
  type GeometryHistoryEntry,
  type GeometryHistorySelection,
  type PendingTextCreationHistory,
  MAX_DESIGN_UNDO_STACK,
  mergeLocalContentHistoryFallback,
  removeRecentUndoRedoOrderKinds,
} from "../history";
import { handleHostChatState } from "../host-chat-state";
import {
  DEFAULT_INSPECTOR_WIDTH,
  fitDockedPanelWidths,
  resolveInspectorWidth,
} from "../inspector-width";
import { scopedLayerStateId } from "../layer-state-scope";
import {
  DEFAULT_DESIGN_LEFT_PANEL,
  nextDesignLeftPanel,
  visibleLeftPanel,
} from "../left-panel-tabs";
import {
  DEFAULT_LEFT_SIDEBAR_WIDTH,
  resolveLeftSidebarWidth,
} from "../left-sidebar-width";
import {
  getPendingVisualEditCount,
  pendingLiveEditFrameTargets,
  pendingLiveStructureEditsFromEdit,
  pendingLiveStructureEditsFromUndoEntry,
  shouldFinalizePendingLiveEditReload,
  type PendingLiveNonStyleEdit,
  type PendingLiveNonStyleUndoEntry,
  type PendingLiveStructureEdit,
  type PendingLiveStructureUndoEntry,
  type PendingVisualStyleEdit,
  type PendingVisualStyleUndoEntry,
  shouldClearPendingLiveEditsAfterReload,
} from "../pending-edits";
import {
  INSPECTOR_WIDTH_STORAGE_KEY,
  LEFT_SIDEBAR_WIDTH_STORAGE_KEY,
  readStoredSidebarWidth,
  storedSidebarWidthOr,
  writeStoredSidebarWidth,
} from "../sidebar-width-storage";
import { type DesignLeftPanel } from "../types";
import type { EditorCore } from "./use-editor-core";

export function useEditorHistory({ editorCore }: { editorCore: EditorCore }) {
  const {
    id,
    queryClient,
    embedChromeRequested,
    hostOwnsChrome,
    hostEmbeddedEditor,
    viewMode,
    viewModeRef,
    selectedElement,
    pendingEditSessionDesignIdRef,
    clearPendingEditSessionRecovery,
    pendingVisualStyleRevertRequest,
    setPendingVisualStyleRevertRequest,
    pendingTextRevertRequest,
    setPendingTextRevertRequest,
    pendingLayerStateReplayRequest,
    setPendingLayerStateReplayRequest,
    pendingLayerNameReplayRequest,
    setPendingLayerNameReplayRequest,
    pendingStructureAckRequest,
    setPendingStructureAckRequest,
    liveRoutePathsByScreenIdRef,
    pendingVisualEditClearRequestedRef,
    pendingVisualEditHadPendingRef,
    pendingVisualEditHandoffPublicationRef,
    pendingVisualEditReloadedHandoffRef,
    pendingStructureRedoReplayTimerRef,
    cancelPendingStructureVerification,
    minimalUiByDefault,
    minimalUiLocked,
    mode,
  } = editorCore;

  const hostChatGeneratingRef = useRef(false);

  const isBuilderDesignEmbed = useMemo(() => {
    if (typeof window === "undefined") return false;
    return (
      new URLSearchParams(window.location.search).get("design_host") ===
      "builder"
    );
  }, []);
  const [builderPreviewUrl, setBuilderPreviewUrl] = useState<string | null>(
    null,
  );
  const [shellInput, setShellInput] = useState<ShellDesignInput | null>(null);
  const parentOriginRef = useRef<string | null>(null);
  const [pendingVisualStyleEdits, setPendingVisualStyleEdits] = useState<
    PendingVisualStyleEdit[]
  >([]);
  const [pendingLiveNonStyleEdits, setPendingLiveNonStyleEdits] = useState<
    PendingLiveNonStyleEdit[]
  >([]);
  const pendingVisualStyleEditsRef = useRef<PendingVisualStyleEdit[]>([]);
  const pendingLiveNonStyleEditsRef = useRef<PendingLiveNonStyleEdit[]>([]);
  const pendingLiveEditReloadedTargetsRef = useRef<Set<string>>(new Set());
  const liveScreenIdsRef = useRef<ReadonlySet<string>>(new Set());
  const pendingVisualStyleUndoStackRef = useRef<PendingVisualStyleUndoEntry[]>(
    [],
  );
  const pendingVisualStyleRedoStackRef = useRef<PendingVisualStyleUndoEntry[]>(
    [],
  );
  const pendingLiveNonStyleUndoStackRef = useRef<
    PendingLiveNonStyleUndoEntry[]
  >([]);
  const pendingLiveNonStyleRedoStackRef = useRef<
    PendingLiveNonStyleUndoEntry[]
  >([]);
  const pendingStructureRedoReplayRef = useRef<
    PendingLiveStructureUndoEntry | undefined
  >(undefined);
  const stagedSourceHandoffRef = useRef<"idle" | "awaiting-start" | "running">(
    "idle",
  );
  const stagedHandoffStartTimerRef = useRef<number | undefined>(undefined);
  const stagedHandoffStartedRef = useRef<(() => void) | undefined>(undefined);
  const [applyingViaHost, setApplyingViaHost] = useState(false);
  const [designLeftPanel, setDesignLeftPanel] =
    useState<DesignLeftPanel | null>(DEFAULT_DESIGN_LEFT_PANEL);
  const activeLeftPanel = visibleLeftPanel(mode, designLeftPanel);
  const editorModeRef = useRef(mode);
  editorModeRef.current = mode;
  const setActiveLeftPanelState = useCallback(
    (next: SetStateAction<DesignLeftPanel | null>) => {
      setDesignLeftPanel((current) =>
        nextDesignLeftPanel(
          editorModeRef.current,
          current,
          typeof next === "function" ? next(current) : next,
        ),
      );
    },
    [],
  );
  const [commentsPanelOpen, setCommentsPanelOpen] = useState(false);
  const [floatingTopChromeHeight, setFloatingTopChromeHeight] = useState(0);
  const setActiveLeftPanel = useCallback(
    (next: SetStateAction<DesignLeftPanel | null>) => {
      if (next === "threads") {
        setCommentsPanelOpen(true);
        return;
      }
      setActiveLeftPanelState(next);
    },
    [],
  );
  const [storedLeftSidebarWidth, setLeftSidebarWidthState] = useState(() =>
    storedSidebarWidthOr(
      readStoredSidebarWidth(LEFT_SIDEBAR_WIDTH_STORAGE_KEY),
      DEFAULT_LEFT_SIDEBAR_WIDTH,
    ),
  );
  const [storedRightSidebarWidth, setRightSidebarWidthState] = useState(() =>
    storedSidebarWidthOr(
      readStoredSidebarWidth(INSPECTOR_WIDTH_STORAGE_KEY),
      DEFAULT_INSPECTOR_WIDTH,
    ),
  );
  const [viewportWidth, setViewportWidth] = useState<number | null>(() =>
    typeof window === "undefined" ? null : window.innerWidth,
  );
  const setLeftSidebarWidth = useCallback((width: number) => {
    setLeftSidebarWidthState(width);
    writeStoredSidebarWidth(LEFT_SIDEBAR_WIDTH_STORAGE_KEY, width);
  }, []);
  const setRightSidebarWidth = useCallback((width: number) => {
    setRightSidebarWidthState(width);
    writeStoredSidebarWidth(INSPECTOR_WIDTH_STORAGE_KEY, width);
  }, []);
  const [minimalUiRequested, setMinimalUi] = useState(minimalUiByDefault);
  const minimalUi = minimalUiRequested || minimalUiLocked;
  const leftPanelDocked = !hostOwnsChrome && !minimalUi;
  const resolvedLeftSidebarWidth = resolveLeftSidebarWidth(
    storedLeftSidebarWidth,
  );
  const fittedPanelWidths =
    viewportWidth === null
      ? null
      : fitDockedPanelWidths({
          left: leftPanelDocked ? resolvedLeftSidebarWidth : 0,
          right: resolveInspectorWidth(storedRightSidebarWidth),
          viewportWidth,
        });
  const leftSidebarWidth =
    leftPanelDocked && fittedPanelWidths
      ? fittedPanelWidths.left
      : resolvedLeftSidebarWidth;
  const rightSidebarWidth =
    fittedPanelWidths?.right ?? resolveInspectorWidth(storedRightSidebarWidth);
  const collapseLeftPanel = useCallback(() => setMinimalUi(true), []);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const leftSidebarContentRef = useRef<HTMLDivElement | null>(null);
  const rightSidebarContentRef = useRef<HTMLDivElement | null>(null);
  const [expandedLayerIds, setExpandedLayerIds] = useState<string[]>([]);
  const expandedLayerIdsRef = useRef(expandedLayerIds);
  expandedLayerIdsRef.current = expandedLayerIds;
  // Reveals run after every selection and every edit; setting an unchanged list
  // still re-renders the whole editor, so only a real addition sets state.
  const revealLayerIds = useCallback((ids: Iterable<string>) => {
    const wanted = [...ids];
    const shown = new Set(expandedLayerIdsRef.current);
    if (wanted.every((id) => shown.has(id))) return;
    // Merge in the updater: the ref lags other updates queued this tick.
    setExpandedLayerIds((current) => {
      const next = new Set(current);
      for (const id of wanted) next.add(id);
      return next.size === current.length ? current : Array.from(next);
    });
  }, []);
  const [selectedLayerIdsState, setSelectedLayerIdsState] = useState<string[]>(
    [],
  );
  const selectedScreenStyleChangeRef = useRef<
    | ((
        screenId: string,
        selector: string,
        styles: Record<string, string>,
        elementInfo?: ElementInfo,
        metadata?: StyleChangeMeta,
      ) => void)
    | null
  >(null);
  const renderedElementInfoByLayerKeyRef = useRef<Map<string, ElementInfo>>(
    new Map(),
  );
  const renderedElementInfoRevisionRef = useRef(0);
  const [renderedElementInfoVersion, setRenderedElementInfoVersion] =
    useState(0);
  const rehydrateRenderedElementInfoRef = useRef<(() => void) | null>(null);
  const renderedInfoRehydratePendingRef = useRef(false);
  const invalidateRenderedElementInfo = useCallback(() => {
    renderedElementInfoByLayerKeyRef.current.clear();
    renderedElementInfoRevisionRef.current += 1;
    renderedInfoRehydratePendingRef.current = true;
  }, []);
  const rehydrateRenderedInfoAfterPreview = useCallback(() => {
    if (!renderedInfoRehydratePendingRef.current) return;
    renderedInfoRehydratePendingRef.current = false;
    queueMicrotask(() => rehydrateRenderedElementInfoRef.current?.());
  }, []);
  const codeLayerOwnerByNodeIdRef = useRef<ReadonlyMap<string, CodeLayerOwner>>(
    new Map(),
  );
  const revealLayer = useCallback(
    (layerId: string) => {
      const owner = codeLayerOwnerByNodeIdRef.current.get(layerId);
      if (!owner) return;
      revealLayerIds([
        owner.fileId,
        ...collectCodeLayerAncestors(owner.tree, layerId),
      ]);
    },
    [revealLayerIds],
  );
  const [overviewSelectedScreenIds, setOverviewSelectedScreenIds] = useState<
    string[]
  >([]);
  const [createdOverviewLayerSelection, setCreatedOverviewLayerSelection] =
    useState<{
      screenId: string;
      layerId: string;
    } | null>(null);
  const pendingOverviewScreenSelectionRef = useRef<string | null>(null);
  const pendingOverviewLayerSelectionRef = useRef<string | null>(null);
  const hasActiveSelectionRef = useRef(false);
  const pendingTextCreationHistoryRef =
    useRef<PendingTextCreationHistory | null>(null);
  const pendingOverviewLayerSelectionClearTimerRef = useRef<number | null>(
    null,
  );

  const clearPendingOverviewLayerSelectionTimer = useCallback(() => {
    if (pendingOverviewLayerSelectionClearTimerRef.current === null) return;
    window.clearTimeout(pendingOverviewLayerSelectionClearTimerRef.current);
    pendingOverviewLayerSelectionClearTimerRef.current = null;
  }, []);
  const schedulePendingOverviewLayerSelectionClear = useCallback(
    (layerId: string) => {
      clearPendingOverviewLayerSelectionTimer();
      pendingOverviewLayerSelectionClearTimerRef.current = window.setTimeout(
        () => {
          if (pendingOverviewLayerSelectionRef.current === layerId) {
            pendingOverviewLayerSelectionRef.current = null;
          }
          setCreatedOverviewLayerSelection((current) =>
            current?.layerId === layerId ? null : current,
          );
          pendingOverviewLayerSelectionClearTimerRef.current = null;
        },
        1800,
      );
    },
    [clearPendingOverviewLayerSelectionTimer],
  );
  const [lockedLayerIds, setLockedLayerIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [hiddenLayerIds, setHiddenLayerIds] = useState<Set<string>>(
    () => new Set(),
  );
  const layerStateOverridesRef = useRef<
    Map<string, { hidden?: boolean; locked?: boolean }>
  >(new Map());
  const applyLayerStatePreview = useCallback(
    (
      screenId: string,
      layerId: string,
      state: "hidden" | "locked",
      enabled: boolean,
    ) => {
      const scopedId = scopedLayerStateId(screenId, layerId);
      layerStateOverridesRef.current.set(scopedId, {
        ...layerStateOverridesRef.current.get(scopedId),
        [state]: enabled,
      });
      const update = (current: Set<string>) => {
        const next = new Set(current);
        if (enabled) next.add(scopedId);
        else next.delete(scopedId);
        return next;
      };
      if (state === "hidden") setHiddenLayerIds(update);
      else setLockedLayerIds(update);
    },
    [],
  );
  const [hasSystemClipboardImages, setHasSystemClipboardImages] =
    useState(false);
  const menuClipboardReadIdRef = useRef(0);
  const latestClipboardMutationContentRef = useRef<
    Map<string, ClipboardContentLineage>
  >(new Map());
  const clipboardPasteUndoStackRef = useRef<ContentHistoryChange[]>([]);
  const clipboardPasteRedoStackRef = useRef<ContentHistoryChange[]>([]);

  const [activeBreakpointWidthState, setActiveBreakpointWidthState] = useState<
    number | undefined
  >(undefined);
  const activeBreakpointWidthStateRef = useRef<number | undefined>(undefined);

  const [activeInteractionStateState, setActiveInteractionStateState] =
    useState<InteractionState | null>(null);
  const activeInteractionStateStateRef = useRef(activeInteractionStateState);
  activeInteractionStateStateRef.current = activeInteractionStateState;

  const builderHostProtocolActive = isBuilderDesignEmbed || hostEmbeddedEditor;

  const startSidebarResize = useCallback(
    (side: "left" | "right", event: ReactPointerEvent<HTMLDivElement>) =>
      runStartSidebarResize(
        {
          leftSidebarContentRef,
          leftSidebarWidth,
          rightSidebarContentRef,
          rightSidebarWidth,
          setLeftSidebarWidth: setLeftSidebarWidthState,
          setRightSidebarWidth: setRightSidebarWidthState,
          commitLeftSidebarWidth: setLeftSidebarWidth,
          commitRightSidebarWidth: setRightSidebarWidth,
        },
        side,
        event,
      ),
    [
      leftSidebarWidth,
      rightSidebarWidth,
      setLeftSidebarWidth,
      setRightSidebarWidth,
    ],
  );
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const undoManagerRef = useRef<Y.UndoManager | null>(null);
  const linkedComponentMutationQueueRef = useRef<{
    designId: string;
    queue: ReturnType<typeof createLinkedComponentMutationQueue>;
  } | null>(null);
  const contentUndoStackRef = useRef<ContentHistoryEntry[]>([]);
  const contentRedoStackRef = useRef<ContentHistoryEntry[]>([]);
  const contentUndoSelectionStackRef = useRef<
    (GeometryHistorySelection | undefined)[]
  >([]);
  const contentRedoSelectionStackRef = useRef<
    (GeometryHistorySelection | undefined)[]
  >([]);
  const localContentUndoStackRef = useRef<ContentHistoryChange[]>([]);
  const localContentRedoStackRef = useRef<ContentHistoryChange[]>([]);
  const activeFileIdForUndoRef = useRef<string | null>(null);
  const geometryUndoStackRef = useRef<GeometryHistoryEntry[]>([]);
  const geometryRedoStackRef = useRef<GeometryHistoryEntry[]>([]);
  const selectedLayerIdsStateRef = useRef<string[]>([]);
  const overviewSelectedScreenIdsRef = useRef<string[]>([]);
  const explicitOverviewScreenSelectionRef = useRef<string[]>([]);
  const fileCreationUndoStackRef = useRef<FileCreationHistoryEntry[]>([]);
  const fileCreationRedoStackRef = useRef<FileCreationHistoryEntry[]>([]);
  const pendingFileCreationHistoryEntriesRef = useRef<
    PendingFileCreationHistoryEntry[]
  >([]);
  const pendingDuplicateGeometriesRef = useRef<Map<string, FrameGeometry>>(
    new Map(),
  );
  const pendingDuplicateFilenamesRef = useRef<Set<string>>(new Set());
  const duplicateInFlightRef = useRef<Set<string>>(new Set());
  const duplicateRecoveryRef = useRef<
    Map<string, DuplicateScreenRecoveryEntry>
  >(new Map());
  const fileDeletionUndoStackRef = useRef<FileDeletionHistoryEntry[]>([]);
  const fileDeletionRedoStackRef = useRef<FileDeletionHistoryEntry[]>([]);

  useEffect(() => {
    const target = window as Window & {
      __qaActiveDesignOwnership?: () => object;
      __qaReleaseOwnedCache?: (group: string) => object;
    };
    const read = () => {
      const savedSources = new Set<string>();
      let sourceRefs = 0;
      let charsWithDuplicates = 0;
      const add = (source: string) => {
        sourceRefs++;
        charsWithDuplicates += source.length;
        savedSources.add(source);
      };
      const selection = (entry?: GeometryHistorySelection) => {
        for (const content of Object.values(entry?.sourceContentByFileId ?? {}))
          add(content);
      };
      const change = (entry: ContentHistoryChange) => {
        add(entry.before);
        add(entry.after);
        selection(entry.selectionBefore);
        selection(entry.selectionAfter);
      };
      const edits = [
        ...contentUndoStackRef.current,
        ...contentRedoStackRef.current,
      ];
      let changes = 0;
      for (const edit of edits)
        for (const entry of getContentHistoryChanges(edit)) {
          changes++;
          change(entry);
        }
      const local = [
        ...localContentUndoStackRef.current,
        ...localContentRedoStackRef.current,
      ];
      for (const entry of local) change(entry);
      for (const entry of [
        ...clipboardPasteUndoStackRef.current,
        ...clipboardPasteRedoStackRef.current,
      ])
        change(entry);

      for (const entry of [
        ...contentUndoSelectionStackRef.current,
        ...contentRedoSelectionStackRef.current,
      ])
        selection(entry);
      for (const entry of [
        ...geometryUndoStackRef.current,
        ...geometryRedoStackRef.current,
      ]) {
        selection(entry.selectionBefore);
        selection(entry.selectionAfter);
        for (const linked of entry.linkedContentChanges ?? []) change(linked);
      }
      const created = [
        ...fileCreationUndoStackRef.current,
        ...fileCreationRedoStackRef.current,
      ];
      for (const entry of created) add(entry.content);
      const deleted = [
        ...fileDeletionUndoStackRef.current,
        ...fileDeletionRedoStackRef.current,
      ];
      for (const entry of deleted)
        for (const file of [...entry.files, ...(entry.restoredFiles ?? [])])
          add(file.content);
      const undo = undoManagerRef.current;
      for (const entry of [
        ...(undo?.undoStack ?? []),
        ...(undo?.redoStack ?? []),
      ]) {
        for (const snapshot of entry.meta.values()) {
          if (
            snapshot &&
            typeof snapshot === "object" &&
            "sourceContentByFileId" in snapshot
          )
            selection(snapshot as GeometryHistorySelection);
        }
      }
      return {
        history: {
          changes,
          localChanges: local.length,
          creations: created.length,
          deletions: deleted.length,
          sourceRefs,
          charsWithDuplicates,
          distinctSources: savedSources.size,
          distinctSourceChars: [...savedSources].reduce(
            (sum, source) => sum + source.length,
            0,
          ),
          yjsUndoItems: undo?.undoStack.length ?? 0,
          yjsRedoItems: undo?.redoStack.length ?? 0,
        },
        codeLayers: readQaCodeLayerOwnership(),
      };
    };
    const release = (group: string) => {
      if (group === "preview") {
        clearQaScreenAnnotationCache();
        clearSourceContentHashCache();
        clearScreenContentSignatureCache();
        clearShaderRuntimeScriptCache();
        runtimeSrcSpans.clear();
        createSourceDocumentProvenance.clear();
        return { released: group };
      }
      if (group === "layers") {
        const before = readQaCodeLayerOwnership();
        clearCodeLayerProjectionCache();
        return { released: group, before, after: readQaCodeLayerOwnership() };
      }
      if (group === "inactive-queries") {
        const count = queryClient
          .getQueryCache()
          .findAll({ type: "inactive" }).length;
        queryClient.removeQueries({ type: "inactive" });
        return { released: group, count };
      }
      if (group === "mutations") {
        const cache = queryClient.getMutationCache();
        const entries = cache.getAll();
        if (entries.some((entry) => entry.state.status === "pending"))
          throw new Error("Cannot measure release while a mutation is pending");
        cache.clear();
        return { released: group, count: entries.length };
      }
      throw new Error(`Unknown cache group: ${group}`);
    };
    target.__qaActiveDesignOwnership = read;
    target.__qaReleaseOwnedCache = release;
    return () => {
      if (target.__qaActiveDesignOwnership === read)
        delete target.__qaActiveDesignOwnership;
      if (target.__qaReleaseOwnedCache === release)
        delete target.__qaReleaseOwnedCache;
    };
  }, [queryClient]);
  // Screen creation and deletion history recreate or remove SQL rows asynchronously.
  // Disable history replay while one is in flight so a rapid second Cmd+Z
  // cannot race a create against the pending delete.
  const fileHistoryMutationPendingRef = useRef(false);
  const pendingHistoryDirectionsRef = useRef<Array<"undo" | "redo">>([]);
  const pendingHistoryDrainScheduledRef = useRef(false);
  const replayPendingHistoryRef = useRef<
    ((direction: "undo" | "redo") => void) | null
  >(null);
  const historyOrderRef = useRef<UndoRedoOrderKind[]>([]);
  const redoOrderRef = useRef<UndoRedoOrderKind[]>([]);
  const clearPendingLiveEditState = useCallback(
    (options: { preserveDurableHandoff?: boolean } = {}) => {
      pendingLiveEditReloadedTargetsRef.current.clear();
      if (
        id &&
        (pendingVisualStyleEditsRef.current.length > 0 ||
          pendingLiveNonStyleEditsRef.current.length > 0)
      ) {
        if (
          options.preserveDurableHandoff &&
          pendingVisualEditHandoffPublicationRef.current?.designId === id
        ) {
          pendingVisualEditReloadedHandoffRef.current = {
            ...pendingVisualEditHandoffPublicationRef.current,
          };
          pendingVisualEditClearRequestedRef.current = null;
          pendingVisualEditHadPendingRef.current = null;
        } else {
          pendingVisualEditClearRequestedRef.current = id;
        }
      }
      stagedSourceHandoffRef.current = "idle";
      stagedHandoffStartedRef.current = undefined;
      setApplyingViaHost(false);
      if (pendingEditSessionDesignIdRef.current === id) {
        clearPendingEditSessionRecovery();
      }
      if (stagedHandoffStartTimerRef.current !== undefined) {
        window.clearTimeout(stagedHandoffStartTimerRef.current);
        stagedHandoffStartTimerRef.current = undefined;
      }
      cancelPendingStructureVerification();
      pendingVisualStyleUndoStackRef.current = [];
      pendingVisualStyleRedoStackRef.current = [];
      pendingLiveNonStyleUndoStackRef.current = [];
      pendingLiveNonStyleRedoStackRef.current = [];
      historyOrderRef.current = historyOrderRef.current.filter(
        (kind) =>
          undoRedoOrderKind(kind) !== "pending-style" &&
          undoRedoOrderKind(kind) !== "pending-live",
      );
      redoOrderRef.current = redoOrderRef.current.filter(
        (kind) =>
          undoRedoOrderKind(kind) !== "pending-style" &&
          undoRedoOrderKind(kind) !== "pending-live",
      );
      pendingStructureRedoReplayRef.current = undefined;
      if (pendingStructureRedoReplayTimerRef.current !== undefined) {
        window.clearTimeout(pendingStructureRedoReplayTimerRef.current);
        pendingStructureRedoReplayTimerRef.current = undefined;
      }
      pendingVisualStyleEditsRef.current = [];
      pendingLiveNonStyleEditsRef.current = [];
      setPendingVisualStyleEdits([]);
      setPendingLiveNonStyleEdits([]);
    },
    [cancelPendingStructureVerification, clearPendingEditSessionRecovery, id],
  );
  const clearPendingLiveEditStateRef = useRef(clearPendingLiveEditState);
  useEffect(() => {
    clearPendingLiveEditStateRef.current = clearPendingLiveEditState;
  }, [clearPendingLiveEditState]);
  const clearReloadedPendingLiveEdits = useCallback(() => {
    const pendingTargets = pendingLiveEditFrameTargets(
      pendingVisualStyleEditsRef.current,
      pendingLiveNonStyleEditsRef.current,
    );
    const reloadedTargets = pendingLiveEditReloadedTargetsRef.current;
    const handoff = pendingVisualEditHandoffPublicationRef.current;
    if (
      !shouldFinalizePendingLiveEditReload({
        pendingTargets,
        reloadedTargets,
        handoff,
        designId: id,
      })
    ) {
      return;
    }
    clearPendingLiveEditStateRef.current({
      preserveDurableHandoff:
        handoff !== null &&
        handoff.designId === id &&
        handoff.serverRevision !== null,
    });
  }, [id]);
  const handleLiveScreenRuntimeReload = useCallback(
    (screenId: string, frameId: string) => {
      const pendingTargets = pendingLiveEditFrameTargets(
        pendingVisualStyleEditsRef.current,
        pendingLiveNonStyleEditsRef.current,
      );
      // HMR only resets URL-backed previews; it must not discard static edits.
      if (
        !pendingTargets.has(screenId) ||
        Array.from(pendingTargets.keys()).some(
          (pendingScreenId) => !liveScreenIdsRef.current.has(pendingScreenId),
        )
      ) {
        return;
      }
      const reloadedTargets = pendingLiveEditReloadedTargetsRef.current;
      reloadedTargets.add(`${screenId}\0${frameId}`);
      if (
        shouldClearPendingLiveEditsAfterReload(
          pendingTargets,
          reloadedTargets,
          screenId,
          frameId,
        )
      ) {
        clearReloadedPendingLiveEdits();
      }
    },
    [clearReloadedPendingLiveEdits, id],
  );
  useEffect(() => {
    if (!pendingVisualStyleRevertRequest) return;
    const timeout = window.setTimeout(() => {
      setPendingVisualStyleRevertRequest(null);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [pendingVisualStyleRevertRequest]);
  useEffect(() => {
    if (!pendingTextRevertRequest) return;
    const timeout = window.setTimeout(() => {
      setPendingTextRevertRequest(null);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [pendingTextRevertRequest]);
  useEffect(() => {
    if (!pendingStructureAckRequest) return;
    const timeout = window.setTimeout(() => {
      setPendingStructureAckRequest(null);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [pendingStructureAckRequest]);
  useEffect(() => {
    if (!pendingLayerStateReplayRequest) return;
    const timeout = window.setTimeout(() => {
      setPendingLayerStateReplayRequest(null);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [pendingLayerStateReplayRequest]);
  useEffect(() => {
    setMinimalUi(minimalUiByDefault);
  }, [minimalUiByDefault, embedChromeRequested, hostOwnsChrome]);
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mediaQuery.matches);
    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    update();
    mediaQuery.addEventListener("change", update);
    window.addEventListener("resize", updateViewportWidth);
    return () => {
      mediaQuery.removeEventListener("change", update);
      window.removeEventListener("resize", updateViewportWidth);
    };
  }, []);
  const minimalUiRequestedRef = useRef(minimalUiRequested);
  minimalUiRequestedRef.current = minimalUiRequested;
  const minimalUiBeforePhoneRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (isMobileViewport) {
      minimalUiBeforePhoneRef.current = minimalUiRequestedRef.current;
      const focusedElement = document.activeElement;
      const editingInSidebar =
        leftSidebarContentRef.current?.contains(focusedElement) &&
        isDesignHotkeyEditableTarget(focusedElement);
      if (!editingInSidebar) setMinimalUi(true);
      return;
    }
    const before = minimalUiBeforePhoneRef.current;
    if (before === null) return;
    minimalUiBeforePhoneRef.current = null;
    setMinimalUi(before);
  }, [isMobileViewport]);
  useEffect(() => {
    hasActiveSelectionRef.current =
      selectedElement !== null || selectedLayerIdsState.length > 0;
    trace("select", "selection-changed", {
      layers: selectedLayerIdsState,
      element: selectedElement?.selector ?? null,
      hasSelection: hasActiveSelectionRef.current,
    });
  }, [selectedElement, selectedLayerIdsState]);

  useEffect(() => {
    const openAgentPanel = () => {
      setActiveLeftPanel("agent");
      focusAgentComposer();
    };
    const toggleAgentPanel = () =>
      setActiveLeftPanel((current) => {
        const next = current === "agent" ? "file" : "agent";
        if (next === "agent") focusAgentComposer();
        return next;
      });
    window.addEventListener("agent-panel:open", openAgentPanel);
    window.addEventListener("agent-panel:toggle", toggleAgentPanel);
    return () => {
      window.removeEventListener("agent-panel:open", openAgentPanel);
      window.removeEventListener("agent-panel:toggle", toggleAgentPanel);
    };
  }, []);
  useEffect(
    () => clearPendingOverviewLayerSelectionTimer,
    [clearPendingOverviewLayerSelectionTimer],
  );
  useEffect(() => {
    if (!pendingLayerStateReplayRequest) return;
    pendingLayerStateReplayRequest.patches.forEach((patch) => {
      if (
        patch.routePath &&
        patch.routePath !== liveRoutePathsByScreenIdRef.current[patch.screenId]
      ) {
        return;
      }
      applyLayerStatePreview(
        patch.screenId,
        patch.layerId,
        patch.state,
        patch.enabled,
      );
    });
  }, [applyLayerStatePreview, pendingLayerStateReplayRequest]);
  useEffect(() => {
    if (!pendingLayerNameReplayRequest) return;
    const timeout = window.setTimeout(() => {
      setPendingLayerNameReplayRequest(null);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [pendingLayerNameReplayRequest]);
  useEffect(() => {
    activeBreakpointWidthStateRef.current = activeBreakpointWidthState;
    invalidateRenderedElementInfo();
  }, [activeBreakpointWidthState, invalidateRenderedElementInfo]);
  useEffect(() => {
    if (!builderHostProtocolActive) return;
    const channel = getDesignHostChannel();
    channel.send({ type: "agentNative.appReady" });

    function handleDesignHostMessage(data: DesignHostMessage) {
      if (data.type === "design:init") {
        if (!parentOriginRef.current) {
          parentOriginRef.current = channel.hostOrigin;
        }
        const { previewUrl, routes, context } = data.data ?? {};
        if (typeof previewUrl === "string" && isBuilderPreviewUrl(previewUrl)) {
          setBuilderPreviewUrl(previewUrl);
          const nextShellInput: ShellDesignInput = {
            previewOrigin: builderPreviewOrigin(previewUrl),
            routes: Array.isArray(routes)
              ? routes.flatMap((route: unknown) => {
                  const path = (route as { path?: unknown })?.path;
                  return typeof path === "string" && path ? [{ path }] : [];
                })
              : [],
            projectId: context?.projectId,
            branchName: context?.branchName,
            builderOrgId: context?.builderOrgId,
            contentId: context?.contentId ?? undefined,
          };
          setShellInput((current) => {
            if (
              current &&
              JSON.stringify(current) === JSON.stringify(nextShellInput)
            ) {
              return current;
            }
            if (current && shellContextChanged(current, nextShellInput)) {
              clearPendingLiveEditStateRef.current();
            }
            return nextShellInput;
          });
        }
      }

      if (data.type === "design:previewUrlChanged") {
        const nextPreviewUrl = data.data?.previewUrl;
        if (
          typeof nextPreviewUrl === "string" &&
          isBuilderPreviewUrl(nextPreviewUrl)
        ) {
          setBuilderPreviewUrl(nextPreviewUrl);
          const previewOrigin = builderPreviewOrigin(nextPreviewUrl);
          setShellInput((current) => {
            if (!current || current.previewOrigin === previewOrigin) {
              return current;
            }
            clearPendingLiveEditStateRef.current();
            return { ...current, previewOrigin };
          });
        }
      }

      if (data.type === "design:showChat") {
        setActiveLeftPanel("agent");
      }

      if (data.type === "design:chatState") {
        handleHostChatState({
          next: data.data?.state,
          hostChatGeneratingRef,
          stagedSourceHandoffRef,
          stagedHandoffStartedRef,
          clearStartTimer: () => {
            if (stagedHandoffStartTimerRef.current !== undefined) {
              window.clearTimeout(stagedHandoffStartTimerRef.current);
              stagedHandoffStartTimerRef.current = undefined;
            }
          },
          setApplyingViaHost,
          reloadRunningAppPreviewFrames,
        });
      }
    }

    return channel.subscribe(handleDesignHostMessage);
  }, [builderHostProtocolActive]);

  const clearRedoStacks = useCallback(() => {
    contentRedoStackRef.current = [];
    contentRedoSelectionStackRef.current = [];
    localContentRedoStackRef.current = [];
    geometryRedoStackRef.current = [];
    fileCreationRedoStackRef.current = [];
    fileDeletionRedoStackRef.current = [];
    pendingVisualStyleRedoStackRef.current = [];
    pendingLiveNonStyleRedoStackRef.current = [];
    clipboardPasteRedoStackRef.current = [];
    pendingStructureRedoReplayRef.current = undefined;
    if (pendingStructureRedoReplayTimerRef.current !== undefined) {
      window.clearTimeout(pendingStructureRedoReplayTimerRef.current);
      pendingStructureRedoReplayTimerRef.current = undefined;
    }
    redoOrderRef.current = [];
    undoManagerRef.current?.clear(false, true);
  }, []);
  const clearPendingHistoryDirections = useCallback(() => {
    pendingHistoryDirectionsRef.current = [];
    pendingHistoryDrainScheduledRef.current = false;
  }, []);
  const historySourceReaderRef = useRef<(screenId: string) => string>(() => {
    throw new Error("History source reader is not initialized");
  });
  const captureCurrentSelection = useCallback((): GeometryHistorySelection => {
    recordDesignPerformance("captureCurrentSelection");
    return captureHistorySelectionFromOwners(
      {
        overviewSelectedScreenIds: [...overviewSelectedScreenIdsRef.current],
        selectedLayerIds: [...selectedLayerIdsStateRef.current],
        activeFileId: activeFileIdForUndoRef.current,
        explicitOverviewScreenIds: [
          ...explicitOverviewScreenSelectionRef.current,
        ],
      },
      codeLayerOwnerByNodeIdRef.current,
      (screenId) => historySourceReaderRef.current(screenId),
    );
  }, []);
  // Runs after every history push; same-value sets right after a commit still
  // re-render the whole editor, so only real changes are published.
  const publishedUndoRedoRef = useRef({ canUndo: false, canRedo: false });
  const publishUndoRedo = useCallback(
    (nextCanUndo: boolean, nextCanRedo: boolean) => {
      const published = publishedUndoRedoRef.current;
      if (published.canUndo !== nextCanUndo) setCanUndo(nextCanUndo);
      if (published.canRedo !== nextCanRedo) setCanRedo(nextCanRedo);
      publishedUndoRedoRef.current = {
        canUndo: nextCanUndo,
        canRedo: nextCanRedo,
      };
    },
    [],
  );
  const syncUndoRedoState = useCallback(() => {
    if (fileHistoryMutationPendingRef.current) {
      publishUndoRedo(false, false);
      return;
    }
    if (
      pendingHistoryDirectionsRef.current.length > 0 &&
      !pendingHistoryDrainScheduledRef.current
    ) {
      pendingHistoryDrainScheduledRef.current = true;
      queueMicrotask(function drainPendingHistory() {
        if (fileHistoryMutationPendingRef.current) {
          pendingHistoryDrainScheduledRef.current = false;
          return;
        }
        const direction = pendingHistoryDirectionsRef.current.shift();
        if (!direction) {
          pendingHistoryDrainScheduledRef.current = false;
          return;
        }
        replayPendingHistoryRef.current?.(direction);
        if (fileHistoryMutationPendingRef.current) {
          pendingHistoryDrainScheduledRef.current = false;
          return;
        }
        if (pendingHistoryDirectionsRef.current.length > 0) {
          queueMicrotask(drainPendingHistory);
        } else {
          pendingHistoryDrainScheduledRef.current = false;
        }
      });
    }
    const undoManager = undoManagerRef.current;
    const canUseOverviewHistory = viewModeRef.current === "overview";
    const activeHistoryFileId = activeFileIdForUndoRef.current;
    const hasLocalUndo =
      !canUseOverviewHistory &&
      findLastContentHistoryChangeIndex(
        localContentUndoStackRef.current,
        activeHistoryFileId,
      ) !== -1;
    const hasLocalRedo =
      !canUseOverviewHistory &&
      findLastContentHistoryChangeIndex(
        localContentRedoStackRef.current,
        activeHistoryFileId,
      ) !== -1;
    publishUndoRedo(
      Boolean(linkedComponentMutationQueueRef.current?.queue.hasPending()) ||
        contentUndoStackRef.current.some(
          (entry) => "linkedComponent" in entry && entry.linkedComponent,
        ) ||
        pendingVisualStyleEditsRef.current.length > 0 ||
        pendingLiveNonStyleUndoStackRef.current.length > 0 ||
        Boolean(undoManager?.canUndo()) ||
        hasLocalUndo ||
        clipboardPasteUndoStackRef.current.length > 0 ||
        (canUseOverviewHistory &&
          (contentUndoStackRef.current.length > 0 ||
            geometryUndoStackRef.current.length > 0 ||
            fileCreationUndoStackRef.current.length > 0 ||
            fileDeletionUndoStackRef.current.length > 0)),
      contentRedoStackRef.current.some(
        (entry) => "linkedComponent" in entry && entry.linkedComponent,
      ) ||
        pendingVisualStyleRedoStackRef.current.length > 0 ||
        pendingLiveNonStyleRedoStackRef.current.length > 0 ||
        Boolean(undoManager?.canRedo()) ||
        hasLocalRedo ||
        clipboardPasteRedoStackRef.current.length > 0 ||
        (canUseOverviewHistory &&
          (contentRedoStackRef.current.length > 0 ||
            geometryRedoStackRef.current.length > 0 ||
            fileCreationRedoStackRef.current.length > 0 ||
            fileDeletionRedoStackRef.current.length > 0)),
    );
  }, [publishUndoRedo]);
  useEffect(() => {
    pendingVisualStyleEditsRef.current = pendingVisualStyleEdits;
    pendingLiveEditReloadedTargetsRef.current.clear();
    syncUndoRedoState();
  }, [pendingVisualStyleEdits, syncUndoRedoState]);
  useEffect(() => {
    pendingLiveNonStyleEditsRef.current = pendingLiveNonStyleEdits;
    pendingLiveEditReloadedTargetsRef.current.clear();
    syncUndoRedoState();
  }, [pendingLiveNonStyleEdits, syncUndoRedoState]);
  const recordContentHistoryEntry = useCallback(
    (entry: ContentHistoryEntry, selectedLayerIdsOverride?: string[]) => {
      const changes = getContentHistoryChanges(entry).filter(
        hasContentHistoryChange,
      );
      if (changes.length === 0) return;
      const activeHistoryFileId = activeFileIdForUndoRef.current;
      if (
        activeHistoryFileId &&
        changes.some(
          (change) =>
            change.fileId === activeHistoryFileId &&
            change.before !== change.after,
        )
      ) {
        undoManagerRef.current?.clear(true, false);
        localContentUndoStackRef.current =
          localContentUndoStackRef.current.filter(
            (change) => change.fileId !== activeHistoryFileId,
          );
        localContentRedoStackRef.current =
          localContentRedoStackRef.current.filter(
            (change) => change.fileId !== activeHistoryFileId,
          );
        historyOrderRef.current = removeUndoRedoOrderKind(
          historyOrderRef.current,
          "content",
        );
        redoOrderRef.current = removeUndoRedoOrderKind(
          redoOrderRef.current,
          "content",
        );
      }
      contentUndoStackRef.current = [
        ...contentUndoStackRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
        changes.length === 1 ? changes[0] : { changes },
      ];
      const selection = captureCurrentSelection();
      contentUndoSelectionStackRef.current = [
        ...contentUndoSelectionStackRef.current.slice(
          -(MAX_DESIGN_UNDO_STACK - 1),
        ),
        captureHistorySelectionSources(
          {
            ...selection,
            ...(selectedLayerIdsOverride
              ? { selectedLayerIds: selectedLayerIdsOverride }
              : {}),
          },
          {
            ...selection.sourceContentByFileId,
            ...Object.fromEntries(
              changes.map((change) => [change.fileId, change.before]),
            ),
          },
        ),
      ];
      clearRedoStacks();
      historyOrderRef.current = [
        ...historyOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
        "file-content",
      ];
      syncUndoRedoState();
    },
    [clearRedoStacks, syncUndoRedoState],
  );
  const recordLocalContentHistoryEntry = useCallback(
    (change: ContentHistoryChange) => {
      if (change.before === change.after) return;
      localContentUndoStackRef.current = [
        ...localContentUndoStackRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
        change,
      ];
      historyOrderRef.current = [
        ...historyOrderRef.current.slice(-(MAX_DESIGN_UNDO_STACK - 1)),
        "content",
      ];
      clearRedoStacks();
      syncUndoRedoState();
    },
    [clearRedoStacks, syncUndoRedoState],
  );
  const recordLocalContentHistoryChangeFallback = useCallback(
    (change: ContentHistoryChange) => {
      if (
        historyOrderRef.current.lastIndexOf("file-content") >
        historyOrderRef.current.lastIndexOf("content")
      ) {
        localContentUndoStackRef.current = [
          ...localContentUndoStackRef.current.slice(
            -(MAX_DESIGN_UNDO_STACK - 1),
          ),
          change,
        ];
        return;
      }
      localContentUndoStackRef.current = mergeLocalContentHistoryFallback(
        localContentUndoStackRef.current,
        change,
      );
    },
    [],
  );
  const prepareTextCreationFinalization = useCallback(
    (
      fileId: string,
      nodeIds: readonly (string | null | undefined)[],
      finalContent: string,
    ) => {
      const pending = pendingTextCreationHistoryRef.current;
      if (
        !pending ||
        pending.fileId !== fileId ||
        !nodeIds.some((nodeId) => nodeId === pending.nodeId)
      ) {
        return {
          isCreationCommit: false,
          historyHandled: false,
          confirm: () => {},
        };
      }
      const consumePending = () => {
        if (pendingTextCreationHistoryRef.current !== pending) return false;
        pendingTextCreationHistoryRef.current = null;
        return true;
      };
      const result = finalizeTextCreationHistory(
        contentUndoStackRef.current,
        pending,
        finalContent,
      );
      if (result.status === "stale") {
        return {
          isCreationCommit: true,
          historyHandled: false,
          confirm: consumePending,
        };
      }
      return {
        isCreationCommit: true,
        historyHandled: true,
        confirm: () => {
          if (!consumePending()) return;
          contentUndoStackRef.current = result.stack;
          if (result.status === "rolled-back") {
            contentUndoSelectionStackRef.current =
              contentUndoSelectionStackRef.current.slice(0, -1);
            historyOrderRef.current = removeRecentUndoRedoOrderKinds(
              historyOrderRef.current,
              "file-content",
              1,
            );
          }
          syncUndoRedoState();
        },
      };
    },
    [syncUndoRedoState],
  );
  const recordExternalContentHistoryCheckpoint = useCallback(
    (change: ContentHistoryChange) => {
      if (change.before === change.after) return;
      const record = () => {
        if (contentHistoryScopeForViewMode(viewModeRef.current) === "global") {
          recordContentHistoryEntry(change);
          return;
        }
        undoManagerRef.current?.clear(true, false);
        recordLocalContentHistoryChangeFallback({
          ...change,
          isCheckpoint: true,
        });
        clearRedoStacks();
        syncUndoRedoState();
      };
      if (
        linkedComponentMutationQueueRef.current?.queue.interceptExternalCheckpoint(
          change,
          record,
        )
      )
        return;
      record();
    },
    [
      clearRedoStacks,
      recordContentHistoryEntry,
      recordLocalContentHistoryChangeFallback,
      syncUndoRedoState,
    ],
  );
  const clearLocalUndoRedoStacks = useCallback(() => {
    contentUndoStackRef.current = [];
    contentRedoStackRef.current = [];
    contentUndoSelectionStackRef.current = [];
    contentRedoSelectionStackRef.current = [];
    localContentUndoStackRef.current = [];
    localContentRedoStackRef.current = [];
    geometryUndoStackRef.current = [];
    geometryRedoStackRef.current = [];
    fileCreationUndoStackRef.current = [];
    fileCreationRedoStackRef.current = [];
    pendingFileCreationHistoryEntriesRef.current = [];
    pendingDuplicateGeometriesRef.current.clear();
    pendingDuplicateFilenamesRef.current.clear();
    duplicateInFlightRef.current.clear();
    duplicateRecoveryRef.current.clear();
    fileDeletionUndoStackRef.current = [];
    fileDeletionRedoStackRef.current = [];
    fileHistoryMutationPendingRef.current = false;
    clearPendingHistoryDirections();
    clipboardPasteUndoStackRef.current = [];
    clipboardPasteRedoStackRef.current = [];
    latestClipboardMutationContentRef.current.clear();
    historyOrderRef.current = [];
    redoOrderRef.current = [];
  }, [clearPendingHistoryDirections]);
  const recordFileCreationHistoryEntry = useCallback(
    (entry: FileCreationHistoryEntry) => {
      recordFileCreationHistoryEntryCommand({
        designId: id,
        entry,
        fileHistoryMutationPendingRef,
        pendingFileCreationHistoryEntriesRef,
        fileCreationUndoStackRef,
        historyOrderRef,
        clearRedoStacks,
        syncUndoRedoState,
      });
    },
    [clearRedoStacks, id, syncUndoRedoState],
  );
  const flushPendingFileCreationHistoryEntries = useCallback(() => {
    flushFileCreationHistoryEntries({
      designId: id,
      fileHistoryMutationPendingRef,
      pendingFileCreationHistoryEntriesRef,
      fileCreationUndoStackRef,
      historyOrderRef,
      clearRedoStacks,
      syncUndoRedoState,
    });
  }, [clearRedoStacks, id, syncUndoRedoState]);
  selectedLayerIdsStateRef.current = selectedLayerIdsState;
  overviewSelectedScreenIdsRef.current = overviewSelectedScreenIds;

  const discardPendingLiveStructureTransaction = useCallback(
    (transactionId: string) => {
      const matchesTransaction = (edit: PendingLiveStructureEdit) =>
        pendingLiveStructureEditsFromEdit(edit).some(
          (member) => member.transactionId === transactionId,
        );
      const nextPending = pendingLiveNonStyleEditsRef.current.filter(
        (edit) => edit.kind !== "structure" || !matchesTransaction(edit),
      );
      const nextUndo = pendingLiveNonStyleUndoStackRef.current.filter(
        (entry) =>
          entry.kind !== "structure" ||
          !pendingLiveStructureEditsFromUndoEntry(entry).some(
            (edit) => edit.transactionId === transactionId,
          ),
      );
      const nextRedo = pendingLiveNonStyleRedoStackRef.current.filter(
        (entry) =>
          entry.kind !== "structure" ||
          !pendingLiveStructureEditsFromUndoEntry(entry).some(
            (edit) => edit.transactionId === transactionId,
          ),
      );
      pendingLiveNonStyleEditsRef.current = nextPending;
      pendingLiveNonStyleUndoStackRef.current = nextUndo;
      pendingLiveNonStyleRedoStackRef.current = nextRedo;
      setPendingLiveNonStyleEdits(nextPending);
      syncUndoRedoState();
    },
    [syncUndoRedoState],
  );

  const hasPendingVisualStyleEdits =
    pendingVisualStyleEdits.length > 0 || pendingLiveNonStyleEdits.length > 0;

  const pendingVisualEditCount = useMemo(
    () =>
      getPendingVisualEditCount(
        pendingVisualStyleEdits,
        pendingLiveNonStyleEdits,
      ),
    [pendingLiveNonStyleEdits, pendingVisualStyleEdits],
  );
  const hasLocalPendingVisualEdits =
    pendingVisualStyleEdits.length > 0 || pendingLiveNonStyleEdits.length > 0;

  const layerPanelExpandedIds = useMemo(() => {
    if (viewMode !== "overview" || !createdOverviewLayerSelection) {
      return expandedLayerIds;
    }
    const next = new Set(expandedLayerIds);
    next.add(createdOverviewLayerSelection.screenId);
    return Array.from(next);
  }, [createdOverviewLayerSelection, expandedLayerIds, viewMode]);
  const handleInteractionStateChange = useCallback(
    (next: InteractionState | null) => {
      if (activeInteractionStateStateRef.current !== next) {
        setActiveInteractionStateState(next);
      }
    },
    [],
  );

  return {
    isBuilderDesignEmbed,
    builderPreviewUrl,
    shellInput,
    parentOriginRef,
    pendingVisualStyleEdits,
    setPendingVisualStyleEdits,
    pendingLiveNonStyleEdits,
    setPendingLiveNonStyleEdits,
    pendingVisualStyleEditsRef,
    pendingLiveNonStyleEditsRef,
    liveScreenIdsRef,
    pendingVisualStyleUndoStackRef,
    pendingVisualStyleRedoStackRef,
    pendingLiveNonStyleUndoStackRef,
    pendingLiveNonStyleRedoStackRef,
    pendingStructureRedoReplayRef,
    stagedSourceHandoffRef,
    stagedHandoffStartedRef,
    stagedHandoffStartTimerRef,
    applyingViaHost,
    setApplyingViaHost,
    clearPendingLiveEditState,
    clearPendingLiveEditStateRef,
    clearReloadedPendingLiveEdits,
    handleLiveScreenRuntimeReload,
    activeLeftPanel,
    designLeftPanel,
    setActiveLeftPanel,
    collapseLeftPanel,
    commentsPanelOpen,
    setCommentsPanelOpen,
    floatingTopChromeHeight,
    setFloatingTopChromeHeight,
    leftSidebarWidth,
    setLeftSidebarWidth,
    rightSidebarWidth,
    setRightSidebarWidth,
    minimalUi,
    setMinimalUi,
    isMobileViewport,
    leftSidebarContentRef,
    rightSidebarContentRef,
    expandedLayerIds,
    setExpandedLayerIds,
    revealLayerIds,
    selectedLayerIdsState,
    setSelectedLayerIdsState,
    selectedScreenStyleChangeRef,
    renderedElementInfoByLayerKeyRef,
    renderedElementInfoRevisionRef,
    renderedElementInfoVersion,
    setRenderedElementInfoVersion,
    rehydrateRenderedElementInfoRef,
    invalidateRenderedElementInfo,
    rehydrateRenderedInfoAfterPreview,
    codeLayerOwnerByNodeIdRef,
    revealLayer,
    overviewSelectedScreenIds,
    setOverviewSelectedScreenIds,
    createdOverviewLayerSelection,
    setCreatedOverviewLayerSelection,
    pendingOverviewScreenSelectionRef,
    pendingOverviewLayerSelectionRef,
    hasActiveSelectionRef,
    pendingTextCreationHistoryRef,
    clearPendingOverviewLayerSelectionTimer,
    schedulePendingOverviewLayerSelectionClear,
    lockedLayerIds,
    setLockedLayerIds,
    hiddenLayerIds,
    setHiddenLayerIds,
    layerStateOverridesRef,
    applyLayerStatePreview,
    hasSystemClipboardImages,
    setHasSystemClipboardImages,
    menuClipboardReadIdRef,
    latestClipboardMutationContentRef,
    clipboardPasteUndoStackRef,
    clipboardPasteRedoStackRef,
    activeBreakpointWidthState,
    setActiveBreakpointWidthState,
    activeBreakpointWidthStateRef,
    activeInteractionStateState,
    startSidebarResize,
    canUndo,
    canRedo,
    undoManagerRef,
    linkedComponentMutationQueueRef,
    contentUndoStackRef,
    contentRedoStackRef,
    contentUndoSelectionStackRef,
    contentRedoSelectionStackRef,
    localContentUndoStackRef,
    localContentRedoStackRef,
    activeFileIdForUndoRef,
    geometryUndoStackRef,
    geometryRedoStackRef,
    selectedLayerIdsStateRef,
    overviewSelectedScreenIdsRef,
    explicitOverviewScreenSelectionRef,
    fileCreationUndoStackRef,
    fileCreationRedoStackRef,
    pendingDuplicateGeometriesRef,
    pendingDuplicateFilenamesRef,
    duplicateInFlightRef,
    duplicateRecoveryRef,
    fileDeletionUndoStackRef,
    fileDeletionRedoStackRef,
    fileHistoryMutationPendingRef,
    pendingHistoryDirectionsRef,
    replayPendingHistoryRef,
    historyOrderRef,
    redoOrderRef,
    clearRedoStacks,
    clearPendingHistoryDirections,
    historySourceReaderRef,
    captureCurrentSelection,
    syncUndoRedoState,
    recordContentHistoryEntry,
    recordLocalContentHistoryEntry,
    recordLocalContentHistoryChangeFallback,
    prepareTextCreationFinalization,
    recordExternalContentHistoryCheckpoint,
    clearLocalUndoRedoStacks,
    recordFileCreationHistoryEntry,
    flushPendingFileCreationHistoryEntries,
    discardPendingLiveStructureTransaction,
    hasPendingVisualStyleEdits,
    pendingVisualEditCount,
    hasLocalPendingVisualEdits,
    layerPanelExpandedIds,
    handleInteractionStateChange,
  };
}

export type EditorHistory = ReturnType<typeof useEditorHistory>;
