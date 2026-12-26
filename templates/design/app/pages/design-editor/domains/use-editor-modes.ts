import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { hasTimedOutBuild, isBuildSettled } from "@shared/build-status";
import { getFrameGroupBounds } from "@shared/canvas-math";
import { type CodeLayerNode } from "@shared/code-layer";
import {
  appFrameScope,
  frameRoute,
  routeWithState,
} from "@shared/interact-location";
import { type NodeRewriteProposal } from "@shared/node-rewrite";
import { parsePenNodes } from "@shared/pen-path";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { flushSync } from "react-dom";

import { isShowKeyboardShortcutsHotkey } from "@/hooks/useDesignHotkeys";
import { prettyScreenName } from "@/lib/screen-names";

import { useAnStudioEnabled } from "../../../lib/an-studio";
import {
  boardRenderOffset,
  penPathForVectorEdit,
  penPathScreenContentOffset,
  primitiveVectorEditSource,
} from "../clone-and-pen-edit";
import {
  collectCodeLayerAncestors,
  elementInfoFromCodeLayerNode,
  findCodeLayerSiblingOrder,
} from "../code-layer-state";
import { runEnterHotkey } from "../commands/enter-hotkey";
import {
  runEnterSingleScreen,
  type EnterSingleScreenOptions,
} from "../commands/enter-single-screen";
import { runEscapeHotkey } from "../commands/escape-hotkey";
import { runModeChange } from "../commands/mode-change";
import { runRequestDarkStyles } from "../commands/request-dark-styles";
import { runTrackUndoableEdit } from "../commands/track-undoable-edit";
import {
  clearEditsDiscardedLocalEdits,
  runFencedVisualEditClear,
} from "../commands/visual-edit-publication-fence";
import {
  clearOverviewInteractTarget,
  getFocusedScreenNavigationPlan,
} from "../created-screen-navigation";
import { isUrlBackedScreen } from "../derive/url-screen";
import { getDesignDataRecord } from "../design-data-geometry-utils";
import { hasOpenOverlay, OVERLAY_STATE_ATTRIBUTES } from "../dom-guards";
import { OVERVIEW_ZOOM_THRESHOLD } from "../editor-constants";
import {
  getAllScreenFrameEntries,
  getScreenFrameOriginCanvas,
  shouldPopToOverviewOnZoomChange,
} from "../overview-camera";
import {
  discardPendingLiveEditCollections,
  resolveOverviewScreenSourceType,
} from "../pending-edits";
import { cancelPrototypeNavigationTransition } from "../prototype-navigation-transition";
import {
  findInteractToolbar,
  measureInteractLayout,
  computeInteractZoomToFit,
  findInteractDock,
  mutationsTouchInteractToolbar,
  resolveInteractPreviewSize,
} from "../responsive-interact";
import { hasSelectableCodeLayerParent } from "../selection-state";
import {
  commentModeReturnOptions,
  resolveCommentModeExit,
} from "../tool-state";
import { type EditorMode } from "../types";
import { useDesignBuildBatch } from "../use-design-build-batch";
import type { EditorActiveScreenAndGeometry } from "./use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "./use-editor-canvas-and-screens";
import type { EditorContentAndComponents } from "./use-editor-content-and-components";
import type { EditorCore } from "./use-editor-core";
import type { EditorEditCommands } from "./use-editor-edit-commands";
import type { EditorExportAndHandoff } from "./use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "./use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";
import type { EditorLayoutAndStructure } from "./use-editor-layout-and-structure";
import type { EditorLiveEditsAndPresence } from "./use-editor-live-edits-and-presence";
import type { EditorToolsAndVectors } from "./use-editor-tools-and-vectors";
import { useInteractControls } from "./use-interact-controls";
import { useInteractLocation } from "./use-interact-location";

