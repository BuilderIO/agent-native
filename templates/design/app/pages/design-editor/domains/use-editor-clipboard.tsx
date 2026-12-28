import { callAction } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  getElementWorldBoundsForZoomFit,
  getFrameGroupBounds,
  type FrameBounds,
  type FrameEntry,
} from "@shared/canvas-math";
import {
  buildCodeLayerProjection,
  type CodeLayerNode,
} from "@shared/code-layer";
import {
  resolveSourceEquivalentSelector,
  SOURCE_EQUIVALENT_SELECTOR_PREFIX,
} from "@shared/source-equivalent-selector";
import { useState, useEffect, useCallback, useRef } from "react";

import { type CanvasContextMenuPoint } from "@/components/design/CanvasContextMenu";
import type {
  IframeFigmaClipboardPastePayload,
  IframeImagePastePayload,
} from "@/components/design/design-canvas/iframe-events";
import { DESIGN_FILE_STORAGE_REQUIRED_EVENT } from "@/components/design/editor/DesignBottomToolbar";
import { FigmaPasteImagesNotice } from "@/components/design/FigmaPasteImagesNotice";
import {
  findCanvasIframeForScreen,
  readCanvasPreviewMeasurementContext,
} from "@/components/design/multi-screen/iframe-targeting";
import { getCurrentBoardSelectionWorldBounds } from "@/components/design/multi-screen/overview-layout";
import { readPortableStyleSnapshot } from "@/components/design/multi-screen/read-portable-style-snapshot";
import type {
  MultiScreenCanvasProps,
  Point,
  VisibleCanvasRect,
} from "@/components/design/multi-screen/types";
import type {
  ElementInfo,
  PortableStyleSnapshot,
} from "@/components/design/types";
import {
  type DesignClipboardRefreshStatus,
  getDesignClipboardLayerEntries,
  readDesignClipboardPayloadFromSystem,
  readSystemClipboard,
} from "@/lib/design-clipboard";
import type { DesignClipboardManagedStyleSnapshot } from "@/lib/design-clipboard-managed-styles";
import {
  type DesignClipboardPayload,
  type DesignClipboardScreenEntry,
  isAttemptedFigmaPaste,
} from "@/lib/design-import";
import { uploadDesignVideoFile } from "@/lib/design-media-upload";
import {
  findDesignToolPasteHtml,
  type DesignToolPaste,
} from "@/lib/design-tool-paste";
import {
  dismissFigmaPasteImageNotice,
  figmaPasteImageNoticeDismissed,
} from "@/lib/figma-paste-image-notice";
import { isSvgFile } from "@/lib/svg-paste";

import { measurePreparedCloneVisualOffset } from "../clone-and-pen-edit";
import {
  bridgeSourceIdForCodeLayerNode,
  elementInfoFromCodeLayerNode,
} from "../code-layer-state";
import type { CanvasLayerClipboardEntry } from "../command-types";
import { runCopySelection } from "../commands/copy-selection";
import { runCutSelection } from "../commands/cut-selection";
import { runDeleteSelection } from "../commands/delete-selection";
import { runDuplicateSelection } from "../commands/duplicate-selection";
import {
  adoptDesignClipboardPayloadIntoRefs,
  runCanvasClipboardRelayPaste,
  runDesignToolPaste,
  runEditorPaste,
} from "../commands/editor-paste";
import { runGetSelectedLayerSnapshots } from "../commands/get-selected-layer-snapshots";
import { runGroupSelection } from "../commands/group-selection";
import { runImportDesignToolPasteIntoDesign } from "../commands/import-design-tool-paste-into-design";
import {
  runInsertFigmaPasteLayers,
  type FigmaPasteLayerInsert,
} from "../commands/insert-figma-paste-layers";
import { runPasteCopiedScreens } from "../commands/paste-copied-screens";
import { runPasteOverSelection } from "../commands/paste-over-selection";
import {
  runPasteSelection,
  type PasteSelectionArgs,
  type PastedClipboardLayerSource,
} from "../commands/paste-selection";
import { runPastedSvgLayer } from "../commands/paste-svg-layer";
import { runPasteToReplace } from "../commands/paste-to-replace";
import {
  clientToOverviewCanvasPoint,
  runPastedImageFiles,
  type PastedImageFilesClientAnchor,
  type PastedImageFilesTarget,
} from "../commands/pasted-image-files";
import { parsePastedSvg } from "../commands/pasted-svg";
import { runReportSkippedImagePaste } from "../commands/report-skipped-image-paste";
import { runSendRuntimeLayerSemanticHandoff } from "../commands/send-runtime-layer-semantic-handoff";
import {
  runContextMenuPaste,
  runSystemPasteToReplace,
} from "../commands/system-clipboard-paste";
import { runUngroupSelection } from "../commands/ungroup-selection";
import { withMeasuredGeometry } from "../editor-helpers";
import { isStandaloneHttpUrl } from "../editor-state";
import { resolveFigmaPasteScene } from "../figma-paste-scene";
import {
  autoHeightScreenIds,
  getAllScreenFrameEntries,
  pinnedHeightScreenIds,
  withMeasuredFrameHeights,
  getBoardSelectionFitBounds,
} from "../overview-camera";
import { resolvePastePlacementForSelection } from "../paste-placement";
import { positionCoordinateRenderOffsetForWindow } from "../position-coordinate-context";
import {
  cancelPendingPastedMediaAbsentFromContent as cancelPendingPastedMediaAbsentFromContentInMap,
  type PendingPastedMediaByScreen,
} from "./pending-pasted-media";
import type { EditorActiveScreenAndGeometry } from "./use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "./use-editor-canvas-and-screens";
import type { EditorContentAndComponents } from "./use-editor-content-and-components";
import type { EditorCore } from "./use-editor-core";
import type { EditorFilesAndSaving } from "./use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";
import type { EditorLiveEditsAndPresence } from "./use-editor-live-edits-and-presence";
import type { EditorScreenChangeHandlers } from "./use-editor-screen-change-handlers";
import type { EditorSelectionAndStyles } from "./use-editor-selection-and-styles";
import type { EditorToolsAndVectors } from "./use-editor-tools-and-vectors";
import { useRunWhenReady } from "./use-run-when-ready";

