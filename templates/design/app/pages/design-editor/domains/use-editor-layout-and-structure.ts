import { openAgentSidebar } from "@agent-native/toolkit/app/shared";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { type CanvasFrameGeometry } from "@shared/canvas-frames";
import {
  buildCodeLayerProjection,
  type CodeLayerNode,
} from "@shared/code-layer";
import type { SourceNodeProvenance } from "@shared/preview-source-provenance";
import { getResponsiveBreakpointHeightPx } from "@shared/responsive-frame-layout";
import { sourceContentHash } from "@shared/source-workspace";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";

import type { CanvasAgentPreset } from "@/components/design/CanvasContextMenu";
import { trace } from "@/components/design/design-trace";
import type { LayoutNodePatches } from "@/components/design/edit-panel/style-change-types";
import { getResponsiveScreenCullGeometry } from "@/components/design/multi-screen/frame-geometry";
import { getBreakpointIframeId } from "@/components/design/multi-screen/iframe-targeting";
import { designPreviewWindowsForScreen } from "@/components/design/multi-screen/measure-selection";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import type {
  ElementInfo,
  PortableStyleSnapshot,
  RuntimeStructureDeleteRequest,
  RuntimeStructureRollbackRequest,
} from "@/components/design/types";
import { useViewSettings } from "@/hooks/use-view-settings";
import {
  type DesignHotkeyAlignEdge,
  type DesignHotkeyDistributeAxis,
} from "@/hooks/useDesignHotkeys";
import { sendToDesignAgentChat } from "@/lib/agent-chat";
import {
  DESIGN_HISTORY_OPEN_EVENT,
  DESIGN_UI_TOGGLE_EVENT,
} from "@/lib/design-ui-events";

import {
  applyAutoLayoutSuggestion,
  isExistingFlowLayout,
  type AutoLayoutSuggestion,
} from "../auto-layout-suggestion";
import {
  bridgeSourceIdForCodeLayerNode,
  codeLayerSelectorMatches,
  resolveCodeLayerNodeFromElementInfo,
} from "../code-layer-state";
import { runAddAutoLayout } from "../commands/add-auto-layout";
import {
  alignSelectionAvailability,
  type CommitNodeStylePatches,
  type MeasureAlignSelection,
  runAlignSelection,
} from "../commands/align-selection";
import { runApplyLayoutFlow } from "../commands/apply-layout-flow";
import {
  releaseCrossScreenDropAdmission,
  resolveCrossScreenMoveFailureRecovery,
  runCrossScreenElementDrop,
} from "../commands/cross-screen-element-drop";
import {
  crossScreenSourceCancellationNeedsRetry,
  crossScreenRollbackAfterSourceCancellation,
  retryCrossScreenDeleteCancellation,
  scheduleCrossScreenDeleteTimeout,
  scheduleCrossScreenInsertTimeout,
} from "../commands/cross-screen-insert-timeout";
import { runDistributeSelection } from "../commands/distribute-selection";
import { collectLiveSizeHints } from "../commands/frame-selection";
import { runRemoveAutoLayout } from "../commands/remove-auto-layout";
import { runSuggestAutoLayout } from "../commands/suggest-auto-layout";
import { runTidyUp, tidyUpAvailable } from "../commands/tidy-up";
import { runToggleAbsolutePosition } from "../commands/toggle-absolute-position";
import {
  BOARD_SURFACE_SIZE,
  DESIGN_EDITOR_DEBUG_LOGS,
} from "../editor-constants";
import { measureAlignNodes } from "../layout-operations";
import {
  measureFrameElement,
  type FrameMeasurement,
} from "../measure-child-rects";
import {
  applyScopedVisualStyleEdit,
  resolveOverviewScreenSourceType,
} from "../pending-edits";
import {
  buildActiveFileNodeIdSet,
  selectionIncludesLockedLayer,
} from "../selection-state";
import { areCommentPinsHidden } from "../tool-state";
import type { EditorActiveScreenAndGeometry } from "./use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "./use-editor-canvas-and-screens";
import type { EditorClipboard } from "./use-editor-clipboard";
import type { EditorContentAndComponents } from "./use-editor-content-and-components";
import type { EditorCore } from "./use-editor-core";
import type { EditorFilesAndSaving } from "./use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "./use-editor-generation-and-access";
import type { EditorHistory } from "./use-editor-history";
import type { EditorLiveEditsAndPresence } from "./use-editor-live-edits-and-presence";
import type { EditorScreenChangeHandlers } from "./use-editor-screen-change-handlers";
import type { EditorSelectionAndStyles } from "./use-editor-selection-and-styles";
import type { EditorToolsAndVectors } from "./use-editor-tools-and-vectors";

// Sent to the agent as the node-rewrite instruction; not user-facing copy.
const AGENT_PRESET_INSTRUCTIONS: Record<CanvasAgentPreset, string> = {
  inspiration: "Explore multiple variants of this layer.",
  polish: "Polish this layer: improve visual hierarchy and consistency.",
  debug: "Debug this layer: find and fix any issues.",
  states: "Generate empty, loading, and error states for this layer.",
  responsive: "Make this layer responsive so it adapts to narrow widths.",
};

type ElementsByNodeId = ReadonlyMap<string, HTMLElement | null>;

function indexElementsByNodeId(preview: Window): ElementsByNodeId {
  const byId = new Map<string, HTMLElement | null>();
  let doc: Document;
  try {
    doc = preview.document;
  } catch {
    // coercion-ok: a cross-origin preview cannot be measured; callers refuse on null.
    return byId;
  }
  for (const element of doc.querySelectorAll<HTMLElement>(
    "[data-agent-native-node-id]",
  )) {
    const id = element.dataset.agentNativeNodeId;
    if (!id) continue;
    byId.set(id, byId.has(id) ? null : element);
  }
  return byId;
}

/** The one rendered element for `node` in a screen's preview, or null when it is missing or ambiguous. */
function liveElementInPreview(
  preview: Window,
  node: CodeLayerNode,
  elementsByNodeId?: ElementsByNodeId,
): HTMLElement | null {
  let doc: Document;
  try {
    doc = preview.document;
  } catch {
    // coercion-ok: a cross-origin preview cannot be measured; callers refuse on null.
    return null;
  }
  const stableId = node.dataAttributes["data-agent-native-node-id"];
  const indexed = stableId ? elementsByNodeId?.get(stableId) : undefined;
  if (indexed) return indexed;
  const selectors = [
    ...(stableId
      ? [`[data-agent-native-node-id="${CSS.escape(stableId)}"]`]
      : []),
    ...node.selectors,
    node.selector,
  ];
  for (const selector of selectors) {
    if (!selector) continue;
    try {
      const found = doc.querySelectorAll<HTMLElement>(selector);
      if (found.length === 1) return found[0]!;
    } catch {
      // coercion-ok: a projection selector may not be valid CSS
    }
  }
  return null;
}