export function useEditorModes({
  editorCore,
  editorHistory,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  editorActiveScreenAndGeometry,
  editorCanvasAndScreens,
  editorLiveEditsAndPresence,
  editorContentAndComponents,
  editorToolsAndVectors,
  editorLayoutAndStructure,
  editorEditCommands,
  editorExportAndHandoff,
  clearCodingHandoffError,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorCanvasAndScreens: EditorCanvasAndScreens;
  editorLiveEditsAndPresence: EditorLiveEditsAndPresence;
  editorContentAndComponents: EditorContentAndComponents;
  editorToolsAndVectors: EditorToolsAndVectors;
  editorLayoutAndStructure: EditorLayoutAndStructure;
  editorEditCommands: EditorEditCommands;
  editorExportAndHandoff: EditorExportAndHandoff;
  clearCodingHandoffError: () => void;
}) {
  const {
    t,
    id,
    embedded,
    mode,
    setMode,
    overviewInteractScreenId,
    setOverviewInteractScreenId,
    overviewInteractScreenIdRef,
    activeTool,
    setActiveTool,
    viewMode,
    setViewMode,
    viewModeRef,
    selectedElement,
    selectedElementRef,
    setSelectedElement,
    setPendingVisualEditRecoveryVisible,
    clearPendingEditSessionRecoveryRef,
    requestPendingVisualStyleRevert,
    requestPendingLiveNonStyleRevert,
    setHoveredElement,
    activeFileId,
    setActiveFileId,
    previewThemeStatusByScreenId,
    liveRoutePathsByScreenId,
    handleLiveRoutePathChange,
  } = editorCore;
  const {
    pendingVisualStyleEdits,
    pendingLiveNonStyleEdits,
    pendingVisualStyleEditsRef,
    pendingLiveNonStyleEditsRef,
    clearPendingLiveEditState,
    setMinimalUi,
    setExpandedLayerIds,
    selectedLayerIdsState,
    setSelectedLayerIdsState,
    codeLayerOwnerByNodeIdRef,
    overviewSelectedScreenIds,
    overviewSelectedScreenIdsRef,
    setOverviewSelectedScreenIds,
    hiddenLayerIds,
    setCreatedOverviewLayerSelection,
    pendingOverviewScreenSelectionRef,
    pendingOverviewLayerSelectionRef,
    clearPendingOverviewLayerSelectionTimer,
    activeBreakpointWidthStateRef,
    linkedComponentMutationQueueRef,
    explicitOverviewScreenSelectionRef,
    fileHistoryMutationPendingRef,
    pendingHistoryDirectionsRef,
    replayPendingHistoryRef,
    historyOrderRef,
    undoManagerRef,
  } = editorHistory;
  const {
    setRuntimeLayerSnapshotRequest,
    lastOverviewSelectedScreenIdsRef,
    applySelectionChange,
    pinMode,
    setPinMode,
    canEditDesign,
    canCommentDesign,
    design,
  } = editorGenerationAndAccess;
  const {
    files,
    overviewFiles,
    pendingNodeRewriteByFile,
    canvasFrameGeometryById,
    boardFileId,
    overviewScreens,
    remoteVisualEditPending,
    designSourceType,
    designDataJson,
    visualEditPendingQuery,
    settlePendingTweakSaves,
    resetTweakSelectionsToSourceBaseline,
    pendingTweakChanges,
    persistedTweakSelectionsRevision,
  } = editorFilesAndSaving;
  const {
    pendingVisualEditPublicationQueueRef,
    pendingVisualEditClearFenceRef,
    layersPanelRef,
  } = editorExportAndHandoff;
  const {
    setScreenZoom,
    setCameraCommand,
    cameraCommandNonceRef,
    screenZoomByIdRef,
    setInteractDeviceName,
    interactDeviceSize,
    setInteractDeviceSize,
    interactFormat,
    interactTheme,
    setInteractTheme,
    exportCanvasFrameGeometryById,
    activeFile,
    handleBreakpointBarSelect,
    liveFrameCopyRequested,
    setLiveFrameCopyRequested,
  } = editorActiveScreenAndGeometry;
  const {
    setOverviewClearSelectionRequest,
    boardContentBounds,
    cancelActiveEditorDrag,
    getProjectionContentForScreen,
  } = editorCanvasAndScreens;
  const { zoom, canvasContainerRef, getOverviewFrameIframe } =
    editorLiveEditsAndPresence;
  const { setUiHidden } = editorContentAndComponents;
  const { setVectorEditingState, selectionRevisionRef } = editorToolsAndVectors;
  const { showComments } = editorLayoutAndStructure;
  const { runCurrentUndo, runCurrentRedo } = editorEditCommands;

  const [interactAvailableSize, setInteractAvailableSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [interactBottomInset, setInteractBottomInset] = useState(0);
  const interactPreviewSize = useMemo(
    () =>
      resolveInteractPreviewSize({
        format: interactFormat,
        device: interactDeviceSize,
        available: interactAvailableSize,
      }),
    [interactAvailableSize, interactDeviceSize, interactFormat],
  );
  const interactZoom = interactAvailableSize
    ? computeInteractZoomToFit({
        availableWidth: interactAvailableSize.width,
        availableHeight: interactAvailableSize.height,
        deviceWidth: interactPreviewSize.width,
        deviceHeight: interactPreviewSize.height,
      })
    : 100;
  const [keyboardShortcutsOpen, setKeyboardShortcutsOpen] = useState(false);
  const [nudgeAmountOpen, setNudgeAmountOpen] = useState(false);
  const keyboardShortcutsReturnFocusRef = useRef<HTMLElement | null>(null);
  const projectMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const suppressProjectMenuReturnFocusRef = useRef(false);
  const overviewCommentPinNonceRef = useRef(0);
  const [overviewCommentPinRequest, setOverviewCommentPinRequest] = useState<{
    nonce: number;
    canvasPoint: { x: number; y: number };
  } | null>(null);

  const historyDispatchRef = useRef({
    undo: runCurrentUndo,
    redo: runCurrentRedo,
  });
  historyDispatchRef.current = { undo: runCurrentUndo, redo: runCurrentRedo };
  const dispatchHistory = useCallback((direction: "undo" | "redo") => {
    if (fileHistoryMutationPendingRef.current) {
      pendingHistoryDirectionsRef.current.push(direction);
      return;
    }
    const pendingCountBefore =
      pendingVisualStyleEditsRef.current.length +
      pendingLiveNonStyleEditsRef.current.length;
    const run = () => {
      historyDispatchRef.current[direction]();
      const pendingCountAfter =
        pendingVisualStyleEditsRef.current.length +
        pendingLiveNonStyleEditsRef.current.length;
      if (pendingCountBefore > 0 && pendingCountAfter === 0) {
        clearPendingEditSessionRecoveryRef.current();
      }
    };
    const queue = linkedComponentMutationQueueRef.current?.queue;
    const pending = queue
      ? queue.dispatchHistory(queue.hasPending() ? () => flushSync(run) : run)
      : run();
    if (pending)
      void pending.catch((error) =>
        toast.add({ type: "error", title: String(error) }),
      );
  }, []);
  replayPendingHistoryRef.current = dispatchHistory;
  const handleUndo = useCallback(
    () => dispatchHistory("undo"),
    [dispatchHistory],
  );
  const handleRedo = useCallback(
    () => dispatchHistory("redo"),
    [dispatchHistory],
  );
  const trackUndoableEdit = useCallback(
    (edit: () => void) =>
      runTrackUndoableEdit(
        { historyOrderRef, undoManagerRef, undo: handleUndo },
        edit,
      ),
    [handleUndo],
  );

  const runEditorViewTransition = useCallback((update: () => void) => {
    if (typeof document === "undefined") {
      update();
      return;
    }

    const startViewTransition = (
      document as Document & {
        startViewTransition?: (callback: () => void) => unknown;
      }
    ).startViewTransition;

    if (typeof startViewTransition !== "function") {
      update();
      return;
    }

    let transition:
      | {
          ready?: Promise<unknown>;
          finished?: Promise<unknown>;
          updateCallbackDone?: Promise<unknown>;
        }
      | undefined;
    try {
      transition = startViewTransition.call(document, () => {
        flushSync(update);
      }) as typeof transition;
    } catch {
      update();
      return;
    }
    transition?.ready?.catch(() => {});
    transition?.finished?.catch(() => {});
    transition?.updateCallbackDone?.catch(() => {});
  }, []);

  const getRestoredOverviewSelection = useCallback(() => {
    const fileIds = new Set(files.map((file) => file.id));
    const restored = lastOverviewSelectedScreenIdsRef.current.filter((id) =>
      fileIds.has(id),
    );
    if (restored.length > 0) return restored;
    return activeFileId && fileIds.has(activeFileId) ? [activeFileId] : [];
  }, [activeFileId, files]);
  const rememberOverviewScreenSelection = useCallback((screenId: string) => {
    lastOverviewSelectedScreenIdsRef.current = [screenId];
  }, []);

  const focusOverviewScreen = useCallback(
    (
      screenId: string,
      options?: { fromPrototypeNavigation?: boolean; allowUnloaded?: boolean },
    ) => {
      // A fresh copy has no loaded source yet; only Show on canvas may focus it.
      const known = options?.allowUnloaded ? overviewFiles : files;
      if (!known.some((file) => file.id === screenId)) return;
      if (!options?.fromPrototypeNavigation) {
        cancelPrototypeNavigationTransition();
      }
      const geometry = exportCanvasFrameGeometryById[screenId];
      const plan = geometry
        ? getFocusedScreenNavigationPlan({
            screenId,
            geometry: {
              x: geometry.x as number,
              y: geometry.y as number,
              width: geometry.width as number,
              height: geometry.height as number,
            },
          })
        : null;
      selectionRevisionRef.current += 1;
      explicitOverviewScreenSelectionRef.current = [screenId];
      lastOverviewSelectedScreenIdsRef.current = [screenId];
      pendingOverviewScreenSelectionRef.current = null;
      pendingOverviewLayerSelectionRef.current = null;
      clearPendingOverviewLayerSelectionTimer();
      setCreatedOverviewLayerSelection(null);
      setOverviewSelectedScreenIds(plan?.selectedScreenIds ?? [screenId]);
      setSelectedLayerIdsState(plan?.selectedLayerIds ?? [screenId]);
      setActiveFileId(plan?.activeFileId ?? screenId);
      setSelectedElement(null);
      setHoveredElement(null);
      setActiveTool(plan?.tool ?? "move");
      setMode(plan?.editorMode ?? "edit");
      setPinMode(plan?.pinMode ?? false);
      clearOverviewInteractTarget({
        setOverviewInteractScreenId,
        overviewInteractScreenIdRef,
      });
      viewModeRef.current = "overview";
      setViewMode("overview");
      if (activeBreakpointWidthStateRef.current !== undefined) {
        handleBreakpointBarSelect(undefined);
      }

      if (plan) {
        cameraCommandNonceRef.current += 1;
        setCameraCommand({
          ...plan.camera,
          nonce: cameraCommandNonceRef.current,
        });
      }
    },
    [
      activeBreakpointWidthStateRef,
      cameraCommandNonceRef,
      clearPendingOverviewLayerSelectionTimer,
      exportCanvasFrameGeometryById,
      files,
      overviewFiles,
      handleBreakpointBarSelect,
      lastOverviewSelectedScreenIdsRef,
      overviewInteractScreenIdRef,
      pendingOverviewLayerSelectionRef,
      pendingOverviewScreenSelectionRef,
      explicitOverviewScreenSelectionRef,
      selectionRevisionRef,
      setActiveFileId,
      setActiveTool,
      setCameraCommand,
      setCreatedOverviewLayerSelection,
      setHoveredElement,
      setMode,
      setOverviewInteractScreenId,
      setOverviewSelectedScreenIds,
      setPinMode,
      setSelectedElement,
      setSelectedLayerIdsState,
      setViewMode,
      viewModeRef,
    ],
  );

  const enterOverviewFromZoom = useCallback(
    (requestedMode?: EditorMode) => {
      if (viewModeRef.current === "overview") return;
      viewModeRef.current = "overview";
      pendingOverviewScreenSelectionRef.current = null;
      pendingOverviewLayerSelectionRef.current = null;
      clearPendingOverviewLayerSelectionTimer();
      setCreatedOverviewLayerSelection(null);
      const restoredOverviewSelection = getRestoredOverviewSelection();
      // Cleared with the view switch: alone, it unmounts the canvas for a frame and resets its camera.
      runEditorViewTransition(() => {
        clearOverviewInteractTarget({
          setOverviewInteractScreenId,
          overviewInteractScreenIdRef,
        });
        // Comment mode is armed here: the view transition runs this callback
        // later, so arming after the call would be overwritten by it.
        const armsCommentPin = requestedMode === "comment";
        setPinMode(armsCommentPin);
        setMode(requestedMode ?? "edit");
        setSelectedElement(null);
        setHoveredElement(null);
        setActiveTool(armsCommentPin ? "comment" : "move");
        setOverviewSelectedScreenIds(restoredOverviewSelection);
        setSelectedLayerIdsState(restoredOverviewSelection);
        setViewMode("overview");
      });
    },
    [
      clearPendingOverviewLayerSelectionTimer,
      getRestoredOverviewSelection,
      overviewInteractScreenIdRef,
      runEditorViewTransition,
      setOverviewInteractScreenId,
    ],
  );

  const enterSingleScreen = useCallback(
    (fileId?: string | null, options?: EnterSingleScreenOptions) =>
      runEnterSingleScreen(
        {
          activeFileId,
          canvasFrameGeometryById,
          clearPendingOverviewLayerSelectionTimer,
          overviewScreens,
          pendingOverviewLayerSelectionRef,
          pendingOverviewScreenSelectionRef,
          runEditorViewTransition,
          screenZoomByIdRef,
          setActiveFileId,
          setActiveTool,
          setCreatedOverviewLayerSelection,
          setHoveredElement,
          setInteractDeviceName,
          setInteractDeviceSize,
          setMode,
          setPinMode,
          setScreenZoom,
          setSelectedElement,
          setVectorEditingState,
          setViewMode,
          viewModeRef,
        },
        fileId,
        options,
      ),
    [
      activeFileId,
      canvasFrameGeometryById,
      clearPendingOverviewLayerSelectionTimer,
      overviewScreens,
      runEditorViewTransition,
      setVectorEditingState,
    ],
  );
  const responsiveInteractActive =
    mode === "interact" && viewMode === "single" && !!activeFile && !embedded;

  const lastSettledSingleZoomRef = useRef<number | null>(null);
  const suppressOverviewPopForExplicitZoomRef = useRef(false);
  const commentReturnOptionsRef =
    useRef<ReturnType<typeof commentModeReturnOptions>>(null);
  useEffect(() => {
    if (mode === "comment") return;
    commentReturnOptionsRef.current = commentModeReturnOptions(
      mode,
      activeFile?.id,
    );
  }, [activeFile?.id, mode]);

  useEffect(() => {
    if (!activeFile || viewMode !== "single" || mode !== "edit") {
      lastSettledSingleZoomRef.current = null;
      return;
    }
    const previousZoom = lastSettledSingleZoomRef.current;
    lastSettledSingleZoomRef.current = zoom;
    const suppressPop = suppressOverviewPopForExplicitZoomRef.current;
    suppressOverviewPopForExplicitZoomRef.current = false;
    if (
      shouldPopToOverviewOnZoomChange({
        previousZoom,
        zoom,
        threshold: OVERVIEW_ZOOM_THRESHOLD,
        suppressExplicitZoom: suppressPop,
      })
    ) {
      enterOverviewFromZoom();
    }
  }, [activeFile, enterOverviewFromZoom, mode, viewMode, zoom]);

  const handleModeChange = useCallback(
    (
      next: EditorMode,
      options?: {
        discardPendingLiveEdits?: boolean;
        pendingLiveEditsAlreadyHandled?: boolean;
        targetFileId?: string;
        keepInteractDevice?: boolean;
        fromPrototypeNavigation?: boolean;
      },
    ) => {
      const { fromPrototypeNavigation, ...modeOptions } = options ?? {};
      if (!fromPrototypeNavigation) cancelPrototypeNavigationTransition();
      return runModeChange(
        {
          activeFile,
          canEditDesign,
          onPendingVisualEditsBlocked: () =>
            setPendingVisualEditRecoveryVisible(true),
          hasPendingVisualEdits:
            pendingVisualStyleEdits.length > 0 ||
            pendingLiveNonStyleEdits.length > 0 ||
            remoteVisualEditPending,
          clearPendingLiveEditState,
          enterOverviewFromZoom,
          enterSingleScreen,
          files,
          pendingLiveNonStyleEdits,
          pendingVisualStyleEdits,
          requestPendingLiveNonStyleRevert,
          requestPendingVisualStyleRevert,
          setActiveFileId,
          setActiveTool,
          setMode,
          setPinMode,
          setSelectedElement,
          rememberOverviewScreenSelection,
          overviewScreens,
          // Read at click time: selection changes far more often than this callback should.
          overviewSelectedScreenIds: overviewSelectedScreenIdsRef.current,
          hiddenScreenIds: hiddenLayerIds,
          selectionScreenId: selectedElementRef.current
            ? (activeFile?.id ?? null)
            : null,
          overviewInteractScreenId,
          setOverviewInteractScreenId,
          t,
          viewModeRef,
        },
        next,
        options ? modeOptions : undefined,
      );
    },
    [
      activeFile,
      canEditDesign,
      setPendingVisualEditRecoveryVisible,
      remoteVisualEditPending,
      pendingLiveNonStyleEdits,
      pendingVisualStyleEdits,
      clearPendingLiveEditState,
      enterOverviewFromZoom,
      enterSingleScreen,
      requestPendingLiveNonStyleRevert,
      requestPendingVisualStyleRevert,
      rememberOverviewScreenSelection,
      t,
      files,
      overviewScreens,
      hiddenLayerIds,
      overviewInteractScreenId,
    ],
  );
  const handleExitResponsiveInteract = useCallback(() => {
    setRuntimeLayerSnapshotRequest(Date.now() + Math.random());
    handleModeChange("edit");
  }, [handleModeChange]);
  const navigateInteractToScreen = useCallback(
    (screenId: string) =>
      handleModeChange("interact", {
        targetFileId: screenId,
        keepInteractDevice: true,
      }),
    [handleModeChange],
  );
  const anStudioEnabled = useAnStudioEnabled();
  const interactLocationEnabled =
    anStudioEnabled && designSourceType === "fusion";
  const screenMetadata = useMemo(
    () => getDesignDataRecord(designDataJson, "screenMetadata"),
    [designDataJson],
  );
  const { interactRoutePathFor, capturedFrameAtPage } = useInteractLocation({
    enabled: interactLocationEnabled,
    designId: id,
    interactActive: responsiveInteractActive,
    activeScreenId: activeFile?.id ?? null,
    screens: overviewScreens,
    screenMetadata,
    liveRoutePathsByScreenId,
    setLiveRoutePath: handleLiveRoutePathChange,
    focusScreen: focusOverviewScreen,
  });
  const appScreenId = useMemo(
    () =>
      overviewScreens.find(
        (screen) =>
          resolveOverviewScreenSourceType(screen, designSourceType) ===
            "fusion" && !appFrameScope(screenMetadata[screen.id]),
      )?.id ?? null,
    [overviewScreens, designSourceType, screenMetadata],
  );
  const openAppFrameInInteract = useCallback(
    (frameId: string) => {
      const frame = overviewScreens.find((screen) => screen.id === frameId);
      const route = frame ? frameRoute(frame, screenMetadata[frameId]) : null;
      if (!appScreenId || !route) return;
      handleLiveRoutePathChange(appScreenId, routeWithState(route));
      navigateInteractToScreen(appScreenId);
    },
    [
      appScreenId,
      overviewScreens,
      screenMetadata,
      handleLiveRoutePathChange,
      navigateInteractToScreen,
    ],
  );
  const [pendingRefreshFrameId, setPendingRefreshFrameId] = useState<
    string | null
  >(null);
  const clearPendingRefreshFrame = useCallback(
    () => setPendingRefreshFrameId(null),
    [],
  );
  const refreshAppFrame = useCallback(
    (frameId: string) => {
      setPendingRefreshFrameId(frameId);
      openAppFrameInInteract(frameId);
    },
    [openAppFrameInInteract],
  );
  const copyLiveFrame = useCallback(() => {
    if (!appScreenId) return;
    toast.close("live-frame-locked");
    setPendingRefreshFrameId(appScreenId);
    navigateInteractToScreen(appScreenId);
  }, [appScreenId, navigateInteractToScreen]);
  // The agent's request can land before the overview screens load, so it waits for the live frame.
  useEffect(() => {
    if (!liveFrameCopyRequested || !appScreenId) return;
    setLiveFrameCopyRequested(false);
    copyLiveFrame();
  }, [
    liveFrameCopyRequested,
    appScreenId,
    copyLiveFrame,
    setLiveFrameCopyRequested,
  ]);
  const editLiveFrame = useCallback(() => {
    toast.add({
      id: "live-frame-locked",
      title: t("designEditor.liveFrame.locked"),
      actionProps: canEditDesign
        ? {
            children: t("designEditor.liveFrame.makeCopy"),
            onClick: copyLiveFrame,
          }
        : undefined,
    });
  }, [canEditDesign, copyLiveFrame, t]);
  const capturedFrames = useMemo(
    () =>
      interactLocationEnabled
        ? overviewScreens.flatMap((screen) => {
            const metadata = screenMetadata[screen.id] as
              | {
                  title?: unknown;
                  appCapture?: {
                    location?: { width?: unknown };
                    capturedAt?: unknown;
                  };
                }
              | undefined;
            const route = appFrameScope(metadata)
              ? frameRoute(screen, metadata)
              : null;
            if (!route) return [];
            const width = metadata?.appCapture?.location?.width;
            const capturedAt = metadata?.appCapture?.capturedAt;
            return [
              {
                id: screen.id,
                ...route,
                page: route.state
                  ? `${route.route} · ${route.state}`
                  : route.route,
                name:
                  typeof metadata?.title === "string" && metadata.title
                    ? metadata.title
                    : prettyScreenName(screen.filename),
                ...(typeof width === "number" ? { width } : {}),
                ...(typeof capturedAt === "string" ? { capturedAt } : {}),
              },
            ];
          })
        : [],
    [interactLocationEnabled, overviewScreens, screenMetadata],
  );
  const frameStatus = useActionQuery(
    "read-app-frame-status",
    { designId: id ?? "" },
    { enabled: Boolean(id) && capturedFrames.length > 0 },
  );
  const designBuild = useDesignBuildBatch(id ?? "", anStudioEnabled);
  const pendingBatch = useRef<string | null>(null);
  const seenBatchId = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (designBuild.batchId === undefined) return;
    const previousBatchId = seenBatchId.current;
    seenBatchId.current = designBuild.batchId;
    // A short build can start and finish between two polls, and its rows turn
    // "sent" only after the run is marked done, so wait for the batch to settle.
    const unsettled = !isBuildSettled(
      designBuild.running,
      designBuild.outcome,
      designBuild.changes ?? [],
    );
    const newBatch =
      previousBatchId !== undefined && designBuild.batchId !== previousBatchId;
    if (unsettled || newBatch) pendingBatch.current = designBuild.batchId;
    if (unsettled || !designBuild.batchId) return;
    if (pendingBatch.current !== designBuild.batchId) return;
    pendingBatch.current = null;
    if (designBuild.changes?.some((row) => row.status === "error")) {
      toast.add({
        id: "build-failed",
        type: "error",
        title: t("fusionApp.banner.buildFailed"),
      });
    }
    if (hasTimedOutBuild(designBuild.outcome, designBuild.changes ?? [])) {
      toast.add({
        id: "build-timed-out",
        type: "error",
        title: t("fusionApp.banner.buildTimedOut"),
      });
    }
    const landed = new Set(
      designBuild.changes
        ?.filter((row) => row.status === "sent" || row.status === "landed")
        .map((row) => row.frameId),
    );
    for (const frame of capturedFrames) {
      if (!landed.has(frame.id)) continue;
      toast.add({
        id: `built-${frame.id}`,
        type: "success",
        title: t("designEditor.liveFrame.built", {
          name: frame.name,
          route: frame.route,
        }),
      });
    }
  }, [
    designBuild.running,
    designBuild.batchId,
    designBuild.changes,
    designBuild.outcome,
    capturedFrames,
    t,
  ]);
  const appFrameLabels = useMemo(
    () =>
      Object.fromEntries(
        capturedFrames.map((frame) => [
          frame.id,
          {
            page: frame.page,
            stale: Boolean(frameStatus.data?.frames[frame.id]?.codeChanged),
          },
        ]),
      ),
    [capturedFrames, frameStatus.data],
  );
  const appFrameRefresh = useMemo(() => {
    const atPage = capturedFrames.find(
      (captured) => captured.id === capturedFrameAtPage,
    );
    // Several copies can share a page; refresh the one that was asked for.
    const pending = capturedFrames.find(
      (captured) => captured.id === pendingRefreshFrameId,
    );
    const frame =
      pending && atPage && pending.page === atPage.page ? pending : atPage;
    const scope = frame ? appFrameScope(screenMetadata[frame.id]) : null;
    if (!frame || (scope !== "page" && scope !== "viewport")) return null;
    return {
      id: frame.id,
      name: frame.name,
      mode: scope === "page" ? ("page" as const) : ("visible" as const),
      route: frame.route,
    };
  }, [
    capturedFrameAtPage,
    capturedFrames,
    pendingRefreshFrameId,
    screenMetadata,
  ]);
  const requestDarkStyles = useCallback(() => {
    runRequestDarkStyles({
      designId: id,
      designTitle: design?.title,
      activeFile,
    });
  }, [activeFile, design?.title, id]);
  // A captured copy is a snapshot of the running app, not another app to run.
  const interactPickerScreens = useMemo(() => {
    const copyIds = new Set(capturedFrames.map((frame) => frame.id));
    return overviewScreens.filter((screen) => !copyIds.has(screen.id));
  }, [capturedFrames, overviewScreens]);
  const interactControls = useInteractControls({
    active: responsiveInteractActive,
    activeScreenId: activeFile?.id ?? null,
    screens: interactPickerScreens,
    interactTheme,
    setInteractTheme,
    requestDarkStyles,
    activeThemeStatus: activeFile
      ? previewThemeStatusByScreenId[activeFile.id]
      : undefined,
    activeScreenUrlBacked: isUrlBackedScreen(
      overviewScreens.find((screen) => screen.id === activeFile?.id),
      designSourceType,
    ),
    navigateToScreen: navigateInteractToScreen,
  });
  const handleOverviewFrameAction = useCallback(
    (screenId: string) => focusOverviewScreen(screenId),
    [focusOverviewScreen],
  );
  const pendingShowOnCanvasRef = useRef<string | null>(null);
  const showScreenOnCanvas = useCallback(
    (screenId: string) => {
      if (overviewFiles.some((file) => file.id === screenId)) {
        pendingShowOnCanvasRef.current = null;
        focusOverviewScreen(screenId, { allowUnloaded: true });
      } else {
        pendingShowOnCanvasRef.current = screenId;
      }
    },
    [overviewFiles, focusOverviewScreen],
  );
  useEffect(() => {
    const pending = pendingShowOnCanvasRef.current;
    if (!pending || !overviewFiles.some((file) => file.id === pending)) return;
    pendingShowOnCanvasRef.current = null;
    focusOverviewScreen(pending, { allowUnloaded: true });
  }, [overviewFiles, focusOverviewScreen]);
  useEffect(() => {
    if (!responsiveInteractActive) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      handleExitResponsiveInteract();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [responsiveInteractActive, handleExitResponsiveInteract]);
  useEffect(() => {
    if (!responsiveInteractActive) return;
    const container = canvasContainerRef.current;
    if (!container) return;
    const editorRoot = container.closest("[data-design-editor]") ?? document;
    const measureAvailableSize = () => {
      const { inset, width, height } = measureInteractLayout(
        editorRoot,
        container,
      );
      setInteractBottomInset(inset);
      setInteractAvailableSize((current) =>
        current?.width === width && current.height === height
          ? current
          : { width, height },
      );
    };
    measureAvailableSize();
    window.addEventListener("resize", measureAvailableSize);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measureAvailableSize);
    observer?.observe(container);
    let observedDock = findInteractDock(findInteractToolbar(editorRoot));
    if (observedDock) observer?.observe(observedDock);
    const mutationObserver =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver((records) => {
            if (!mutationsTouchInteractToolbar(records)) return;
            const nextDock = findInteractDock(findInteractToolbar(editorRoot));
            if (nextDock !== observedDock) {
              if (observedDock) observer?.unobserve(observedDock);
              if (nextDock) observer?.observe(nextDock);
              observedDock = nextDock;
            }
            measureAvailableSize();
          });
    mutationObserver?.observe(
      editorRoot instanceof Element ? editorRoot : document.body,
      { childList: true, subtree: true },
    );
    return () => {
      mutationObserver?.disconnect();
      observer?.disconnect();
      window.removeEventListener("resize", measureAvailableSize);
    };
  }, [responsiveInteractActive]);

  const handleViewModeToggle = useCallback(() => {
    if (viewModeRef.current === "overview") {
      const screenId = overviewSelectedScreenIds[0] ?? activeFileId;
      if (screenId) focusOverviewScreen(screenId);
      return;
    }
    enterOverviewFromZoom();
  }, [
    activeFileId,
    enterOverviewFromZoom,
    focusOverviewScreen,
    overviewSelectedScreenIds,
  ]);

  const handleSidebarScreenSelect = useCallback(
    (screenId: string, options?: { fromPrototypeNavigation?: boolean }) =>
      focusOverviewScreen(screenId, options),
    [focusOverviewScreen],
  );

  const handleReviewNodeRewrite = useCallback(
    (proposal: NodeRewriteProposal) => {
      explicitOverviewScreenSelectionRef.current = [proposal.fileId];
      pendingOverviewScreenSelectionRef.current = null;
      pendingOverviewLayerSelectionRef.current = null;
      clearPendingOverviewLayerSelectionTimer();
      setCreatedOverviewLayerSelection(null);
      viewModeRef.current = "overview";
      setViewMode("overview");
      setActiveFileId(proposal.fileId);
      setOverviewSelectedScreenIds([proposal.fileId]);
      setSelectedLayerIdsState([proposal.fileId]);
      setSelectedElement(null);
      setHoveredElement(null);
      setActiveTool("move");
      setMode("edit");
      setPinMode(false);
      if (activeBreakpointWidthStateRef.current !== undefined) {
        handleBreakpointBarSelect(undefined);
      }
      const reviewFrame = getAllScreenFrameEntries({
        overviewScreens,
        canvasFrameGeometryById: exportCanvasFrameGeometryById,
        boardContentBounds,
        boardFileId,
      }).find((frame) => frame.id === proposal.fileId);
      const reviewBounds = reviewFrame
        ? getFrameGroupBounds([reviewFrame])
        : null;
      if (reviewBounds) {
        cameraCommandNonceRef.current += 1;
        setCameraCommand({
          fitBounds: reviewBounds,
          nonce: cameraCommandNonceRef.current,
          paddingScreenPx: 96,
        });
      }
    },
    [
      clearPendingOverviewLayerSelectionTimer,
      boardContentBounds,
      boardFileId,
      exportCanvasFrameGeometryById,
      handleBreakpointBarSelect,
      overviewScreens,
    ],
  );
  const reviewPendingScreenRef = useRef<(screenId: string) => void>(() => {});
  reviewPendingScreenRef.current = (screenId: string) => {
    const proposal = pendingNodeRewriteByFile.get(screenId);
    if (proposal) handleReviewNodeRewrite(proposal);
  };
  // Every canvas Screen receives this; a new identity per source arrival re-renders all of them.
  const handleReviewPendingScreen = useCallback(
    (screenId: string) => reviewPendingScreenRef.current(screenId),
    [],
  );

  const handleExitReviewCommentMode = useCallback(() => {
    const exit = resolveCommentModeExit(
      commentReturnOptionsRef.current,
      new Set(overviewScreens.map((screen) => screen.id)),
      new Set(files.map((file) => file.id)),
    );
    if (exit.mode === "interact" && !handleModeChange("interact", exit.options))
      return;

    commentReturnOptionsRef.current = null;
    setPinMode(false);
    setOverviewCommentPinRequest(null);
    setActiveTool("move");
    if (exit.mode === "edit") setMode("edit");
  }, [files, handleModeChange, overviewScreens]);

  const handleOverviewCommentPin = useCallback(
    (canvasPoint: { x: number; y: number }) => {
      overviewCommentPinNonceRef.current += 1;
      setOverviewCommentPinRequest({
        nonce: overviewCommentPinNonceRef.current,
        canvasPoint,
      });
    },
    [],
  );

  const handlePinToolToggle = useCallback(() => {
    if (!canCommentDesign) return;
    if (pinMode) {
      handleExitReviewCommentMode();
      return;
    }
    showComments();
    if (viewMode !== "overview") {
      enterOverviewFromZoom("comment");
      return;
    }
    setActiveTool("comment");
    setMode("comment");
    setPinMode(true);
  }, [
    canCommentDesign,
    enterOverviewFromZoom,
    handleExitReviewCommentMode,
    pinMode,
    showComments,
    viewMode,
  ]);

  const handleShowKeyboardShortcutsFromMenu = useCallback(() => {
    keyboardShortcutsReturnFocusRef.current = projectMenuTriggerRef.current;
    suppressProjectMenuReturnFocusRef.current = true;
    setMinimalUi(false);
    setUiHidden(false);
    setKeyboardShortcutsOpen(true);
  }, []);

  const handleShowNudgeAmountFromMenu = useCallback(() => {
    keyboardShortcutsReturnFocusRef.current = projectMenuTriggerRef.current;
    suppressProjectMenuReturnFocusRef.current = true;
    setMinimalUi(false);
    setUiHidden(false);
    setNudgeAmountOpen(true);
  }, []);

  // Shared: the shortcuts and nudge dialogs are never open together.
  const restoreDialogReturnFocus = useCallback(() => {
    const returnFocusTarget = keyboardShortcutsReturnFocusRef.current;
    keyboardShortcutsReturnFocusRef.current = null;
    window.requestAnimationFrame(() => {
      if (returnFocusTarget?.isConnected) {
        returnFocusTarget.focus({ preventScroll: true });
      }
    });
  }, []);

  const handleCloseNudgeAmount = useCallback(() => {
    setNudgeAmountOpen(false);
    restoreDialogReturnFocus();
  }, [restoreDialogReturnFocus]);

  const handleCloseKeyboardShortcuts = useCallback(() => {
    setKeyboardShortcutsOpen(false);
    restoreDialogReturnFocus();
  }, [restoreDialogReturnFocus]);

  const handleToggleKeyboardShortcuts = useCallback(() => {
    if (keyboardShortcutsOpen) {
      handleCloseKeyboardShortcuts();
      return;
    }
    if (nudgeAmountOpen) return;
    const activeElement = document.activeElement;
    keyboardShortcutsReturnFocusRef.current =
      activeElement instanceof HTMLElement ? activeElement : null;
    setMinimalUi(false);
    setUiHidden(false);
    setKeyboardShortcutsOpen(true);
  }, [handleCloseKeyboardShortcuts, keyboardShortcutsOpen, nudgeAmountOpen]);

  useEffect(() => {
    if (embedded) return;
    const handleHelpHotkey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (!isShowKeyboardShortcutsHotkey(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      handleToggleKeyboardShortcuts();
    };
    window.addEventListener("keydown", handleHelpHotkey, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleHelpHotkey, {
        capture: true,
      });
  }, [embedded, handleToggleKeyboardShortcuts]);

  const handleEscapeHotkey = useCallback(() => {
    applySelectionChange(() =>
      runEscapeHotkey({
        activeBreakpointWidthStateRef,
        activeTool,
        cancelActiveEditorDrag,
        clearPendingOverviewLayerSelection: () => {
          pendingOverviewLayerSelectionRef.current = null;
          clearPendingOverviewLayerSelectionTimer();
          setCreatedOverviewLayerSelection(null);
        },
        enterOverviewFromZoom,
        handleBreakpointBarSelect,
        handleCloseKeyboardShortcuts,
        keyboardShortcutsOpen,
        mode,
        pinMode,
        selectedElement,
        selectedLayerIds: selectedLayerIdsState,
        setActiveTool,
        setCreatedOverviewLayerSelection,
        setHoveredElement,
        setMode,
        setOverviewClearSelectionRequest,
        setOverviewSelectedScreenIds,
        setPinMode,
        setSelectedElement,
        setSelectedLayerIdsState,
        viewMode,
      }),
    );
  }, [
    activeTool,
    cancelActiveEditorDrag,
    clearPendingOverviewLayerSelectionTimer,
    enterOverviewFromZoom,
    handleBreakpointBarSelect,
    keyboardShortcutsOpen,
    handleCloseKeyboardShortcuts,
    mode,
    pinMode,
    applySelectionChange,
    selectedElement,
    selectedLayerIdsState,
    setCreatedOverviewLayerSelection,
    viewMode,
    pendingOverviewLayerSelectionRef,
  ]);

  const SINGLE_MODE_TEXT_TAGS = useMemo(
    () =>
      new Set([
        "a",
        "button",
        "em",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "label",
        "li",
        "p",
        "span",
        "strong",
      ]),
    [],
  );
  const selectCodeLayerNodesForHotkey = useCallback(
    (
      fileId: string,
      nodes: CodeLayerNode[],
      expandedIds: readonly string[] = [],
    ): boolean => {
      if (nodes.length === 0) return false;
      explicitOverviewScreenSelectionRef.current = [];
      setActiveFileId(fileId);
      setOverviewSelectedScreenIds([]);
      setSelectedLayerIdsState(nodes.map((node) => node.id));
      setSelectedElement(
        elementInfoFromCodeLayerNode(nodes[nodes.length - 1]!),
      );
      setExpandedLayerIds((current) => {
        const next = new Set(current);
        next.add(fileId);
        expandedIds.forEach((expandedId) => next.add(expandedId));
        return next.size === current.length ? current : Array.from(next);
      });
      return true;
    },
    [],
  );
  const enterVectorEditForSelection = useCallback(
    (owner: { fileId: string; node: CodeLayerNode }): boolean => {
      const penNodesAttr = owner.node.dataAttributes["data-an-pen-nodes"];
      const primitive = owner.node.dataAttributes["data-an-primitive"];
      const isEditablePrimitive = ["ellipse", "rect", "rectangle"].includes(
        primitive ?? "",
      );
      if (!penNodesAttr && !isEditablePrimitive) return false;
      const originCanvas = getScreenFrameOriginCanvas({
        screenId: owner.fileId,
        overviewScreens,
        canvasFrameGeometryById,
        boardFileId,
      });
      const nodeId =
        owner.node.dataAttributes["data-agent-native-node-id"] ?? owner.node.id;
      if (!originCanvas) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.vectorEditUnsupported"),
        });
        return true;
      }
      const iframe = getOverviewFrameIframe(owner.fileId);
      const safeNodeId = nodeId.replace(/["\\]/g, "\\$&");
      const element = iframe?.contentDocument?.querySelector<Element>(
        `[data-agent-native-node-id="${safeNodeId}"]`,
      );
      if (!iframe || !element) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.vectorEditUnsupported"),
        });
        return true;
      }

      if (penNodesAttr) {
        const path = parsePenNodes(penNodesAttr);
        const elementTag = element.tagName.toLowerCase();
        const svg =
          elementTag === "svg"
            ? (element as SVGSVGElement)
            : elementTag === "path"
              ? (element as SVGPathElement).ownerSVGElement
              : null;
        const isPastedChildPath =
          elementTag === "path" &&
          svg?.getAttribute("data-an-primitive") === "pasted-svg";
        const renderOffset =
          owner.fileId === boardFileId
            ? boardRenderOffset(element)
            : { x: 0, y: 0 };
        const editable =
          path &&
          svg &&
          (elementTag === "svg" ||
            (isPastedChildPath && penPathScreenContentOffset(svg)))
            ? penPathForVectorEdit(svg, path, renderOffset)
            : null;
        if (!editable) {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.vectorEditUnsupported"),
          });
          return true;
        }
        if (
          !setVectorEditingState({
            screenId: owner.fileId,
            nodeId,
            layerId: owner.node.id,
            path: editable.path,
            selectedAnchorIndex: null,
            sourceOffset: editable.sourceOffset,
            sourceMapping: editable.sourceMapping,
            primitiveSource: null,
          })
        ) {
          return false;
        }
        return true;
      }

      if (element.tagName.toLowerCase() === "svg") {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.vectorEditUnsupported"),
        });
        return true;
      }
      const source = primitiveVectorEditSource(element as HTMLElement);
      if (!source) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.vectorEditUnsupported"),
        });
        return true;
      }
      if (
        !setVectorEditingState({
          screenId: owner.fileId,
          nodeId,
          layerId: owner.node.id,
          path: source.path,
          selectedAnchorIndex: null,
          sourceOffset: { x: 0, y: 0 },
          sourceMapping: null,
          primitiveSource: { geometry: source.geometry, fill: source.fill },
        })
      ) {
        return false;
      }
      return true;
    },
    [
      boardFileId,
      canvasFrameGeometryById,
      getOverviewFrameIframe,
      overviewScreens,
      setVectorEditingState,
      t,
    ],
  );
  const handleEnterHotkey = useCallback(() => {
    if (!activeFile) return;
    return runEnterHotkey({
      SINGLE_MODE_TEXT_TAGS,
      activeFile,
      activeFileId,
      boardFileId,
      codeLayerOwnerByNodeIdRef,
      enterVectorEditForSelection,
      getProjectionContentForScreen,
      overviewSelectedScreenIds,
      selectedElement,
      selectCodeLayerNodesForHotkey,
      selectedLayerIdsState,
      setActiveFileId,
      setSelectedLayerIdsState,
      viewMode,
    });
  }, [
    SINGLE_MODE_TEXT_TAGS,
    activeFile?.id,
    activeFileId,
    boardFileId,
    enterVectorEditForSelection,
    getProjectionContentForScreen,
    overviewSelectedScreenIds,
    selectedElement,
    selectCodeLayerNodesForHotkey,
    selectedLayerIdsState,
    viewMode,
  ]);

  useEffect(() => {
    const getPreviewIframe = () =>
      document.querySelector(
        // i18n-ignore: DOM selector helper.
        "iframe[data-design-preview-iframe]",
      ) as HTMLIFrameElement | null;

    const updateIframePointerEvents = () => {
      const iframe = getPreviewIframe();
      if (!iframe) return;
      iframe.style.pointerEvents = hasOpenOverlay() ? "none" : "";
    };

    const observer = new MutationObserver(updateIframePointerEvents);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: OVERLAY_STATE_ATTRIBUTES,
    });

    return () => {
      observer.disconnect();
      const iframe = getPreviewIframe();
      if (iframe) iframe.style.pointerEvents = "";
    };
  }, []);

  const handleCycleSibling = useCallback(
    (backwards: boolean, target: EventTarget | null) => {
      const selectedId =
        selectedLayerIdsState[selectedLayerIdsState.length - 1];
      if (!selectedId) return false;
      const focusedRow =
        target instanceof HTMLElement
          ? target.closest<HTMLButtonElement>("[data-layer-row-button]")
          : null;
      if (focusedRow && focusedRow.dataset.layerNodeId !== selectedId) {
        return false;
      }
      const owner = codeLayerOwnerByNodeIdRef.current.get(selectedId);
      if (!owner) return false;
      const siblingOrder = findCodeLayerSiblingOrder(owner.tree, selectedId);
      if (!siblingOrder) return false;
      const { index, siblingIds } = siblingOrder;
      const direction = backwards ? -1 : 1;
      const layersPanel = focusedRow ? layersPanelRef.current : null;
      for (let offset = 1; offset < siblingIds.length; offset += 1) {
        const nextIndex = index + direction * offset;
        if (focusedRow && (nextIndex < 0 || nextIndex >= siblingIds.length)) {
          return false;
        }
        const nextId =
          siblingIds[(nextIndex + siblingIds.length) % siblingIds.length];
        if (!nextId) continue;
        if (focusedRow && !layersPanel?.canFocusRow(nextId)) continue;
        const nextOwner = codeLayerOwnerByNodeIdRef.current.get(nextId);
        if (!nextOwner || nextOwner.fileId !== owner.fileId) continue;
        const selected = selectCodeLayerNodesForHotkey(
          nextOwner.fileId,
          [nextOwner.node],
          collectCodeLayerAncestors(nextOwner.tree, nextId),
        );
        if (selected) layersPanel?.focusRow(nextId);
        return selected;
      }
      return false;
    },
    [layersPanelRef, selectCodeLayerNodesForHotkey, selectedLayerIdsState],
  );

  const handleSelectParentLayer = useCallback(() => {
    const selectedId = selectedLayerIdsState[selectedLayerIdsState.length - 1];
    if (!selectedId) return;
    const owner = codeLayerOwnerByNodeIdRef.current.get(selectedId);
    if (!owner?.node.parentId) return;
    const parentOwner = codeLayerOwnerByNodeIdRef.current.get(
      owner.node.parentId,
    );
    if (!parentOwner || parentOwner.fileId !== owner.fileId) return;
    if (!hasSelectableCodeLayerParent({ parentNode: parentOwner.node })) {
      return;
    }
    selectCodeLayerNodesForHotkey(
      parentOwner.fileId,
      [parentOwner.node],
      collectCodeLayerAncestors(parentOwner.tree, parentOwner.node.id),
    );
  }, [selectCodeLayerNodesForHotkey, selectedLayerIdsState]);
  const clearEditsMutation = useActionMutation("clear-edits");
  const handleClearPendingVisualEdits = useCallback(async () => {
    const pending = visualEditPendingQuery.data;
    if (!id) return;
    const revision = pending?.revision;
    const publisherId = pending?.publisherId;
    const clearableHandoff =
      pending !== undefined &&
      pending.status !== "empty" &&
      revision !== null &&
      publisherId !== null &&
      pending.canClear;
    const hasLocalEdits =
      pendingVisualStyleEdits.length > 0 ||
      pendingLiveNonStyleEdits.length > 0 ||
      pendingTweakChanges.length > 0;
    const hasPendingHandoff =
      pending !== undefined &&
      (pending.status !== "empty" || pending.pendingEditCount > 0);
    if (!hasLocalEdits && !clearableHandoff) return;

    try {
      const outcome = await runFencedVisualEditClear({
        queueRef: pendingVisualEditPublicationQueueRef,
        clearFenceRef: pendingVisualEditClearFenceRef,
        clear: async (priorPublications) => {
          let settledTweakSelectionsRevision: number | null = null;
          if (!hasPendingHandoff || clearableHandoff) {
            settledTweakSelectionsRevision = await settlePendingTweakSaves();
          }
          const expectedTweakSelectionsRevision =
            settledTweakSelectionsRevision ??
            pending?.tweakSelectionsRevision ??
            persistedTweakSelectionsRevision;
          if (expectedTweakSelectionsRevision === null) {
            throw new Error("The saved tweak revision is unavailable.");
          }
          await priorPublications;
          const pendingResult = await visualEditPendingQuery.refetch({
            throwOnError: true,
          });
          const currentPending = pendingResult.data;
          if (!currentPending) {
            throw new Error("The current pending edit state is unavailable.");
          }
          const currentRevision = currentPending.revision;
          const currentPublisherId = currentPending.publisherId;
          const currentClearableHandoff =
            currentPending.status !== "empty" &&
            currentRevision !== null &&
            currentPublisherId !== null &&
            currentPending.canClear;
          const result = await clearEditsMutation.mutateAsync({
            designId: id,
            expectedTweakSelectionsRevision,
            ...(currentClearableHandoff
              ? { revision: currentRevision, publisherId: currentPublisherId }
              : {}),
          });
          if (!clearEditsDiscardedLocalEdits(result)) {
            return { result, currentPending };
          }
          // Edits made while the clear ran are discarded too; reverting only
          // the click-time snapshot would leave them painted but untracked.
          requestPendingVisualStyleRevert(pendingVisualStyleEditsRef.current);
          requestPendingLiveNonStyleRevert(pendingLiveNonStyleEditsRef.current);
          discardPendingLiveEditCollections({
            stylesRef: pendingVisualStyleEditsRef,
            liveRef: pendingLiveNonStyleEditsRef,
            clearState: clearPendingLiveEditState,
          });
          if (result.resetTweakSelections) {
            resetTweakSelectionsToSourceBaseline();
          }
          return { result, currentPending };
        },
        discardedEdits: ({ result }) => clearEditsDiscardedLocalEdits(result),
      });
      if (outcome.status === "busy") return;
      const { result, currentPending } = outcome.value;
      if (!clearEditsDiscardedLocalEdits(result)) {
        throw new Error(
          "The pending edits changed before they could be cleared.",
        );
      }
      if (
        result.handoffCleared ||
        result.revision === null ||
        (currentPending.status === "empty" &&
          currentPending.pendingEditCount === 0)
      ) {
        clearCodingHandoffError();
        toast.close("design-visual-edit-pending-publication");
      }
      window.setTimeout(() => handleModeChange("edit"), 50);
      if (
        result.handoffPending ||
        (!result.resetTweakSelections && pendingTweakChanges.length > 0)
      ) {
        toast.add({
          color: "warning",
          title: t(
            "designEditor.pendingVisualStyles.localPreviewsClearedToast",
          ),
        });
      } else {
        toast.add({
          type: "success",
          title: t("designEditor.pendingVisualStyles.clearedToast"),
        });
      }
    } catch {
      toast.add({
        type: "error",
        title: t("designEditor.pendingVisualStyles.clearFailedToast"),
      });
    }
  }, [
    clearEditsMutation,
    clearCodingHandoffError,
    clearPendingLiveEditState,
    handleModeChange,
    id,
    pendingVisualEditPublicationQueueRef,
    pendingVisualEditClearFenceRef,
    pendingLiveNonStyleEdits,
    pendingLiveNonStyleEditsRef,
    pendingTweakChanges.length,
    persistedTweakSelectionsRevision,
    pendingVisualStyleEdits,
    pendingVisualStyleEditsRef,
    requestPendingLiveNonStyleRevert,
    requestPendingVisualStyleRevert,
    resetTweakSelectionsToSourceBaseline,
    settlePendingTweakSaves,
    t,
    visualEditPendingQuery.data,
  ]);
  const handleOverviewEditBreakpoint = useCallback(
    (screenId: string, _widthPx: number) => {
      handleOverviewFrameAction(screenId);
    },
    [handleOverviewFrameAction],
  );

  return {
    interactPreviewSize,
    interactBottomInset,
    interactZoom,
    keyboardShortcutsOpen,
    nudgeAmountOpen,
    projectMenuTriggerRef,
    suppressProjectMenuReturnFocusRef,
    overviewCommentPinRequest,
    handleUndo,
    handleRedo,
    trackUndoableEdit,
    responsiveInteractActive,
    interactLocationEnabled,
    interactRoutePathFor,
    openAppFrameInInteract,
    refreshAppFrame,
    pendingRefreshFrameId,
    clearPendingRefreshFrame,
    copyLiveFrame,
    editLiveFrame,
    liveBuilding: designBuild.running,
    appFrameRefresh,
    appFrameLabels,
    capturedFrames,
    // The live-frame lock is a studio behavior; other fusion designs keep drill-in.
    appScreenId: interactLocationEnabled ? appScreenId : null,
    suppressOverviewPopForExplicitZoomRef,
    handleModeChange,
    handleOverviewFrameAction,
    showScreenOnCanvas,
    handleViewModeToggle,
    handleSidebarScreenSelect,
    handleReviewNodeRewrite,
    handleReviewPendingScreen,
    handleExitReviewCommentMode,
    handleOverviewCommentPin,
    handlePinToolToggle,
    handleShowKeyboardShortcutsFromMenu,
    handleShowNudgeAmountFromMenu,
    handleCloseNudgeAmount,
    handleCloseKeyboardShortcuts,
    handleToggleKeyboardShortcuts,
    handleEscapeHotkey,
    handleEnterHotkey,
    handleCycleSibling,
    handleSelectParentLayer,
    handleClearPendingVisualEdits,
    handleOverviewEditBreakpoint,
    ...interactControls,
  };
}

export type EditorModes = ReturnType<typeof useEditorModes>;