export function useEditorClipboard({
  editorCore,
  editorHistory,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  editorActiveScreenAndGeometry,
  editorCanvasAndScreens,
  editorLiveEditsAndPresence,
  editorContentAndComponents,
  editorToolsAndVectors,
  editorSelectionAndStyles,
  editorScreenChangeHandlers,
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
  editorSelectionAndStyles: EditorSelectionAndStyles;
  editorScreenChangeHandlers: EditorScreenChangeHandlers;
}) {
  const {
    t,
    fileUploadStatus,
    id,
    queryClient,
    hostOwnsChrome,
    setMode,
    setActiveTool,
    measuredScreenHeightByIdRef,
    setViewMode,
    viewModeRef,
    selectedElement,
    setSelectedElement,
    setRuntimeStructureInsertRequest,
    setActiveFileId,
    activeFileIdRef,
  } = editorCore;
  const {
    setActiveLeftPanel,
    selectedLayerIdsState,
    setSelectedLayerIdsState,
    renderedElementInfoByLayerKeyRef,
    codeLayerOwnerByNodeIdRef,
    overviewSelectedScreenIds,
    setOverviewSelectedScreenIds,
    setCreatedOverviewLayerSelection,
    pendingOverviewScreenSelectionRef,
    pendingOverviewLayerSelectionRef,
    clearPendingOverviewLayerSelectionTimer,
    latestClipboardMutationContentRef,
    clipboardPasteUndoStackRef,
    clipboardPasteRedoStackRef,
    selectedLayerIdsStateRef,
    overviewSelectedScreenIdsRef,
    explicitOverviewScreenSelectionRef,
    activeBreakpointWidthState,
    activeBreakpointWidthStateRef,
    undoManagerRef,
    contentUndoStackRef,
    localContentUndoStackRef,
    recordContentHistoryEntry,
    historyOrderRef,
    clearRedoStacks,
    captureCurrentSelection,
    syncUndoRedoState,
    recordFileCreationHistoryEntry,
  } = editorHistory;
  const {
    canEditDesign,
    pendingLocalFileContentsRef,
    createFileMutation,
    publishAuthoritativeClipboardMutation,
    leaseSources,
  } = editorGenerationAndAccess;
  const {
    navigate,
    files,
    codeLayerSourceForScreen,
    liveScreenSnapshotsById,
    runtimeLayerSnapshotsById,
    designSourceType,
    canvasFrameGeometryById,
    boardFileId,
    overviewScreens,
    updateLiveScreenSnapshotContent,
    designDataJsonRef,
  } = editorFilesAndSaving;
  const {
    setCameraCommand,
    cameraCommandNonceRef,
    exportCanvasFrameGeometryById,
    queueFrameGeometrySave,
    activeFile,
    setZoom,
    activeCanvasSourceType,
  } = editorActiveScreenAndGeometry;
  const {
    localhostConnectionRootPathByIdRef,
    boardContentBounds,
    handleDuplicateScreen,
    getScreenContent,
  } = editorCanvasAndScreens;
  const {
    zoom,
    canvasContainerRef,
    selectedElementLayerId,
    selectedCanvasSelector,
    canEditLiveScreen,
    replacePreviewContent,
    syncLiveScreenSnapshotPreview,
    deleteRuntimeElement,
  } = editorLiveEditsAndPresence;
  const {
    contentHistorySelectionAfterRef,
    applyLocalContentUpdate,
    applyFileContentUpdate,
  } = editorContentAndComponents;
  const { effectiveCodeLayerStateRef } = editorSelectionAndStyles;
  const applyFileContentUpdateRef = useRef(applyFileContentUpdate);
  applyFileContentUpdateRef.current = applyFileContentUpdate;
  const pendingPastedMediaRef = useRef<PendingPastedMediaByScreen>(new Map());
  const registerPendingPastedMedia = useCallback(
    (screenId: string, nodeId: string) => {
      let pending = pendingPastedMediaRef.current.get(screenId);
      if (!pending) {
        pending = new Map();
        pendingPastedMediaRef.current.set(screenId, pending);
      }
      pending.set(nodeId, false);
    },
    [],
  );
  const isPendingPastedMediaCancelled = useCallback(
    (screenId: string, nodeId: string) =>
      pendingPastedMediaRef.current.get(screenId)?.get(nodeId) === true,
    [],
  );
  const clearPendingPastedMedia = useCallback(
    (screenId: string, nodeId: string) => {
      const pending = pendingPastedMediaRef.current.get(screenId);
      pending?.delete(nodeId);
      if (pending?.size === 0) pendingPastedMediaRef.current.delete(screenId);
    },
    [],
  );
  const cancelPendingPastedMedia = useCallback(
    (screenId: string, nodeId: string) => {
      const pending = pendingPastedMediaRef.current.get(screenId);
      if (pending?.has(nodeId)) pending.set(nodeId, true);
    },
    [],
  );
  const cancelPendingPastedMediaForHistoryReplay = useCallback(
    (screenId: string, _previousContent: string, replayedContent: string) => {
      cancelPendingPastedMediaAbsentFromContentInMap(
        pendingPastedMediaRef.current,
        screenId,
        replayedContent,
      );
    },
    [],
  );
  const { runtimeStructureInsertRevisionRef, selectionRevisionRef } =
    editorToolsAndVectors;
  const {
    selectedLayerTargetsRef,
    lastDuplicateTransformRef,
    canEditActiveVisualScreen,
    applyLinkedComponentEdit,
    getFreshActiveContent,
  } = editorSelectionAndStyles;
  const { recordPendingLiveStructureEdit } = editorScreenChangeHandlers;

  const getRenderedElementInfoForSelector = useCallback(
    (selector: string): ElementInfo | null | undefined => {
      if (!activeFile) return undefined;
      const content = getFreshActiveContent();
      if (isStandaloneHttpUrl(activeFile.content ?? content)) return undefined;
      const projection = buildCodeLayerProjection(content, {
        source: { kind: "design-file", fileId: activeFile.id },
      });
      const node = projection.nodes.find((candidate) =>
        candidate.selectors.includes(selector),
      );
      if (!node) return null;
      const frame = findCanvasIframeForScreen(
        canvasContainerRef.current,
        activeFile.id,
        boardFileId,
        viewModeRef.current === "overview"
          ? activeBreakpointWidthStateRef.current
          : undefined,
      );
      if (!frame) return null;
      const measured = withMeasuredGeometry(
        elementInfoFromCodeLayerNode(node),
        activeFile.id,
        { measureAbsoluteSiblingVisualOrigin: true, previewIframe: frame },
      );
      return measured.absoluteSiblingVisualOrigin ? measured : null;
    },
    [
      activeFile,
      activeBreakpointWidthStateRef,
      boardFileId,
      canvasContainerRef,
      getFreshActiveContent,
      viewModeRef,
    ],
  );
  const getPreparedCloneVisualOffset = useCallback(
    (
      selector: string,
      layerHtml: string,
      styleSnapshot?: PortableStyleSnapshot,
      managedStyleSnapshot?: DesignClipboardManagedStyleSnapshot,
      sourceFileId?: string,
      placement: "before" | "after" | "inside" = "before",
      targetFileId: string | undefined = activeFile?.id,
    ):
      | { x: number; y: number; styleSnapshot?: PortableStyleSnapshot }
      | null
      | undefined => {
      if (!targetFileId || typeof document === "undefined") return undefined;
      const breakpointWidth =
        viewModeRef.current === "overview"
          ? activeBreakpointWidthStateRef.current
          : undefined;
      const frame = findCanvasIframeForScreen(
        canvasContainerRef.current,
        targetFileId,
        boardFileId,
        breakpointWidth,
      );
      const expectedBreakpointPreview =
        breakpointWidth !== undefined && targetFileId !== boardFileId;
      try {
        const preview = readCanvasPreviewMeasurementContext(
          frame,
          expectedBreakpointPreview,
        );
        if (!preview) return preview;
        const { view, doc } = preview;
        const target = selector.startsWith(SOURCE_EQUIVALENT_SELECTOR_PREFIX)
          ? resolveSourceEquivalentSelector(doc, selector)
          : doc.querySelector(selector);
        const renderOffset = positionCoordinateRenderOffsetForWindow(view);
        if (!target || !renderOffset) return null;
        return measurePreparedCloneVisualOffset(target, layerHtml, {
          styleSnapshot,
          managedStyleSnapshot,
          placement,
          preserveSourceAuthoredRootStyles:
            sourceFileId !== undefined && sourceFileId === targetFileId,
          view,
          renderOffset,
        });
      } catch {
        // coercion-ok: inaccessible preview geometry makes paste fail visibly.
        return null;
      }
    },
    [
      activeFile?.id,
      activeBreakpointWidthStateRef,
      boardFileId,
      canvasContainerRef,
      viewModeRef,
    ],
  );

  const getPreparedPasteVisualOffset = useCallback<
    NonNullable<PasteSelectionArgs["getPreparedPasteVisualOffset"]>
  >(
    ({
      targetFileId,
      targetSelector,
      placement,
      layerHtml,
      styleSnapshot,
      managedStyleSnapshot,
    }) =>
      getPreparedCloneVisualOffset(
        targetSelector ?? "body",
        layerHtml,
        styleSnapshot,
        managedStyleSnapshot,
        undefined,
        placement,
        targetFileId,
      ),
    [getPreparedCloneVisualOffset],
  );

  const canUploadDesignMedia =
    fileUploadStatus.isSuccess && fileUploadStatus.data.configured === true;
  const requestFileStorageSetup = useCallback(() => {
    window.dispatchEvent(new Event(DESIGN_FILE_STORAGE_REQUIRED_EVENT));
  }, []);
  const boardSelectionWorldBoundsRef = useRef<{
    screenId: string;
    selector: string;
    memberSelectors?: readonly string[];
    memberSourceIds?: readonly string[];
    worldBounds: FrameBounds;
  } | null>(null);
  const [hasCanvasClipboard, setHasCanvasClipboard] = useState(false);
  const menuClipboardFilesRef = useRef<File[]>([]);
  const copiedLayerEntriesRef = useRef<CanvasLayerClipboardEntry[]>([]);
  const copiedLayerHtmlRef = useRef<string | null>(null);
  const copiedScreenEntriesRef = useRef<DesignClipboardPayload["screens"]>([]);
  const lastWrittenClipboardMarkerRef = useRef<string | null>(null);
  const lastWrittenClipboardPlainTextRef = useRef<string | null>(null);
  const pasteCascadeRef = useRef(0);
  const pastedClipboardLayerSourcesRef = useRef(
    new Map<string, PastedClipboardLayerSource>(),
  );
  const [figmaHydrationOpen, setFigmaHydrationOpen] = useState(false);
  const [figmaHydrationFileIds, setFigmaHydrationFileIds] = useState<string[]>(
    [],
  );
  const visibleCanvasRectRef = useRef<(() => VisibleCanvasRect | null) | null>(
    null,
  );
  const getSelectedLayerSnapshots = useCallback(
    (
      selectedElementOverride?: ElementInfo | null,
      selectedElementsByLayerId?: ReadonlyMap<string, ElementInfo>,
    ) => {
      const renderedInfos = new Map(
        selectedLayerTargetsRef.current.map((target) => [
          target.layerId,
          renderedElementInfoByLayerKeyRef.current.get(
            `${target.fileId}:${target.layerId}`,
          ) ?? target.elementInfo,
        ]),
      );
      if (selectedElementLayerId && selectedElement) {
        renderedInfos.set(selectedElementLayerId, selectedElement);
      }
      return runGetSelectedLayerSnapshots({
        activeFile,
        designSourceType,
        files,
        getFreshActiveContent,
        getScreenContent,
        layerOwnerFileId: (layerId) =>
          codeLayerOwnerByNodeIdRef.current.get(layerId)?.fileId,
        liveScreenSnapshotsById,
        overviewScreens,
        runtimeLayerSnapshotsById,
        selectedElement:
          selectedElementOverride === undefined
            ? selectedElement
            : selectedElementOverride,
        selectedElementsByLayerId: selectedElementsByLayerId ?? renderedInfos,
        selectedElementLayerId,
        selectedLayerIdsState,
      });
    },
    [
      activeFile,
      designSourceType,
      files,
      getFreshActiveContent,
      getScreenContent,
      liveScreenSnapshotsById,
      overviewScreens,
      runtimeLayerSnapshotsById,
      selectedElement,
      selectedElementLayerId,
      selectedLayerIdsState,
    ],
  );

  // Cut reads this after an awaited clipboard write; the ref keeps it on the
  // latest render instead of the closure captured when cut started.
  const getSelectionContentKey = () => {
    const layerSnapshots = getSelectedLayerSnapshots();
    const screenIds =
      layerSnapshots.length === 0 && viewModeRef.current === "overview"
        ? overviewSelectedScreenIds
        : [];
    return JSON.stringify([
      layerSnapshots.map((snapshot) => [
        snapshot.rootNodeId,
        snapshot.sourceFileId,
        snapshot.html,
      ]),
      screenIds.map((screenId) => [
        screenId,
        getScreenContent(screenId),
        liveScreenSnapshotsById[screenId]?.html,
        runtimeLayerSnapshotsById[screenId]?.html,
      ]),
    ]);
  };
  const getSelectionContentKeyRef = useRef(getSelectionContentKey);
  getSelectionContentKeyRef.current = getSelectionContentKey;

  const getCanvasClipboardEntries = useCallback(() => {
    return getDesignClipboardLayerEntries({
      copiedEntries: copiedLayerEntriesRef.current,
      copiedScreens: copiedScreenEntriesRef.current,
      fallbackHtml: copiedLayerHtmlRef.current,
      sourceFileId: activeFile?.id ?? "",
    });
  }, [activeFile?.id]);

  const getCanvasScreenClipboardEntries = useCallback(() => {
    return copiedScreenEntriesRef.current ?? [];
  }, []);

  const adoptDesignClipboardPayload = useCallback(
    (
      payload: DesignClipboardPayload,
      markerText: string,
      plainText?: string,
    ) => {
      setHasCanvasClipboard(
        adoptDesignClipboardPayloadIntoRefs(
          {
            copiedLayerEntriesRef,
            copiedLayerHtmlRef,
            copiedScreenEntriesRef,
            lastWrittenClipboardMarkerRef,
            lastWrittenClipboardPlainTextRef,
            pasteCascadeRef,
          },
          payload,
          markerText,
          plainText,
        ),
      );
    },
    [],
  );

  const refreshClipboardFromSystemClipboard =
    useCallback(async (): Promise<DesignClipboardRefreshStatus> => {
      const result = await readDesignClipboardPayloadFromSystem();
      if (result.status !== "found") return result.status;
      if (result.value.markerText === lastWrittenClipboardMarkerRef.current) {
        return "unchanged";
      }
      adoptDesignClipboardPayload(
        result.value.payload,
        result.value.markerText,
        result.value.plainText,
      );
      return "adopted";
    }, [adoptDesignClipboardPayload]);

  const selectInsertedLayers = useCallback(
    (screenId: string, content: string, rootNodeIds: string[]) => {
      const projection = buildCodeLayerProjection(content, {
        source: codeLayerSourceForScreen(screenId),
      });
      const insertedNodes = rootNodeIds
        .map((rootNodeId) =>
          projection.nodes.find(
            (node) =>
              node.id === rootNodeId ||
              node.dataAttributes["data-agent-native-node-id"] === rootNodeId,
          ),
        )
        .filter((node): node is CodeLayerNode => Boolean(node));
      if (insertedNodes.length === 0) return;
      explicitOverviewScreenSelectionRef.current = [];
      const lastNode = insertedNodes[insertedNodes.length - 1];
      if (lastNode) {
        pendingOverviewScreenSelectionRef.current =
          screenId === boardFileId ? null : screenId;
        pendingOverviewLayerSelectionRef.current = lastNode.id;
        clearPendingOverviewLayerSelectionTimer();
        setCreatedOverviewLayerSelection({
          screenId,
          layerId: lastNode.id,
        });
      }
      setActiveFileId(screenId);
      setSelectedLayerIdsState(insertedNodes.map((node) => node.id));
      setSelectedElement(
        lastNode ? elementInfoFromCodeLayerNode(lastNode) : null,
      );
      setActiveTool("move");
      setMode("edit");
      if (viewModeRef.current === "overview") {
        setOverviewSelectedScreenIds(
          screenId === boardFileId ? [] : [screenId],
        );
      }
    },
    [
      boardFileId,
      clearPendingOverviewLayerSelectionTimer,
      codeLayerSourceForScreen,
    ],
  );

  const handleCopySelection = useCallback(
    async () =>
      runCopySelection({
        boardFileId,
        canvasFrameGeometryById,
        copiedLayerEntriesRef,
        copiedLayerHtmlRef,
        copiedScreenEntriesRef,
        designData: designDataJsonRef.current,
        designSourceType,
        files,
        getScreenContent,
        getSelectedLayerSnapshots,
        lastWrittenClipboardMarkerRef,
        lastWrittenClipboardPlainTextRef,
        liveScreenSnapshotsById,
        overviewScreens,
        overviewSelectedScreenIds,
        pasteCascadeRef,
        readPortableStyleSnapshot: (screenId, target) =>
          readPortableStyleSnapshot(
            screenId,
            target,
            viewModeRef.current === "overview"
              ? activeBreakpointWidthStateRef.current
              : undefined,
            boardFileId,
          ),
        runtimeLayerSnapshotsById,
        setHasCanvasClipboard,
        t,
        viewModeRef,
      }),
    [
      boardFileId,
      canvasFrameGeometryById,
      designSourceType,
      files,
      getScreenContent,
      getSelectedLayerSnapshots,
      liveScreenSnapshotsById,
      overviewSelectedScreenIds,
      overviewScreens,
      runtimeLayerSnapshotsById,
      t,
    ],
  );

  const pasteCopiedScreens = useCallback(
    (
      screens: DesignClipboardScreenEntry[],
      position?: { x: number; y: number },
    ) =>
      runPasteCopiedScreens(
        {
          canEditDesign,
          canvasFrameGeometryById,
          createFileMutation,
          designDataJsonRef,
          files,
          getVisibleCanvasRect: () => visibleCanvasRectRef.current?.() ?? null,
          id,
          overviewScreens,
          pasteCascadeRef,
          queryClient,
          queueFrameGeometrySave,
          recordFileCreationHistoryEntry,
          setActiveFileId,
          setActiveTool,
          setOverviewSelectedScreenIds,
          setSelectedElement,
          setSelectedLayerIdsState,
          setViewMode,
          t,
          viewModeRef,
        },
        screens,
        position,
      ),
    [
      canEditDesign,
      canvasFrameGeometryById,
      createFileMutation,
      files,
      id,
      overviewScreens,
      queryClient,
      queueFrameGeometrySave,
      recordFileCreationHistoryEntry,
      t,
    ],
  );

  const handlePasteSelection = useCallback(
    async (
      position?: { x: number; y: number; fileId?: string },
      options?: { payloadFromPasteEvent?: boolean },
    ) =>
      runPasteSelection(
        {
          activeFile,
          applyLinkedComponentEdit,
          selectionBefore: captureCurrentSelection(),
          designId: id,
          applyFileContentUpdate,
          applyLocalContentUpdate,
          boardFileId,
          canEditDesign,
          canvasContainerRef,
          canvasFrameGeometryById,
          clearRedoStacks,
          clipboardPasteRedoStackRef,
          clipboardPasteUndoStackRef,
          files,
          getCanvasClipboardEntries,
          getCanvasScreenClipboardEntries,
          getFreshActiveContent,
          getPreparedPasteVisualOffset,
          getScreenContent,
          getVisibleCanvasRect: () => visibleCanvasRectRef.current?.() ?? null,
          historyOrderRef,
          latestClipboardMutationContentRef,
          overviewScreens,
          overviewSelectedScreenIds,
          pasteCascadeRef,
          pastedClipboardLayerSourcesRef,
          pasteCopiedScreens,
          pendingLocalFileContentsRef,
          publishAuthoritativeClipboardMutation,
          refreshClipboardFromSystemClipboard,
          runtimeStructureInsertRevisionRef,
          selectInsertedLayers,
          selectedCanvasSelector,
          selectedElement,
          setRuntimeStructureInsertRequest,
          syncUndoRedoState,
          t,
          undoManagerRef,
          viewModeRef,
          zoom,
        },
        position,
        options,
      ),
    [
      applyLinkedComponentEdit,
      activeFile,
      id,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      boardFileId,
      canEditDesign,
      canEditLiveScreen,
      canvasFrameGeometryById,
      getCanvasClipboardEntries,
      getCanvasScreenClipboardEntries,
      getFreshActiveContent,
      getPreparedPasteVisualOffset,
      getScreenContent,
      historyOrderRef,
      files,
      overviewScreens,
      overviewSelectedScreenIds,
      pasteCopiedScreens,
      publishAuthoritativeClipboardMutation,
      refreshClipboardFromSystemClipboard,
      selectInsertedLayers,
      selectedCanvasSelector,
      selectedElement,
      t,
      clearRedoStacks,
      syncUndoRedoState,
      zoom,
    ],
  );

  const resolveFigmaPasteSceneForEditor = useCallback(() => {
    const selectedNodeId =
      selectedElement?.runtimeSourceId ?? selectedElement?.sourceId ?? null;
    return resolveFigmaPasteScene({
      viewMode: viewModeRef.current,
      activeFileId: activeFile?.id,
      boardFileId,
      overviewSelectedScreenIds,
      selectedNodeId,
      selectedIsContainer:
        Boolean(selectedNodeId && activeFile) &&
        resolvePastePlacementForSelection({
          content: getScreenContent(activeFile!.id),
          selectedElement,
        })?.placement === "inside",
      canvasRoot: canvasContainerRef.current,
      screens: getAllScreenFrameEntries({
        overviewScreens,
        canvasFrameGeometryById,
      })
        .filter((entry) => entry.id !== boardFileId)
        .map((entry) => ({ fileId: entry.id, ...entry.geometry })),
      visibleCanvasRect: visibleCanvasRectRef.current?.() ?? null,
    });
  }, [
    activeFile,
    boardFileId,
    canvasFrameGeometryById,
    getScreenContent,
    overviewScreens,
    overviewSelectedScreenIds,
    selectedElement,
  ]);

  const insertFigmaPasteLayers = useCallback(
    (
      fileId: string,
      selector: string | null,
      layers: FigmaPasteLayerInsert[],
    ) =>
      runInsertFigmaPasteLayers(
        {
          activeFile,
          applyFileContentUpdate,
          applyLocalContentUpdate,
          canvasContainerRef,
          getFreshActiveContent,
          getScreenContent,
          pendingLocalFileContentsRef,
          selectInsertedLayers,
          viewModeRef,
        },
        fileId,
        selector,
        layers,
      ),
    [
      activeFile,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      getFreshActiveContent,
      getScreenContent,
      selectInsertedLayers,
    ],
  );

  const getScreenContentRef = useRef(getScreenContent);
  getScreenContentRef.current = getScreenContent;
  const applyLocalContentUpdateRef = useRef(applyLocalContentUpdate);
  applyLocalContentUpdateRef.current = applyLocalContentUpdate;
  const getFreshActiveContentRef = useRef(getFreshActiveContent);
  getFreshActiveContentRef.current = getFreshActiveContent;
  const uploadImageFileForHtmlRef = useRef<(file: File) => Promise<string>>(
    async () => "",
  );

  const showPastedImagesNotice = useCallback(
    ({ count, fileIds }: { count: number; fileIds: string[] }) => {
      if (figmaPasteImageNoticeDismissed()) return;
      const noticeId = toast.add({
        timeout: 0,
        content: (
          <FigmaPasteImagesNotice
            count={count}
            designId={id ?? ""}
            fileIds={fileIds}
            getScreenContent={(fileId) => getScreenContentRef.current(fileId)}
            uploadImage={(file) => uploadImageFileForHtmlRef.current(file)}
            onConnect={() => {
              setFigmaHydrationFileIds(fileIds);
              setFigmaHydrationOpen(true);
            }}
            onDismissForever={dismissFigmaPasteImageNotice}
            onHydrated={() => {
              void queryClient.invalidateQueries({ queryKey: ["action"] });
            }}
            onClose={() => toast.close(noticeId)}
          />
        ),
      });
    },
    [id, queryClient],
  );

  const designToolPasteBusyRef = useRef(false);

  const mirrorPastedImage = useCallback(
    async (url: string, key: string): Promise<string> => {
      if (!canUploadDesignMedia) throw new Error("file storage is not set up");
      const result = (await callAction("upload-image", {
        url,
        idempotencyKey: key,
      })) as { url?: string; error?: string };
      if (!result.url) throw new Error(result.error ?? "the upload failed");
      return result.url;
    },
    [canUploadDesignMedia],
  );

  const settlePastedImage = useCallback(
    async (key: string, mode: "release" | "delete"): Promise<void> => {
      const result = (await callAction("upload-image", {
        idempotencyKey: key,
        cleanup: mode,
      })) as { error?: string; released?: boolean };
      if (result.error) throw new Error(result.error);
      // `released: false` means the receipt is still staged and would expire.
      if (mode === "release" && result.released !== true) {
        throw new Error("the upload was not confirmed as kept");
      }
    },
    [],
  );

  const importDesignToolPaste = useCallback(
    async (paste: DesignToolPaste) =>
      runImportDesignToolPasteIntoDesign(
        {
          boardFileId,
          canEditDesign,
          id,
          insertPasteLayers: insertFigmaPasteLayers,
          mirrorImage: mirrorPastedImage,
          settleImage: settlePastedImage,
          navigate,
          queryClient,
          resolvePasteScene: resolveFigmaPasteSceneForEditor,
          showPastedImagesNotice,
          t,
        },
        paste,
      ),
    [
      boardFileId,
      canEditDesign,
      id,
      insertFigmaPasteLayers,
      mirrorPastedImage,
      settlePastedImage,
      navigate,
      queryClient,
      resolveFigmaPasteSceneForEditor,
      showPastedImagesNotice,
      t,
    ],
  );

  const fileLoaded = Boolean(activeFile);
  const runWhenFileLoaded = useRunWhenReady({
    ready: fileLoaded,
    scope: id,
    onExpired: () =>
      toast.add({ type: "error", title: t("common.genericError") }),
  });
  const handlePastedSvgRef = useRef<
    (source: string, sourceScreenId?: string) => boolean
  >(() => false);
  const handlePastedSvg = useCallback(
    (source: string, sourceScreenId?: string): boolean => {
      if (!fileLoaded && canEditDesign && parsePastedSvg(source)) {
        runWhenFileLoaded(() => {
          handlePastedSvgRef.current(source, sourceScreenId);
        });
        return true;
      }
      return runPastedSvgLayer(
        {
          activeFileId: activeFile?.id,
          applyLinkedComponentEdit,
          applyFileContentUpdate,
          applyLocalContentUpdate,
          boardFileId,
          canEditDesign,
          canvasContainerRef,
          canvasFrameGeometryById,
          designId: id,
          files,
          getFreshActiveContent,
          getScreenContent,
          overviewScreens,
          overviewSelectedScreenIds,
          replacePreviewContent,
          selectedElement,
          selectedLayerTargets: selectedLayerTargetsRef.current,
          selectionBefore: captureCurrentSelection(),
          selectInsertedLayers,
          t,
          viewModeRef,
          zoom,
        },
        source,
        sourceScreenId,
      );
    },
    [
      activeFile?.id,
      fileLoaded,
      runWhenFileLoaded,
      applyLinkedComponentEdit,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      boardFileId,
      canEditDesign,
      canvasContainerRef,
      canvasFrameGeometryById,
      captureCurrentSelection,
      files,
      getFreshActiveContent,
      getScreenContent,
      id,
      overviewScreens,
      overviewSelectedScreenIds,
      replacePreviewContent,
      selectedElement,
      selectedLayerTargetsRef,
      selectInsertedLayers,
      t,
      viewModeRef,
      zoom,
    ],
  );
  handlePastedSvgRef.current = handlePastedSvg;

  const handleCanvasFigmaClipboardPaste = useCallback(
    ({
      content,
      sourceScreenId,
      svg,
      svgFileError,
      html,
      text,
    }: IframeFigmaClipboardPastePayload) => {
      if (svgFileError) {
        if (canEditDesign)
          toast.add({ type: "error", title: t("common.genericError") });
        return;
      }
      const designTool = findDesignToolPasteHtml(content || html);
      if (designTool) {
        void runDesignToolPaste(designTool, {
          canEditDesign,
          designToolPasteBusyRef,
          importDesignToolPaste,
          t,
        });
        return;
      }
      if (
        runCanvasClipboardRelayPaste(
          {
            adoptDesignClipboardPayload,
            canEditDesign,
            handlePasteSelection,
            lastWrittenClipboardMarkerRef,
            t,
          },
          { html, text },
        )
      ) {
        return;
      }
      if (svg) {
        handlePastedSvg(svg, sourceScreenId);
        return;
      }
      const relayed = {
        getData: (type: string) =>
          type === "text/html"
            ? (html ?? "")
            : type === "text/plain"
              ? (text ?? "")
              : "",
      };
      if (!isAttemptedFigmaPaste(relayed)) return;
      toast.add({
        type: "error",
        title: t("designEditor.import.errors.figmaPasteFailed"),
        description: t("designEditor.import.figmaPasteUnreadable"),
      });
    },
    [
      adoptDesignClipboardPayload,
      canEditDesign,
      handlePastedSvg,
      importDesignToolPaste,
      handlePasteSelection,
      t,
    ],
  );

  const readFileAsDataUrl = useCallback((file: File) => {
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === "string" ? reader.result : "");
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }, []);

  const uploadImageFileForHtml = useCallback(
    async (file: File) => {
      if (!canUploadDesignMedia) {
        requestFileStorageSetup();
        return "";
      }
      const dataUrl = await readFileAsDataUrl(file);
      if (!dataUrl) {
        toast.add({
          type: "error",
          title: t("designEditor.import.errors.uploadFailed"),
        });
        return "";
      }
      const result = (await callAction("upload-image", {
        data: dataUrl,
        filename: file.name,
      })) as { url?: string; error?: string };
      if (result.url) return result.url;
      toast.add({
        type: "error",
        title: t("common.genericError"),
        description:
          result.error ||
          "File storage is not configured. Connect an upload provider before inserting local images.",
      });
      return "";
    },
    [canUploadDesignMedia, readFileAsDataUrl, requestFileStorageSetup, t],
  );
  uploadImageFileForHtmlRef.current = uploadImageFileForHtml;

  const uploadMediaFileForHtml = useCallback(
    (file: File) =>
      file.type.toLowerCase().startsWith("video/")
        ? uploadDesignVideoFile(file)
        : uploadImageFileForHtml(file),
    [uploadImageFileForHtml],
  );

  const filesInsertableWithStorage = useCallback(
    (files: File[]) => {
      const insertable = canUploadDesignMedia
        ? files
        : files.filter((file) => isSvgFile(file));
      if (insertable.length < files.length) requestFileStorageSetup();
      return insertable;
    },
    [canUploadDesignMedia, requestFileStorageSetup],
  );

  const handlePastedImageFilesRef = useRef<
    (
      files: File[],
      target?: PastedImageFilesTarget | PastedImageFilesClientAnchor,
    ) => boolean
  >(() => false);
  const handlePastedImageFiles = useCallback(
    (
      files: File[],
      target?: PastedImageFilesTarget | PastedImageFilesClientAnchor,
    ): boolean => {
      if (!fileLoaded && canEditDesign && files.length > 0) {
        runWhenFileLoaded(() => {
          handlePastedImageFilesRef.current(files, target);
        });
        return true;
      }
      const insertable = filesInsertableWithStorage(files);
      if (insertable.length === 0) return false;
      return runPastedImageFiles(
        {
          activeFile,
          activeFileIdRef,
          applyFileContentUpdate,
          applyFileContentUpdateRef,
          applyLocalContentUpdate: (content, options) =>
            applyLocalContentUpdateRef.current(content, options),
          boardFileId,
          canEditDesign,
          canvasContainerRef,
          getVisibleCanvasRect: () => visibleCanvasRectRef.current?.() ?? null,
          canvasFrameGeometryById,
          getFreshActiveContent: () => getFreshActiveContentRef.current(),
          getScreenContent: (screenId) => getScreenContentRef.current(screenId),
          overviewScreens,
          overviewSelectedScreenIds,
          pasteCascadeRef,
          registerPendingPastedMedia,
          isPendingPastedMediaCancelled,
          clearPendingPastedMedia,
          replacePreviewContent,
          selectionRevisionRef,
          selectInsertedLayers,
          t,
          uploadMediaFileForHtml,
          viewModeRef,
          zoom,
        },
        insertable,
        target,
      );
    },
    [
      activeFile?.id,
      fileLoaded,
      runWhenFileLoaded,
      activeFileIdRef,
      applyFileContentUpdate,
      boardFileId,
      canEditDesign,
      filesInsertableWithStorage,
      canvasFrameGeometryById,
      overviewScreens,
      overviewSelectedScreenIds,
      replacePreviewContent,
      registerPendingPastedMedia,
      isPendingPastedMediaCancelled,
      clearPendingPastedMedia,
      selectionRevisionRef,
      selectInsertedLayers,
      t,
      uploadMediaFileForHtml,
      zoom,
    ],
  );
  handlePastedImageFilesRef.current = handlePastedImageFiles;

  const handleCanvasImagePaste = useCallback(
    ({ files, screenId, skipped }: IframeImagePastePayload) => {
      if (!canEditDesign) return;
      if (skipped) runReportSkippedImagePaste({ t }, skipped);
      if (files.length === 0) return;
      const fileObjects = files.map(({ dataUrl, type, name }) => {
        const comma = dataUrl.indexOf(",");
        const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        return new File(
          [new Blob([bytes], { type })],
          name || "pasted-image.png",
          { type },
        );
      });
      const frame = screenId ? canvasFrameGeometryById[screenId] : undefined;
      const screen = screenId
        ? overviewScreens.find((candidate) => candidate.id === screenId)
        : undefined;
      handlePastedImageFiles(
        fileObjects,
        screenId
          ? {
              fileId: screenId,
              point: {
                x: (frame?.width ?? screen?.width ?? 0) / 2,
                y: (frame?.height ?? screen?.height ?? 0) / 2,
              },
              cascade: true,
            }
          : undefined,
      );
    },
    [
      canEditDesign,
      canvasFrameGeometryById,
      handlePastedImageFiles,
      overviewScreens,
      t,
    ],
  );

  const insertDroppedImageFiles = useCallback(
    (
      files: File[],
      targetFileId: string,
      localPoint: { x: number; y: number },
    ) =>
      handlePastedImageFiles(files, {
        fileId: targetFileId,
        point: localPoint,
      }),
    [handlePastedImageFiles],
  );

  const handleDesignMediaFiles = useCallback(
    async (files: File[]) => {
      const imageAndVideoFiles: File[] = [];
      for (const file of files) {
        const isSvg =
          file.name.toLowerCase().endsWith(".svg") ||
          file.type.toLowerCase() === "image/svg+xml";
        if (isSvg) {
          if (file.size > 1_000_000) {
            toast.add({ type: "error", title: t("common.genericError") });
            continue;
          }

          let source: string;
          try {
            source = await file.text();
          } catch {
            toast.add({ type: "error", title: t("common.genericError") });
            continue;
          }

          if (handlePastedSvg(source)) continue;
          toast.add({ type: "error", title: t("common.genericError") });
          continue;
        }
        imageAndVideoFiles.push(file);
      }
      handlePastedImageFiles(imageAndVideoFiles);
    },
    [handlePastedImageFiles, handlePastedSvg],
  );

  const handleOverviewDropFiles = useCallback<
    NonNullable<MultiScreenCanvasProps["onDropFiles"]>
  >(
    (files, { point, screenId }) => {
      const fileId = screenId ?? boardFileId;
      if (fileId) insertDroppedImageFiles(files, fileId, point);
    },
    [boardFileId, insertDroppedImageFiles],
  );

  const handleSingleScreenDropFiles = useCallback(
    (
      files: File[],
      target: { screenContentPoint: Point; screenId?: string },
    ) => {
      const targetFileId = target.screenId ?? activeFile?.id;
      if (!targetFileId) return;
      insertDroppedImageFiles(files, targetFileId, target.screenContentPoint);
    },
    [activeFile?.id, insertDroppedImageFiles],
  );

  const handleEditorPaste = useCallback(
    (event: ClipboardEvent) =>
      runEditorPaste(
        {
          adoptDesignClipboardPayload,
          canEditDesign,
          handlePasteSelection,
          handlePastedFiles: handleDesignMediaFiles,
          handlePastedSvg,
          hasCanvasClipboard,
          designToolPasteBusyRef,
          importDesignToolPaste,
          lastWrittenClipboardMarkerRef,
          lastWrittenClipboardPlainTextRef,
          t,
        },
        event,
      ),
    [
      adoptDesignClipboardPayload,
      canEditDesign,
      handlePasteSelection,
      handleDesignMediaFiles,
      handlePastedSvg,
      hasCanvasClipboard,
      importDesignToolPaste,
      t,
    ],
  );

  useEffect(() => {
    if (hostOwnsChrome) return;
    document.addEventListener("paste", handleEditorPaste, true);
    return () => {
      document.removeEventListener("paste", handleEditorPaste, true);
    };
  }, [handleEditorPaste, hostOwnsChrome]);

  const handlePasteOverSelection = useCallback(
    () =>
      runPasteOverSelection({
        activeFile,
        applyLocalContentUpdate,
        getCanvasClipboardEntries,
        getFreshActiveContent,
        handlePasteSelection,
        refreshClipboardFromSystemClipboard,
        selectedElement,
        selectInsertedLayers,
        t,
      }),
    [
      activeFile,
      applyLocalContentUpdate,
      getCanvasClipboardEntries,
      getFreshActiveContent,
      handlePasteSelection,
      refreshClipboardFromSystemClipboard,
      selectInsertedLayers,
      selectedElement,
      t,
    ],
  );

  const handleContextMenuPaste = useCallback(
    (point?: CanvasContextMenuPoint) =>
      runContextMenuPaste(
        {
          boardFileId,
          canEditDesign,
          clipboardFiles: menuClipboardFilesRef.current,
          handlePasteSelection,
          handlePastedImageFiles,
          insertDroppedImageFiles,
          resolveBoardPoint: (client) =>
            viewModeRef.current === "overview"
              ? clientToOverviewCanvasPoint(canvasContainerRef.current, client)
              : null,
        },
        point,
      ),
    [
      boardFileId,
      canEditDesign,
      handlePasteSelection,
      handlePastedImageFiles,
      insertDroppedImageFiles,
    ],
  );

  const handlePasteToReplace = useCallback(
    async (menuClipboardFiles?: File[]) => {
      if (!canEditDesign || !activeFile) return;
      const targetFileId = activeFile.id;
      const selectionRevisionAtStart = selectionRevisionRef.current;
      const replace = (externalLayerHtml?: string) =>
        runPasteToReplace(
          {
            activeFile,
            applyLocalContentUpdate: (content, options) => {
              const publication = applyFileContentUpdateRef.current(
                targetFileId,
                content,
                options,
              );
              return publication.status === "deferred"
                ? { status: "refused" }
                : publication;
            },
            cancelPendingPastedMediaAbsentFromContent: (screenId, content) =>
              cancelPendingPastedMediaAbsentFromContentInMap(
                pendingPastedMediaRef.current,
                screenId,
                content,
              ),
            canEditDesign,
            getCanvasClipboardEntries,
            getFreshActiveContent: () =>
              getScreenContentRef.current(targetFileId),
            getRenderedElementInfoForSelector,
            getPreparedCloneVisualOffset,
            runtimeStructureInsertRevisionRef,
            selectInsertedLayers: (screenId, content, rootNodeIds) => {
              if (
                activeFileIdRef.current === screenId &&
                selectionRevisionRef.current === selectionRevisionAtStart
              ) {
                selectInsertedLayers(screenId, content, rootNodeIds);
              }
            },
            selectedCanvasSelector,
            selectedElement,
            setRuntimeStructureInsertRequest,
            t,
          },
          externalLayerHtml,
        );
      let clipboardFiles: File[] | null;
      if (menuClipboardFiles !== undefined) {
        clipboardFiles = menuClipboardFiles;
      } else {
        const clipboardContents = await readSystemClipboard();
        clipboardFiles =
          clipboardContents === null ? null : clipboardContents.files;
      }
      await runSystemPasteToReplace({
        clipboardFiles,
        replaceWithLayerCopy: () => replace(),
        replaceWithHtml: replace,
        t,
        uploadImageFileForHtml,
      });
    },
    [
      activeFile,
      activeFileIdRef,
      canEditDesign,
      uploadImageFileForHtml,
      getCanvasClipboardEntries,
      getRenderedElementInfoForSelector,
      getPreparedCloneVisualOffset,
      selectedCanvasSelector,
      selectInsertedLayers,
      selectedElement?.boundingRect,
      selectedElement?.runtimeSelector,
      selectedElement?.runtimeSourceId,
      selectedElement?.selector,
      selectedElement?.sourceId,
      selectionRevisionRef,
      t,
    ],
  );

  const duplicateSelectionRef = useRef<
    (loadUnloadedScreens?: (screenIds: string[]) => void) => void
  >(() => {});
  duplicateSelectionRef.current = (loadUnloadedScreens) =>
    runDuplicateSelection({
      activeFile,
      applyLinkedComponentEdit,
      selectionBefore: captureCurrentSelection(),
      designId: id,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      canEditDesign,
      canEditLiveScreen: canEditActiveVisualScreen,
      files,
      getFreshActiveContent,
      getScreenContent,
      getSelectedLayerSnapshots,
      handleDuplicateScreen,
      clearExplicitOverviewScreenSelection: () => {
        explicitOverviewScreenSelectionRef.current = [];
      },
      lastDuplicateTransformRef,
      contentHistorySelectionAfterRef,
      contentUndoStackRef,
      localContentUndoStackRef,
      recordContentHistoryEntry,
      overviewSelectedScreenIds,
      runtimeStructureInsertRevisionRef,
      selectedCanvasSelector,
      selectedElement,
      selectedLayerIdsState,
      setRuntimeStructureInsertRequest,
      setOverviewSelectedScreenIds,
      setSelectedElement,
      setSelectedLayerIdsState,
      t,
      undoManagerRef,
      viewModeRef,
      loadUnloadedScreens,
    });
  const handleDuplicateSelection = useCallback(
    () =>
      duplicateSelectionRef.current((screenIds) => {
        void leaseSources(screenIds).then(
          (release) => {
            try {
              duplicateSelectionRef.current();
            } finally {
              release();
            }
          },
          () =>
            toast.add({
              type: "error",
              title: t("designEditor.sourceLoadFailed"),
            }),
        );
      }),
    [leaseSources, t],
  );

  const selectionHasLockedLayer = useCallback(
    () =>
      selectedLayerIdsState.some((layerId) =>
        effectiveCodeLayerStateRef.current.lockedIds.has(layerId),
      ),
    [effectiveCodeLayerStateRef, selectedLayerIdsState],
  );

  const handleDeleteSelection = useCallback(
    () =>
      runDeleteSelection({
        applyLinkedComponentEdit,
        t,
        activeCanvasSourceType,
        activeFile,
        boardFileId,
        boardSelectionWorldBounds: boardSelectionWorldBoundsRef.current,
        applyFileContentUpdate,
        applyLocalContentUpdate,
        canEditDesign,
        canEditLiveScreen: canEditActiveVisualScreen,
        codeLayerOwnerByNodeIdRef,
        deleteRuntimeElement,
        files,
        getFreshActiveContent,
        getScreenContent,
        getSelectedLayerSnapshots,
        liveScreenSnapshotsById,
        recordPendingLiveStructureEdit,
        onPendingPastedMediaDelete: cancelPendingPastedMedia,
        selectedElement,
        selectedLayerIdsState,
        selectionHasLockedLayer,
        setOverviewSelectedScreenIds,
        setSelectedElement,
        setSelectedLayerIdsState,
        undoManagerRef,
        updateLiveScreenSnapshotContent,
        viewModeRef,
      }),
    [
      applyLinkedComponentEdit,
      activeCanvasSourceType,
      activeFile,
      boardFileId,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      canEditDesign,
      canEditActiveVisualScreen,
      deleteRuntimeElement,
      cancelPendingPastedMedia,
      recordPendingLiveStructureEdit,
      files,
      getFreshActiveContent,
      getScreenContent,
      getSelectedLayerSnapshots,
      liveScreenSnapshotsById,
      selectedElement,
      selectedLayerIdsState,
      selectionHasLockedLayer,
      syncLiveScreenSnapshotPreview,
      updateLiveScreenSnapshotContent,
    ],
  );

  const sendRuntimeLayerSemanticHandoff = useCallback(
    (
      operation: "group" | "ungroup" | "auto-layout",
      layerIds: readonly string[],
      options: {
        desiredChange?: string;
        description?: string;
        commandContext?: string;
      } = {},
    ): boolean =>
      runSendRuntimeLayerSemanticHandoff(
        {
          codeLayerOwnerByNodeIdRef,
          localhostConnectionRootPathByIdRef,
          overviewScreens,
          runtimeLayerSnapshotsById,
          setActiveLeftPanel,
          t,
        },
        operation,
        layerIds,
        options,
      ),
    [overviewScreens, runtimeLayerSnapshotsById, t],
  );

  const handleGroupSelection = useCallback(() => {
    if (selectionHasLockedLayer()) return;
    runGroupSelection({
      activeBreakpointWidthState,
      activeFile,
      applyLinkedComponentEdit,
      applyLocalContentUpdate,
      boardFileId,
      canEditDesign,
      codeLayerOwnerByNodeIdRef,
      contentHistorySelectionAfterRef,
      contentUndoStackRef,
      localContentUndoStackRef,
      files,
      getFreshActiveContent,
      overviewSelectedScreenIds,
      selectedLayerIdsState,
      sendRuntimeLayerSemanticHandoff,
      setSelectedElement,
      setSelectedLayerIdsState,
      t,
      undoManagerRef,
    });
  }, [
    activeBreakpointWidthState,
    activeFile,
    applyLinkedComponentEdit,
    applyLocalContentUpdate,
    boardFileId,
    canEditDesign,
    files,
    getFreshActiveContent,
    localContentUndoStackRef,
    overviewSelectedScreenIds,
    selectedLayerIdsState,
    selectionHasLockedLayer,
    sendRuntimeLayerSemanticHandoff,
    t,
  ]);

  const handleUngroupSelection = useCallback(() => {
    if (selectionHasLockedLayer()) return;
    runUngroupSelection({
      activeFile,
      applyLinkedComponentEdit,
      applyLocalContentUpdate,
      canEditDesign,
      codeLayerOwnerByNodeIdRef,
      contentHistorySelectionAfterRef,
      contentUndoStackRef,
      localContentUndoStackRef,
      files,
      getFreshActiveContent,
      overviewSelectedScreenIds,
      selectedElement,
      selectedLayerIdsState,
      sendRuntimeLayerSemanticHandoff,
      setSelectedElement,
      setSelectedLayerIdsState,
      t,
      undoManagerRef,
    });
  }, [
    activeFile,
    applyLinkedComponentEdit,
    applyLocalContentUpdate,
    canEditDesign,
    codeLayerOwnerByNodeIdRef,
    files,
    getFreshActiveContent,
    overviewSelectedScreenIds,
    selectedElement,
    selectedLayerIdsState,
    selectionHasLockedLayer,
    sendRuntimeLayerSemanticHandoff,
    setSelectedElement,
    setSelectedLayerIdsState,
    t,
  ]);

  const handleCutSelection = useCallback(async () => {
    if (selectionHasLockedLayer()) return;
    await runCutSelection({
      copySelection: handleCopySelection,
      deleteSelection: handleDeleteSelection,
      getSelectedLayerIds: () => [
        ...selectedLayerIdsStateRef.current.map((id) => `layer:${id}`),
        ...overviewSelectedScreenIdsRef.current.map((id) => `screen:${id}`),
        ...explicitOverviewScreenSelectionRef.current.map(
          (id) => `explicit-screen:${id}`,
        ),
      ],
      getSelectionContentKey: () => getSelectionContentKeyRef.current(),
    });
  }, [
    explicitOverviewScreenSelectionRef,
    handleCopySelection,
    handleDeleteSelection,
    overviewSelectedScreenIdsRef,
    selectedLayerIdsStateRef,
    selectionHasLockedLayer,
  ]);

  const handleZoomToSelectionFit = useCallback(() => {
    const allFrames = withMeasuredFrameHeights(
      getAllScreenFrameEntries({
        overviewScreens,
        canvasFrameGeometryById: exportCanvasFrameGeometryById,
        boardContentBounds,
        boardFileId,
      }),
      measuredScreenHeightByIdRef.current,
      pinnedHeightScreenIds(overviewScreens),
      autoHeightScreenIds(overviewScreens),
    );
    const layerTargets = selectedLayerTargetsRef.current;
    const screenFileIds = new Set(overviewScreens.map((screen) => screen.id));
    const selectedIds = new Set(
      layerTargets.length > 0
        ? selectedLayerIdsState.filter((layerId) => screenFileIds.has(layerId))
        : overviewSelectedScreenIds,
    );
    const selectedLayerFrames: FrameEntry[] = [];
    for (const target of layerTargets) {
      if (target.fileId === boardFileId) continue;
      const ownerFrame = allFrames.find((frame) => frame.id === target.fileId);
      const localRect = withMeasuredGeometry(
        target.elementInfo,
        target.fileId,
      ).boundingRect;
      if (
        !ownerFrame ||
        !localRect ||
        localRect.width <= 0 ||
        localRect.height <= 0
      ) {
        return;
      }
      const bounds = getElementWorldBoundsForZoomFit(
        ownerFrame.geometry,
        localRect,
      );
      selectedLayerFrames.push({
        id: target.layerId,
        geometry: {
          x: bounds.left,
          y: bounds.top,
          width: bounds.width,
          height: bounds.height,
        },
      });
    }
    const boardTargets = layerTargets.filter(
      (target) => target.fileId === boardFileId,
    );
    const boardTarget = boardTargets[boardTargets.length - 1];

    if (boardTarget && boardFileId) {
      const currentSelectors = [
        boardTarget.elementInfo.runtimeSelector,
        boardTarget.elementInfo.selector,
      ].filter((selector): selector is string => Boolean(selector));
      const boardWorldBounds = getCurrentBoardSelectionWorldBounds({
        selection: boardSelectionWorldBoundsRef.current,
        boardFileId,
        ownerFileId: boardTarget.fileId,
        selectedLayerId: boardTarget.layerId,
        sourceLayerIdentity: boardTarget.elementInfo.sourceLayerIdentity,
        currentSelectors,
        currentSourceIds: boardTargets.map((target) =>
          bridgeSourceIdForCodeLayerNode(target.node),
        ),
      });
      if (!boardWorldBounds) return;
      const boardBounds = getBoardSelectionFitBounds({
        selectedFrameEntries: allFrames,
        selectedScreenIds: selectedIds,
        boardFileId,
        boardBounds: boardWorldBounds,
      });
      if (!boardBounds) return;
      const bounds = getFrameGroupBounds([
        {
          id: boardFileId,
          geometry: {
            x: boardBounds.left,
            y: boardBounds.top,
            width: boardBounds.width,
            height: boardBounds.height,
          },
        },
        ...selectedLayerFrames,
      ]);
      if (!bounds) return;
      cameraCommandNonceRef.current += 1;
      setCameraCommand({
        fitBounds: bounds,
        nonce: cameraCommandNonceRef.current,
      });
      return;
    }
    const hasSelection = selectedIds.size > 0 || layerTargets.length > 0;
    const selectedFrames = allFrames.filter((frame) =>
      selectedIds.has(frame.id),
    );
    const bounds = getFrameGroupBounds(
      hasSelection ? [...selectedFrames, ...selectedLayerFrames] : allFrames,
    );
    if (!bounds) {
      if (hasSelection) return;
      setZoom(150);
      return;
    }
    cameraCommandNonceRef.current += 1;
    setCameraCommand({
      fitBounds: bounds,
      nonce: cameraCommandNonceRef.current,
    });
  }, [
    boardFileId,
    boardContentBounds,
    exportCanvasFrameGeometryById,
    overviewScreens,
    overviewSelectedScreenIds,
    selectedLayerIdsState,
    setZoom,
  ]);
  const handleBoardSelectionWorldBoundsChange = useCallback<
    NonNullable<MultiScreenCanvasProps["onBoardSelectionWorldBoundsChange"]>
  >((selection) => {
    boardSelectionWorldBoundsRef.current = selection;
  }, []);

  return {
    hasCanvasClipboard,
    cancelPendingPastedMediaForHistoryReplay,
    menuClipboardFilesRef,
    lastWrittenClipboardMarkerRef,
    figmaHydrationOpen,
    setFigmaHydrationOpen,
    figmaHydrationFileIds,
    visibleCanvasRectRef,
    getCanvasClipboardEntries,
    adoptDesignClipboardPayload,
    handleCopySelection,
    handlePasteSelection,
    showPastedImagesNotice,
    handleCanvasFigmaClipboardPaste,
    handleCanvasImagePaste,
    handleDesignMediaFiles,
    handleOverviewDropFiles,
    handleSingleScreenDropFiles,
    handlePasteOverSelection,
    handleContextMenuPaste,
    handlePasteToReplace,
    handleDuplicateSelection,
    handleDeleteSelection,
    sendRuntimeLayerSemanticHandoff,
    handleGroupSelection,
    handleUngroupSelection,
    handleCutSelection,
    handleZoomToSelectionFit,
    handleBoardSelectionWorldBoundsChange,
  };
}

export type EditorClipboard = ReturnType<typeof useEditorClipboard>;