export function useEditorLayoutAndStructure({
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
  editorClipboard,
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
  editorClipboard: EditorClipboard;
}) {
  const {
    t,
    id,
    mode,
    setMode,
    setActiveTool,
    viewMode,
    setViewMode,
    viewModeRef,
    selectedElement,
    setSelectedElement,
    selectedElementRef,
    runtimeStructureInsertRequest,
    runtimeStructurePendingTransactionRef,
    setRuntimeStructureInsertRequest,
    cancelPendingStructureVerification,
    activeFileId,
    setActiveFileId,
    activeFileIdRef,
    isSignedIn,
  } = editorCore;
  const {
    selectedLayerIdsState,
    setSelectedLayerIdsState,
    codeLayerOwnerByNodeIdRef,
    overviewSelectedScreenIds,
    setOverviewSelectedScreenIds,
    setCreatedOverviewLayerSelection,
    pendingOverviewScreenSelectionRef,
    pendingOverviewLayerSelectionRef,
    clearPendingOverviewLayerSelectionTimer,
    activeBreakpointWidthStateRef,
    contentUndoStackRef,
    selectedLayerIdsStateRef,
    overviewSelectedScreenIdsRef,
    explicitOverviewScreenSelectionRef,
    fileHistoryMutationPendingRef,
    clearPendingHistoryDirections,
    syncUndoRedoState,
    recordContentHistoryEntry,
  } = editorHistory;
  const { setPinMode, canEditDesign, publicVisualEdit, rawServerFilesByIdRef } =
    editorGenerationAndAccess;
  const {
    fileSaveOperationRevisionRef,
    files,
    codeLayerSourceForScreen,
    runtimeLayerSnapshotsById,
    designSourceType,
    designDataJsonRef,
    boardFileId,
    overviewScreens,
  } = editorFilesAndSaving;
  const {
    handleGeometryCommit,
    activeFile,
    activeCanvasSourceType,
    exportCanvasFrameGeometryById,
  } = editorActiveScreenAndGeometry;
  const { getScreenContent, sendRuntimeLayerMoveSemanticHandoff } =
    editorCanvasAndScreens;
  const { activeCodeLayerProjection, canEditLiveScreen } =
    editorLiveEditsAndPresence;
  const {
    setUiHidden,
    contentHistorySelectionAfterRef,
    applyLocalContentUpdate,
    applyFileContentUpdate,
  } = editorContentAndComponents;
  const { runtimeStructureInsertRevisionRef } = editorToolsAndVectors;
  const {
    effectiveCodeLayerStateRef,
    setRepromptDraftRequest,
    getCodeLayerProjectionForScreen,
    handleScreenElementSelect,
    getFreshActiveContent,
  } = editorSelectionAndStyles;
  const { recordPendingLiveStructureEdit } = editorScreenChangeHandlers;
  const { sendRuntimeLayerSemanticHandoff } = editorClipboard;

  const [runtimeStructureDeleteRequest, setRuntimeStructureDeleteRequest] =
    useState<(RuntimeStructureDeleteRequest & { screenId: string }) | null>(
      null,
    );
  const [runtimeStructureRollbackRequest, setRuntimeStructureRollbackRequest] =
    useState<(RuntimeStructureRollbackRequest & { screenId: string }) | null>(
      null,
    );
  const runtimeStructureRollbackRevisionRef = useRef(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [autoLayoutSuggestionPreview, setAutoLayoutSuggestionPreview] =
    useState<{
      suggestion: AutoLayoutSuggestion;
      sourceType: "inline" | "localhost";
      contentHash: string;
      screenId: string;
    } | null>(null);

  const boardFrameGeometry = useMemo((): FrameGeometry | undefined => {
    if (!boardFileId) return undefined;
    const origin = -BOARD_SURFACE_SIZE / 2;
    return {
      x: origin,
      y: origin,
      width: BOARD_SURFACE_SIZE,
      height: BOARD_SURFACE_SIZE,
    };
  }, [boardFileId]);

  const activeScreenPreviewWindow = useCallback((): Window | null => {
    if (typeof document === "undefined" || !activeFile?.id) return null;
    const [preview] = designPreviewWindowsForScreen(
      activeFile.id,
      activeBreakpointWidthStateRef.current,
      boardFileId,
    );
    return preview ?? null;
  }, [activeBreakpointWidthStateRef, activeFile?.id, boardFileId]);

  const liveElementForNode = useCallback(
    (node: CodeLayerNode): HTMLElement | null => {
      const preview = activeScreenPreviewWindow();
      return preview ? liveElementInPreview(preview, node) : null;
    },
    [activeScreenPreviewWindow],
  );

  const measureLayoutFrame = useCallback(
    (node: CodeLayerNode): FrameMeasurement => {
      const preview = activeScreenPreviewWindow();
      if (!preview) {
        return {
          status: "unmeasurable",
          nodeId: node.id,
          reason: "no-preview",
        };
      }
      const element = liveElementInPreview(preview, node);
      if (!element) {
        return { status: "unmeasurable", nodeId: node.id, reason: "not-found" };
      }
      const measured = measureFrameElement(element);
      return measured.status === "measured"
        ? measured
        : { status: "unmeasurable", nodeId: node.id, reason: measured.reason };
    },
    [activeScreenPreviewWindow],
  );

  const measureAlignSelection = useCallback<MeasureAlignSelection>(
    (nodes, options) => {
      const preview = activeScreenPreviewWindow();
      if (!preview) {
        return {
          status: "unmeasurable",
          nodeId: nodes[0]?.id ?? "",
          reason: "no-preview",
        };
      }
      const targets: { id: string; element: Element }[] = [];
      const elementsByNodeId = indexElementsByNodeId(preview);
      for (const node of nodes) {
        const element = liveElementInPreview(preview, node, elementsByNodeId);
        if (!element) {
          return {
            status: "unmeasurable",
            nodeId: node.id,
            reason: "not-found",
          };
        }
        targets.push({ id: node.id, element });
      }
      return measureAlignNodes(preview, targets, {
        screenIsAlignable: activeFile?.id !== boardFileId,
        checkNestedLayers: options?.checkNestedLayers ?? false,
      });
    },
    [activeFile?.id, activeScreenPreviewWindow, boardFileId],
  );

  const liveComputedLayoutForNode = useCallback(
    (node: CodeLayerNode) => {
      const element = liveElementForNode(node);
      if (!element) return null;
      const computed =
        element.ownerDocument.defaultView?.getComputedStyle(element);
      if (!computed) return null;
      return {
        display: computed.display,
        transform: computed.transform,
        rotate: computed.rotate,
        scale: computed.scale,
      };
    },
    [liveElementForNode],
  );

  const getActiveFileSelectedNodeIds = useCallback(
    (content: string): string[] => {
      if (!activeFile?.id) return [];
      const fileIds = new Set(files.map((file) => file.id));
      const activeNodeIdSet = buildActiveFileNodeIdSet(
        buildCodeLayerProjection(content, {
          source: codeLayerSourceForScreen(activeFile.id),
        }),
      );
      return selectedLayerIdsState.filter(
        (layerId) =>
          !layerId.startsWith("__") &&
          !fileIds.has(layerId) &&
          activeNodeIdSet.has(layerId),
      );
    },
    [activeFile?.id, codeLayerSourceForScreen, files, selectedLayerIdsState],
  );

  const commitNodePositions = useCallback<CommitNodeStylePatches>(
    (baseContent, patches, providedSource) => {
      if (patches.size === 0 || !activeFile?.id) return { applied: false };
      if (providedSource && providedSource.fileId !== activeFile.id) {
        return { applied: false };
      }
      const source = providedSource ?? codeLayerSourceForScreen(activeFile.id);
      let content = baseContent;
      // All or nothing: a node left half-patched is worse than one not moved.
      for (const [nodeId, patch] of patches) {
        for (const [property, value] of patch) {
          const edit = applyScopedVisualStyleEdit({
            content,
            target: { nodeId },
            property,
            value,
            source,
          });
          if (edit.result.status !== "applied") {
            trace("structure", "layout-move-refused", {
              nodeId,
              property,
              status: edit.result.status,
            });
            return { applied: false, message: edit.result.message };
          }
          content = edit.content;
        }
      }
      const updated = applyLocalContentUpdate(content, {
        forcePreviewFullDocument: true,
      });
      if (updated.status !== "accepted") return { applied: false };
      return { applied: true };
    },
    [activeFile?.id, applyLocalContentUpdate, codeLayerSourceForScreen],
  );

  const handleApplyLayoutFlow = useCallback(
    (
      nodeId: string | null,
      containerStyles: Record<string, string>,
      nodePatches?: LayoutNodePatches,
    ) => {
      const content = getFreshActiveContent();
      const selectedNodeIds = content
        ? getActiveFileSelectedNodeIds(content)
        : [];
      const selectedFileIds = new Set(files.map((file) => file.id));
      const selectableLayerIds = selectedLayerIdsState.filter(
        (layerId) => !layerId.startsWith("__") && !selectedFileIds.has(layerId),
      );
      if (
        selectableLayerIds.length > 1 &&
        selectedNodeIds.length !== selectableLayerIds.length
      ) {
        return "unsupported" as const;
      }
      const targetIds =
        selectedNodeIds.length > 0 ? selectedNodeIds : nodeId ? [nodeId] : [];
      return runApplyLayoutFlow(
        {
          applyLocalContentUpdate,
          canEditDesign,
          getFreshActiveContent,
          ...(activeFile?.id
            ? { source: codeLayerSourceForScreen(activeFile.id) }
            : {}),
          t,
        },
        targetIds,
        containerStyles,
        nodePatches,
      );
    },
    [
      applyLocalContentUpdate,
      canEditDesign,
      activeFile?.id,
      codeLayerSourceForScreen,
      files,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      selectedLayerIdsState,
      t,
    ],
  );

  const handleDisableAutoLayout = useCallback(
    (nodeId?: string) => {
      if (!canEditDesign) return;
      if (!activeFile?.id) return;
      const baseContent = getFreshActiveContent();
      if (!baseContent) {
        trace("structure", "freeform-abandoned", {
          reason: "no active content",
          nodeId,
        });
        return;
      }
      const selectedNodeIds = getActiveFileSelectedNodeIds(baseContent);
      const nodeIds =
        nodeId && !selectedNodeIds.includes(nodeId)
          ? [nodeId]
          : selectedNodeIds;
      const source = codeLayerSourceForScreen(activeFile.id);
      const projection = buildCodeLayerProjection(baseContent, { source });
      runRemoveAutoLayout({
        applyLocalContentUpdate,
        baseContent,
        measure: (id) => {
          const node = projection.nodes.find(
            (candidate) =>
              candidate.id === id ||
              candidate.dataAttributes["data-agent-native-node-id"] === id,
          );
          return node
            ? measureLayoutFrame(node)
            : { status: "unmeasurable", nodeId: id, reason: "not-found" };
        },
        nodeIds,
        source,
        t,
      });
    },
    [
      activeFile?.id,
      applyLocalContentUpdate,
      canEditDesign,
      codeLayerSourceForScreen,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      measureLayoutFrame,
      t,
    ],
  );

  const handleAlignSelection = useCallback(
    (edge: DesignHotkeyAlignEdge) => {
      if (!activeFile) return;
      if (
        selectionIncludesLockedLayer(
          selectedLayerIdsState,
          effectiveCodeLayerStateRef.current.lockedIds,
        )
      )
        return;
      return runAlignSelection(
        {
          activeFile,
          boardFileId,
          boardFrameGeometry,
          canEditDesign,
          commitNodePositions,
          designDataJsonRef,
          files,
          getActiveFileSelectedNodeIds,
          getFreshActiveContent,
          handleGeometryCommit,
          measureSelection: measureAlignSelection,
          overviewScreenGeometryById: exportCanvasFrameGeometryById,
          overviewScreens,
          overviewSelectedScreenIds,
          selectedElement,
          selectedLayerIdsState,
          t,
          viewModeRef,
        },
        edge,
      );
    },
    [
      activeFile,
      boardFileId,
      boardFrameGeometry,
      canEditDesign,
      commitNodePositions,
      exportCanvasFrameGeometryById,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      handleGeometryCommit,
      measureAlignSelection,
      overviewScreens,
      overviewSelectedScreenIds,
      selectedElement,
      selectedLayerIdsState,
      t,
    ],
  );

  const alignAvailability = useMemo(
    () =>
      alignSelectionAvailability({
        canEditDesign,
        fileIds: files.map((file) => file.id),
        measureSelection: measureAlignSelection,
        overviewSelectedScreenIds,
        resolveNodesById: () =>
          new Map(
            activeCodeLayerProjection.nodes.map((node) => [node.id, node]),
          ),
        selectedElement,
        selectedLayerIds: selectedLayerIdsState,
        viewMode,
      }),
    [
      activeCodeLayerProjection,
      canEditDesign,
      files,
      measureAlignSelection,
      overviewSelectedScreenIds,
      selectedElement,
      selectedLayerIdsState,
      viewMode,
    ],
  );

  const canTidyUp = useMemo(
    () =>
      tidyUpAvailable({
        canEditDesign,
        fileIds: files.map((file) => file.id),
        measureSelection: measureAlignSelection,
        overviewSelectedScreenIds,
        resolveNodesById: () =>
          new Map(
            activeCodeLayerProjection.nodes.map((node) => [node.id, node]),
          ),
        selectedElement,
        selectedLayerIds: selectedLayerIdsState,
        viewMode,
      }),
    [
      activeCodeLayerProjection,
      canEditDesign,
      files,
      measureAlignSelection,
      overviewSelectedScreenIds,
      selectedElement,
      selectedLayerIdsState,
      viewMode,
    ],
  );

  const handleDistributeSelection = useCallback(
    (axis: DesignHotkeyDistributeAxis) => {
      if (!activeFile) return;
      if (
        selectionIncludesLockedLayer(
          selectedLayerIdsState,
          effectiveCodeLayerStateRef.current.lockedIds,
        )
      )
        return;
      return runDistributeSelection(
        {
          activeFile,
          boardFileId,
          boardFrameGeometry,
          canEditDesign,
          commitNodePositions,
          designDataJsonRef,
          files,
          getActiveFileSelectedNodeIds,
          getFreshActiveContent,
          handleGeometryCommit,
          measureSelection: measureAlignSelection,
          overviewScreenGeometryById: exportCanvasFrameGeometryById,
          overviewScreens,
          overviewSelectedScreenIds,
          selectedElement,
          selectedLayerIdsState,
          t,
          viewModeRef,
        },
        axis,
      );
    },
    [
      activeFile,
      boardFileId,
      boardFrameGeometry,
      canEditDesign,
      commitNodePositions,
      exportCanvasFrameGeometryById,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      handleGeometryCommit,
      measureAlignSelection,
      overviewScreens,
      files,
      overviewSelectedScreenIds,
      selectedElement,
      selectedLayerIdsState,
      t,
    ],
  );

  const getScreenGroupFootprint = useCallback(
    (
      screenId: string,
      geometry: CanvasFrameGeometry,
      breakpointWidthsOverride?: readonly number[],
    ): { x: number; y: number; width: number; height: number } => {
      const x = geometry.x ?? 0;
      const y = geometry.y ?? 0;
      const width = geometry.width ?? 0;
      const height = geometry.height ?? 0;
      const screen = overviewScreens.find((item) => item.id === screenId);
      if (!screen) return { x, y, width, height };
      return getResponsiveScreenCullGeometry(
        {
          id: screenId,
          metadata: {
            width: screen.width ?? width,
            height: screen.height ?? height,
          },
          breakpointWidths: breakpointWidthsOverride ?? screen.breakpointWidths,
        },
        { x, y, width, height, rotation: geometry.rotation },
        (widthPx) =>
          getResponsiveBreakpointHeightPx(
            { breakpointHeights: screen.breakpointHeights },
            widthPx,
          ),
      );
    },
    [overviewScreens],
  );

  const handleToggleAbsolutePosition = useCallback(
    (absolute: boolean) => {
      if (
        selectionIncludesLockedLayer(
          selectedLayerIdsState,
          effectiveCodeLayerStateRef.current.lockedIds,
        )
      )
        return;
      runToggleAbsolutePosition(
        {
          activeFile,
          canEditDesign,
          commitNodePositions,
          getActiveFileSelectedNodeIds,
          getFreshActiveContent,
          liveElementForNode,
          selectedElement,
          t,
        },
        absolute,
      );
    },
    [
      activeFile,
      canEditDesign,
      commitNodePositions,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      liveElementForNode,
      selectedElement,
      selectedLayerIdsState,
      t,
    ],
  );

  const handleTidyUp = useCallback(() => {
    if (!activeFile) return;
    if (
      selectionIncludesLockedLayer(
        selectedLayerIdsState,
        effectiveCodeLayerStateRef.current.lockedIds,
      )
    )
      return;
    return runTidyUp({
      activeFile,
      boardFileId,
      boardFrameGeometry,
      canEditDesign,
      commitNodePositions,
      designDataJsonRef,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      getScreenGroupFootprint,
      handleGeometryCommit,
      measureSelection: measureAlignSelection,
      overviewScreens,
      overviewSelectedScreenIds,
      files,
      selectedElement,
      selectedLayerIdsState,
      t,
      viewModeRef,
    });
  }, [
    activeFile,
    boardFileId,
    boardFrameGeometry,
    canEditDesign,
    commitNodePositions,
    files,
    selectedElement,
    selectedLayerIdsState,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    getScreenGroupFootprint,
    handleGeometryCommit,
    measureAlignSelection,
    overviewScreens,
    overviewSelectedScreenIds,
    t,
  ]);

  const canSuggestAutoLayout = useMemo(() => {
    if (!canEditDesign || !activeFile || viewMode !== "single") return false;
    const resolvedSourceType = activeCanvasSourceType ?? designSourceType;
    if (resolvedSourceType !== "inline" && resolvedSourceType !== "localhost") {
      return false;
    }
    const sourceContent =
      resolvedSourceType === "localhost"
        ? runtimeLayerSnapshotsById[activeFile.id]?.html
        : getFreshActiveContent();
    if (!sourceContent) return false;
    const projection = buildCodeLayerProjection(sourceContent, {
      source: codeLayerSourceForScreen(activeFile.id),
    });
    const selectedIds = getActiveFileSelectedNodeIds(sourceContent);
    if (selectedIds.length !== 1) return false;
    const container = projection.nodes.find(
      (node) => node.id === selectedIds[0],
    );
    const computedLayout = container
      ? liveComputedLayoutForNode(container)
      : null;
    return Boolean(
      container &&
      container.children.length > 0 &&
      !isExistingFlowLayout({
        display: container.style.display,
        computedDisplay: computedLayout?.display,
        classes: container.classes,
      }),
    );
  }, [
    activeCanvasSourceType,
    activeFile,
    canEditDesign,
    codeLayerSourceForScreen,
    designSourceType,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    liveComputedLayoutForNode,
    runtimeLayerSnapshotsById,
    viewMode,
  ]);

  const handleSuggestAutoLayout = useCallback(() => {
    if (!activeFile) return;
    return runSuggestAutoLayout({
      activeCanvasSourceType,
      activeFile,
      canEditDesign,
      designSourceType,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      measureLayoutFrame,
      runtimeLayerSnapshotsById,
      setAutoLayoutSuggestionPreview,
      t,
      viewModeRef,
    });
  }, [
    activeCanvasSourceType,
    activeFile,
    canEditDesign,
    designSourceType,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    measureLayoutFrame,
    runtimeLayerSnapshotsById,
    t,
  ]);

  const handleApplyAutoLayoutSuggestion = useCallback(() => {
    const preview = autoLayoutSuggestionPreview;
    if (!preview) return;
    const currentContent =
      preview.sourceType === "localhost"
        ? runtimeLayerSnapshotsById[preview.screenId]?.html
        : getFreshActiveContent();
    if (
      !currentContent ||
      sourceContentHash(currentContent) !== preview.contentHash
    ) {
      toast.add({
        type: "error",
        title: t("designEditor.autoLayoutSuggestion.stale"),
      });
      setAutoLayoutSuggestionPreview(null);
      return;
    }

    if (preview.sourceType === "localhost") {
      const proposal = preview.suggestion;
      sendRuntimeLayerSemanticHandoff("auto-layout", [proposal.containerId], {
        desiredChange: `Apply the user-reviewed auto-layout proposal atomically: ${proposal.direction} flow; child source order ${proposal.orderedChildIds.join(", ")}; ${proposal.gap}px gap; padding ${proposal.padding.top}px ${proposal.padding.right}px ${proposal.padding.bottom}px ${proposal.padding.left}px; align-items ${proposal.alignItems}; justify-content ${proposal.justifyContent}; horizontal sizing ${proposal.horizontalSizing}; vertical sizing ${proposal.verticalSizing}. Preserve nested absolute-positioned descendants and unrelated responsive behavior.`,
        description: "apply the reviewed auto-layout suggestion",
        commandContext:
          "The user previewed and explicitly approved this measured geometry proposal. Make one source transaction so undo restores the exact prior structure.",
      });
      setAutoLayoutSuggestionPreview(null);
      return;
    }

    const result = applyAutoLayoutSuggestion(
      currentContent,
      preview.suggestion,
      codeLayerSourceForScreen(preview.screenId),
    );
    if (result.status !== "applied") {
      toast.add({
        type: "error",
        title: t("designEditor.autoLayoutSuggestion.stale"),
      });
      setAutoLayoutSuggestionPreview(null);
      return;
    }
    applyLocalContentUpdate(result.content, {
      forcePreviewFullDocument: true,
    });
    setAutoLayoutSuggestionPreview(null);
  }, [
    applyLocalContentUpdate,
    autoLayoutSuggestionPreview,
    codeLayerSourceForScreen,
    getFreshActiveContent,
    runtimeLayerSnapshotsById,
    sendRuntimeLayerSemanticHandoff,
    t,
  ]);

  const handleAddAutoLayout = useCallback(() => {
    if (!activeFile) return;
    return runAddAutoLayout({
      activeFile,
      applyFileContentUpdate,
      applyLocalContentUpdate,
      canEditDesign,
      collectSizeHints: (nodeIds, projection) =>
        collectLiveSizeHints(
          nodeIds,
          projection,
          activeBreakpointWidthStateRef.current !== undefined
            ? getBreakpointIframeId(
                activeFile.id,
                activeBreakpointWidthStateRef.current,
              )
            : activeFile.id,
          boardFileId,
        ),
      codeLayerOwnerByNodeIdRef,
      designSourceType,
      effectiveCodeLayerStateRef,
      files,
      getActiveFileSelectedNodeIds,
      getFreshActiveContent,
      getScreenContent,
      measureLayoutFrame,
      measureSelection: measureAlignSelection,
      overviewScreens,
      overviewSelectedScreenIds,
      runtimeLayerSnapshotsById,
      selectedElement,
      selectedLayerIdsState,
      sendRuntimeLayerSemanticHandoff,
      setSelectedElement,
      setSelectedLayerIdsState,
      t,
      viewModeRef,
    });
  }, [
    activeFile,
    applyFileContentUpdate,
    applyLocalContentUpdate,
    canEditDesign,
    designSourceType,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    getScreenContent,
    activeBreakpointWidthStateRef,
    boardFileId,
    measureAlignSelection,
    measureLayoutFrame,
    overviewScreens,
    overviewSelectedScreenIds,
    runtimeLayerSnapshotsById,
    selectedElement,
    selectedLayerIdsState,
    sendRuntimeLayerSemanticHandoff,
    t,
  ]);

  const handleToggleUi = useCallback(() => {
    setUiHidden((current) => !current);
  }, []);

  useEffect(() => {
    window.addEventListener(DESIGN_UI_TOGGLE_EVENT, handleToggleUi);
    return () =>
      window.removeEventListener(DESIGN_UI_TOGGLE_EVENT, handleToggleUi);
  }, [handleToggleUi]);

  useEffect(() => {
    const openHistory = () => setHistoryOpen(true);
    window.addEventListener(DESIGN_HISTORY_OPEN_EVENT, openHistory);
    return () =>
      window.removeEventListener(DESIGN_HISTORY_OPEN_EVENT, openHistory);
  }, []);

  const {
    settings: viewSettings,
    update: updateViewSettings,
    toggle: toggleViewSetting,
  } = useViewSettings({ enabled: isSignedIn });
  const { commentsHidden } = viewSettings;
  const commentPinsHidden = areCommentPinsHidden({ commentsHidden, mode });
  const showComments = useCallback(
    () => updateViewSettings({ commentsHidden: false }),
    [updateViewSettings],
  );

  const openRepromptComposer = useCallback(
    (
      screenId: string,
      info: ElementInfo,
      breakpointWidthPx?: number,
      instruction?: string,
    ): boolean => {
      if (!id || !canEditDesign) return false;
      const screen = overviewScreens.find(
        (candidate) => candidate.id === screenId,
      );
      if (
        !screen ||
        resolveOverviewScreenSourceType(screen, designSourceType) !== "inline"
      ) {
        return false;
      }
      const projection = getCodeLayerProjectionForScreen(screenId);
      const node = projection
        ? resolveCodeLayerNodeFromElementInfo(projection, info)
        : null;
      const stableNodeId =
        node?.dataAttributes["data-agent-native-node-id"]?.trim() ?? node?.id;
      const selector = node?.selector ?? info.selector;
      if (!stableNodeId && !selector) return false;

      handleScreenElementSelect(screenId, info, undefined, {
        persistPendingNodeId: false,
        breakpointWidthPx,
      });
      showComments();
      viewModeRef.current = "overview";
      setActiveFileId(screenId);
      setOverviewSelectedScreenIds([screenId]);
      setViewMode("overview");
      setActiveTool("comment");
      setMode("comment");
      setPinMode(true);
      setRepromptDraftRequest({
        nonce: Date.now() + Math.random(),
        fileId: screenId,
        target: {
          ...(stableNodeId ? { nodeId: stableNodeId } : {}),
          ...(selector ? { selector } : {}),
        },
        ...(instruction ? { instruction, submit: true } : {}),
      });
      return true;
    },
    [
      canEditDesign,
      designSourceType,
      getCodeLayerProjectionForScreen,
      handleScreenElementSelect,
      id,
      overviewScreens,
      showComments,
    ],
  );

  const handleContextMenuAgentPreset = useCallback(
    (preset: CanvasAgentPreset) => {
      const instruction = AGENT_PRESET_INSTRUCTIONS[preset];
      const screenId =
        selectedElement?.sourceLayerIdentity?.screenId ??
        activeFile?.id ??
        activeFileId;
      const selectedLayerIds = selectedLayerIdsState.filter(
        (layerId) => !layerId.startsWith("__"),
      );
      // Delivery is confirmed by the agent panel, so it must be mounted
      // before the preset submits or the confirmation times out.
      openAgentSidebar();
      if (
        selectedLayerIds.length <= 1 &&
        screenId &&
        selectedElement &&
        openRepromptComposer(
          screenId,
          selectedElement,
          activeBreakpointWidthStateRef.current,
          instruction,
        )
      ) {
        return;
      }
      // A node rewrite targets one layer, and board shapes and non-inline
      // screens cannot take one, so the agent gets the request with the
      // whole current selection as context.
      sendToDesignAgentChat({
        message: instruction,
        context: [
          id ? `Design id: ${id}` : "",
          screenId ? `Screen id: ${screenId}` : "",
          selectedLayerIds.length > 0
            ? `Selected layers: ${selectedLayerIds.join(", ")}`
            : "",
          selectedLayerIds.length <= 1 && selectedElement?.selector
            ? `Selected element: ${selectedElement.selector}`
            : "",
        ]
          .filter(Boolean)
          .join("\n"),
        submit: true,
        openSidebar: true,
      });
    },
    [
      activeFile?.id,
      activeFileId,
      id,
      openRepromptComposer,
      selectedElement,
      selectedLayerIdsState,
    ],
  );
  const handleToggleComments = useCallback(() => {
    toggleViewSetting("commentsHidden");
  }, [toggleViewSetting]);

  const handleCrossScreenElementDrop = useCallback(
    (arg0: {
      sourceSelector: string;
      sourceNodeId?: string;
      sourceDeleteRequestId?: string;
      sourceProvenance?: SourceNodeProvenance;
      targetAnchorProvenance?: SourceNodeProvenance;
      sourceScreenId: string;
      targetScreenId: string;
      targetAnchorNodeId?: string;
      targetAnchorPendingNodeId?: string;
      targetAnchorSelector?: string;
      targetAnchorPlacement?: "before" | "after" | "inside";
      targetDropMode?: "flow-insert" | "absolute-container";
      targetGridPlacement?: {
        column: number;
        columnEnd: number;
        row: number;
        rowEnd: number;
      };
      targetAbsoluteOrigin?: { left: number; top: number };
      targetCanvasPoint?: { x: number; y: number };
      targetLocalPoint?: { x: number; y: number };
      sourcePointerOffset?: { x: number; y: number };
      sourceComputedSize?: { width?: number; height?: number };
      sourceHtmlSnapshot?: string;
      duplicate?: boolean;
      sourceCloneHtml?: string;
      styleSnapshot?: PortableStyleSnapshot;
      styleSnapshotCaptureFailed?: boolean;
    }) => {
      const movedSourceId =
        arg0.sourceProvenance?.uniqueNodeId?.trim() ||
        arg0.sourceNodeId?.trim() ||
        undefined;
      const movedSourceSelector = arg0.sourceSelector.trim() || undefined;
      const sourceOwners = Array.from(
        codeLayerOwnerByNodeIdRef.current.entries(),
      ).filter(([, owner]) => owner.fileId === arg0.sourceScreenId);
      const sourceIdMatches = movedSourceId
        ? sourceOwners.filter(
            ([, owner]) =>
              bridgeSourceIdForCodeLayerNode(owner.node).trim() ===
              movedSourceId,
          )
        : [];
      const selectorMatches = movedSourceSelector
        ? sourceOwners.filter(([, owner]) =>
            codeLayerSelectorMatches(owner.node, movedSourceSelector),
          )
        : [];
      const movedSourceMatches =
        sourceIdMatches.length === 1
          ? sourceIdMatches
          : selectorMatches.length === 1
            ? selectorMatches
            : [];
      const movedSourceSelection = {
        movedSourceId,
        sourceIdMatches,
        movedSourceOwner: movedSourceMatches[0]?.[1],
        movedSourceLayerIds: new Set(
          movedSourceMatches.map(([layerId]) => layerId),
        ),
      };

      return runCrossScreenElementDrop(
        {
          applyFileContentUpdate,
          boardFileId,
          canEditDesign,
          canEditLiveScreen,
          canEditLiveBoard: canEditDesign || publicVisualEdit,
          clearPendingOverviewLayerSelectionTimer,
          codeLayerOwnerByNodeIdRef,
          clearPendingHistory: clearPendingHistoryDirections,
          contentUndoStackRef,
          contentHistorySelectionAfterRef,
          designSourceType,
          fileHistoryMutationPendingRef,
          fileSaveOperationRevisionRef,
          getCurrentFileSnapshot: (fileId) => {
            const file = rawServerFilesByIdRef.current.get(fileId);
            return {
              content: file?.content ?? "",
              updatedAt: file?.updatedAt,
            };
          },
          getCurrentSelectionFingerprint: () => {
            const selectedElement = selectedElementRef.current;
            const selectedElementSourceScreenId =
              selectedElement?.sourceLayerIdentity?.screenId?.trim() ||
              undefined;
            const selectedElementBelongsToSource =
              selectedElementSourceScreenId !== undefined &&
              selectedElementSourceScreenId === arg0.sourceScreenId;
            const selectedMovedSource =
              selectedElement !== null &&
              selectedElementBelongsToSource &&
              movedSourceSelection.movedSourceOwner !== undefined &&
              (movedSourceSelection.sourceIdMatches.length === 1
                ? selectedElement.sourceId?.trim() === movedSourceId
                : codeLayerSelectorMatches(
                    movedSourceSelection.movedSourceOwner.node,
                    selectedElement.selector,
                  ));
            const selectedLayerIds = selectedLayerIdsStateRef.current.filter(
              (layerId) => {
                const owner = codeLayerOwnerByNodeIdRef.current.get(layerId);
                if (owner) {
                  return !movedSourceSelection.movedSourceLayerIds.has(layerId);
                }
                return !selectedMovedSource;
              },
            );
            return JSON.stringify({
              activeFileId: activeFileIdRef.current,
              selectedLayerIds,
              overviewSelectedScreenIds: overviewSelectedScreenIdsRef.current,
              selectedElement:
                selectedElement && !selectedMovedSource
                  ? {
                      id: selectedElement.id ?? null,
                      selector: selectedElement.selector ?? null,
                      sourceId: selectedElement.sourceId ?? null,
                    }
                  : null,
              viewMode: viewModeRef.current,
            });
          },
          getScreenContent,
          id,
          overviewScreens,
          pendingOverviewLayerSelectionRef,
          pendingOverviewScreenSelectionRef,
          recordContentHistoryEntry,
          syncUndoRedoState,
          runtimeStructureInsertRevisionRef,
          runtimeStructurePendingTransactionRef,
          sendRuntimeLayerMoveSemanticHandoff,
          clearExplicitOverviewScreenSelection: () => {
            explicitOverviewScreenSelectionRef.current = [];
          },
          setActiveFileId,
          setCreatedOverviewLayerSelection,
          setOverviewSelectedScreenIds,
          setRuntimeStructureInsertRequest,
          setRuntimeStructureDeleteRequest,
          setSelectedElement,
          setSelectedLayerIdsState,
          t,
          viewModeRef,
        },
        arg0,
      );
    },
    [
      applyFileContentUpdate,
      boardFileId,
      canEditDesign,
      canEditLiveScreen,
      publicVisualEdit,
      clearPendingHistoryDirections,
      clearPendingOverviewLayerSelectionTimer,
      getScreenContent,
      id,
      recordContentHistoryEntry,
      sendRuntimeLayerMoveSemanticHandoff,
      syncUndoRedoState,
      designSourceType,
      overviewScreens,
      setRuntimeStructureDeleteRequest,
      t,
    ],
  );

  const handleRuntimeStructureInsertRejected = useCallback(
    (reason: string, transactionId?: string) => {
      if (reason.startsWith("verification-")) {
        releaseCrossScreenDropAdmission(
          runtimeStructurePendingTransactionRef,
          transactionId,
        );
        cancelPendingStructureVerification("conflict");
        toast.add({
          type: "error",
          title: t("designEditor.pendingVisualStyles.conflictToast"),
        });
        return false;
      }
      if (DESIGN_EDITOR_DEBUG_LOGS) {
        console.warn("[design] runtime structure insert rejected", { reason });
      }
      if (transactionId) {
        runtimeStructureRollbackRevisionRef.current += 1;
        const recovery = resolveCrossScreenMoveFailureRecovery({
          reason,
          transactionId,
          insertRequest: runtimeStructureInsertRequest,
          sourceDeleteRequest: runtimeStructureDeleteRequest,
          rollbackRequestId: `${transactionId}:recovery-rollback:${runtimeStructureRollbackRevisionRef.current}`,
          pendingTransactionRef: runtimeStructurePendingTransactionRef,
        });
        if (recovery.rollbackRequest) {
          setRuntimeStructureRollbackRequest(recovery.rollbackRequest);
        } else if (
          runtimeStructureRollbackRequest?.transactionId === transactionId
        ) {
          setRuntimeStructureRollbackRequest(null);
        }
        setRuntimeStructureInsertRequest((current) =>
          current?.transactionId === transactionId ? null : current,
        );
        const sourceDeleteRequest = recovery.sourceDeleteRequest;
        if (sourceDeleteRequest !== undefined) {
          setRuntimeStructureDeleteRequest((current) =>
            current?.transactionId === transactionId
              ? sourceDeleteRequest
              : current,
          );
        }
        toast.add({
          type: "error",
          title: t("designEditor.toasts.layerMoveFailed"),
          timeout: 4000,
        });
        return Boolean(
          recovery.rollbackRequest ||
          recovery.sourceDeleteRequest?.cancelRequested,
        );
      }
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      return false;
    },
    [
      cancelPendingStructureVerification,
      runtimeStructurePendingTransactionRef,
      runtimeStructureInsertRequest,
      runtimeStructureRollbackRequest,
      runtimeStructureDeleteRequest,
      setRuntimeStructureDeleteRequest,
      setRuntimeStructureInsertRequest,
      setRuntimeStructureRollbackRequest,
      t,
    ],
  );

  useEffect(() => {
    if (!runtimeStructureInsertRequest?.transactionId) return;
    return scheduleCrossScreenInsertTimeout(
      runtimeStructureInsertRequest,
      boardFileId ?? null,
      (transactionId) =>
        handleRuntimeStructureInsertRejected(
          "cross-screen-insert-timeout",
          transactionId,
        ),
    );
  }, [
    boardFileId,
    handleRuntimeStructureInsertRejected,
    runtimeStructureInsertRequest,
  ]);

  const handleRuntimeStructureInsertApplied = useCallback(
    (details: {
      requestId: string;
      transactionId?: string;
      routePath?: string;
      selector: string;
      sourceId?: string;
      applied?: boolean;
    }) => {
      const request = runtimeStructureInsertRequest;
      if (!request || !details.selector) return;
      const requestMatches = request.transactionId
        ? request.transactionId === details.transactionId
        : Number.isFinite(Number(details.requestId)) &&
          Math.floor(Number(details.requestId)) === request.requestId;
      if (!requestMatches) return;
      if (details.applied === false) {
        setRuntimeStructureDeleteRequest((current) =>
          current?.transactionId === request.transactionId ? null : current,
        );
        setRuntimeStructureInsertRequest((current) =>
          current?.transactionId === request.transactionId &&
          current?.requestId === request.requestId
            ? null
            : current,
        );
        releaseCrossScreenDropAdmission(
          runtimeStructurePendingTransactionRef,
          request.transactionId,
        );
        return;
      }
      recordPendingLiveStructureEdit(
        request.screenId,
        details.selector,
        request.anchor.selector,
        request.placement,
        undefined,
        {
          sourceId: details.sourceId,
          anchorSourceId: request.anchor.sourceId ?? undefined,
          routePath: details.routePath,
          insertedHtml: request.html,
          remintCollidingNodeIds: request.remintCollidingNodeIds,
          requestId: details.requestId,
          transactionId: request.transactionId,
          gridPlacement: request.gridPlacement,
        },
      );
      if (request.transactionId) {
        setRuntimeStructureDeleteRequest((current) =>
          current && current.transactionId === request.transactionId
            ? {
                ...current,
                waitForInsertTransaction: false,
                rollbackSelector: details.selector,
                rollbackSourceId: details.sourceId,
              }
            : current,
        );
      }
      setRuntimeStructureInsertRequest((current) =>
        current?.transactionId === request.transactionId &&
        current?.requestId === request.requestId
          ? null
          : current,
      );
      if (
        request.transactionId &&
        runtimeStructureDeleteRequest?.transactionId !==
          request.transactionId &&
        runtimeStructurePendingTransactionRef.current === request.transactionId
      ) {
        runtimeStructurePendingTransactionRef.current = null;
      }
    },
    [
      recordPendingLiveStructureEdit,
      runtimeStructureDeleteRequest,
      runtimeStructureInsertRequest,
      runtimeStructurePendingTransactionRef,
    ],
  );

  const handleRuntimeStructureDeleteApplied = useCallback(
    (details: {
      screenId?: string;
      requestId: string;
      selector: string;
      sourceId?: string;
      routePath?: string;
      info?: ElementInfo;
    }) => {
      const screenId = details.screenId;
      const request = runtimeStructureDeleteRequest;
      if (
        !screenId ||
        !request ||
        request.cancelRequested ||
        request.screenId !== screenId ||
        request.requestId !== details.requestId
      ) {
        return;
      }
      recordPendingLiveStructureEdit(
        screenId,
        details.selector,
        "",
        "after",
        details.info,
        {
          sourceId: details.sourceId,
          requestId: details.requestId,
          transactionId: request.transactionId,
          routePath: details.routePath,
          removed: true,
        },
      );
      if (
        request.transactionId &&
        runtimeStructurePendingTransactionRef.current === request.transactionId
      ) {
        releaseCrossScreenDropAdmission(
          runtimeStructurePendingTransactionRef,
          request.transactionId,
        );
      }
      setRuntimeStructureDeleteRequest(null);
    },
    [
      recordPendingLiveStructureEdit,
      runtimeStructureDeleteRequest,
      runtimeStructurePendingTransactionRef,
    ],
  );
  const handleRuntimeStructureDeleteRejected = useCallback(
    (details: {
      screenId?: string;
      requestId: string;
      transactionId?: string;
      reason: string;
      sourcePresent?: boolean;
    }) => {
      const request = runtimeStructureDeleteRequest;
      if (
        !request ||
        !details.screenId ||
        request.screenId !== details.screenId ||
        request.requestId !== details.requestId
      ) {
        return;
      }
      if (request.cancelRequested) {
        const retrySourceCancellation = () => {
          const retryRequest = retryCrossScreenDeleteCancellation(request);
          setRuntimeStructureDeleteRequest((current) =>
            current?.transactionId === request.transactionId &&
            current?.requestId === request.requestId
              ? retryRequest
              : current,
          );
        };
        if (crossScreenSourceCancellationNeedsRetry(details)) {
          retrySourceCancellation();
          return;
        }
        if (
          runtimeStructureRollbackRequest?.transactionId ===
          request.transactionId
        ) {
          setRuntimeStructureDeleteRequest((current) =>
            current?.transactionId === request.transactionId ? null : current,
          );
          return;
        }
        const recoveryRollbackRequest =
          crossScreenRollbackAfterSourceCancellation(
            request,
            true,
            `${request.transactionId}:recovery-rollback:${runtimeStructureRollbackRevisionRef.current + 1}`,
          );
        setRuntimeStructureDeleteRequest((current) =>
          current?.transactionId === request.transactionId ? null : current,
        );
        if (recoveryRollbackRequest) {
          runtimeStructureRollbackRevisionRef.current += 1;
          setRuntimeStructureRollbackRequest(recoveryRollbackRequest);
          return;
        }
        releaseCrossScreenDropAdmission(
          runtimeStructurePendingTransactionRef,
          request.transactionId,
        );
        if (request.rollbackSelector) {
          toast.add({
            type: "error",
            title: t("designEditor.toasts.layerMoveFailed"),
            timeout: 4000,
          });
        }
        return;
      }
      const transactionId = request.transactionId;
      let recovery:
        | ReturnType<typeof resolveCrossScreenMoveFailureRecovery>
        | undefined;
      if (transactionId) {
        runtimeStructureRollbackRevisionRef.current += 1;
        recovery = resolveCrossScreenMoveFailureRecovery({
          reason: details.reason,
          transactionId,
          insertRequest: runtimeStructureInsertRequest,
          sourceDeleteRequest: request,
          rollbackRequestId: `${transactionId}:rollback:${runtimeStructureRollbackRevisionRef.current}`,
          pendingTransactionRef: runtimeStructurePendingTransactionRef,
        });
        if (recovery.rollbackRequest) {
          setRuntimeStructureRollbackRequest(recovery.rollbackRequest);
        }
        const sourceDeleteRequest = recovery.sourceDeleteRequest;
        if (sourceDeleteRequest !== undefined) {
          setRuntimeStructureDeleteRequest((current) =>
            current?.transactionId === transactionId
              ? sourceDeleteRequest
              : current,
          );
        }
      } else {
        setRuntimeStructureDeleteRequest(null);
      }
      if (DESIGN_EDITOR_DEBUG_LOGS) {
        console.warn("[design] runtime structure delete rejected", details);
      }
      if (details.reason !== "cancelled") {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.layerMoveFailed"),
          timeout: 4000,
        });
      }
    },
    [
      runtimeStructureDeleteRequest,
      runtimeStructureRollbackRequest,
      runtimeStructurePendingTransactionRef,
      runtimeStructureInsertRequest,
      setRuntimeStructureDeleteRequest,
      setRuntimeStructureRollbackRequest,
      t,
    ],
  );
  useEffect(() => {
    const deleteRequest = runtimeStructureDeleteRequest;
    if (
      runtimeStructureRollbackRequest?.transactionId &&
      runtimeStructureRollbackRequest.transactionId ===
        deleteRequest?.transactionId
    ) {
      return;
    }
    return scheduleCrossScreenDeleteTimeout(
      deleteRequest,
      boardFileId ?? null,
      (request) =>
        handleRuntimeStructureDeleteRejected({
          screenId: request.screenId,
          requestId: request.requestId,
          transactionId: request.transactionId,
          reason: "source-delete-timeout",
        }),
    );
  }, [
    boardFileId,
    handleRuntimeStructureDeleteRejected,
    runtimeStructureDeleteRequest,
    runtimeStructureRollbackRequest,
  ]);

  return {
    runtimeStructureDeleteRequest,
    setRuntimeStructureDeleteRequest,
    runtimeStructureRollbackRequest,
    setRuntimeStructureRollbackRequest,
    runtimeStructureRollbackRevisionRef,
    historyOpen,
    setHistoryOpen,
    autoLayoutSuggestionPreview,
    setAutoLayoutSuggestionPreview,
    boardFrameGeometry,
    handleContextMenuAgentPreset,
    getActiveFileSelectedNodeIds,
    measureAlignSelection,
    commitNodePositions,
    handleApplyLayoutFlow,
    handleDisableAutoLayout,
    handleAlignSelection,
    alignAvailability,
    handleDistributeSelection,
    handleTidyUp,
    handleToggleAbsolutePosition,
    canTidyUp,
    canSuggestAutoLayout,
    handleSuggestAutoLayout,
    handleApplyAutoLayoutSuggestion,
    handleAddAutoLayout,
    handleToggleUi,
    commentsHidden,
    commentPinsHidden,
    viewSettings,
    updateViewSettings,
    toggleViewSetting,
    showComments,
    handleToggleComments,
    handleCrossScreenElementDrop,
    handleRuntimeStructureInsertRejected,
    handleRuntimeStructureInsertApplied,
    handleRuntimeStructureDeleteApplied,
    handleRuntimeStructureDeleteRejected,
  };
}

export type EditorLayoutAndStructure = ReturnType<
  typeof useEditorLayoutAndStructure
>;
