import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { stripBoardSurfaceOffsetFromCoord } from "@shared/board-file";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type {
  CodeLayerNode,
  CodeLayerProjection,
  CodeLayerTreeNode,
} from "@shared/code-layer";
import {
  applyVisualEdit,
  buildCodeLayerProjection,
  buildCodeLayerTree,
  moveNodeBetweenDocuments,
} from "@shared/code-layer";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type { LayersPanelMoveIntent } from "@/components/design/LayersPanel";
import { boardPointToScreenLocalPoint } from "@/components/design/multi-screen/coordinate-transforms";
import { isShaderWriteInFlight } from "@/components/design/shader-source-coordination";
import type {
  ElementInfo,
  RuntimeStructureInsertRequest,
} from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import type { EffectiveCodeLayerState } from "@/pages/design-editor/code-layer-state";
import {
  codeLayerPatchMessage,
  collectCodeLayerAncestors,
  elementInfoFromCodeLayerNode,
  findMovedCodeLayerNodeInProjection,
  isGeneratedGroupWrapperNode,
  removeEmptyGeneratedGroupWrappers,
} from "@/pages/design-editor/code-layer-state";
import { adaptAutoTextColorsForCrossScreenNodes } from "@/pages/design-editor/cross-screen-text-color";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  getLayerMoveSourceContent,
  isStandaloneHttpUrl,
} from "@/pages/design-editor/editor-state";
import type {
  ContentHistoryChange,
  ContentHistoryEntry,
  ContentHistorySelectionAfterMap,
} from "@/pages/design-editor/history";
import {
  captureContentUndoStackTop,
  getContentHistoryChanges,
  stampContentHistorySelectionAfter,
} from "@/pages/design-editor/history";
import {
  authoredReparentedChildPosition,
  getAbsolutePositioningForNodeInHtml,
  setAbsolutePositioningForNodeInHtml,
} from "@/pages/design-editor/html-layer-positioning";
import {
  getLivePreviewDocument,
  isFlowDisplay,
  readLiveLayerMoveLayout,
} from "@/pages/design-editor/live-layer-move-layout";
import { prepareLiveScreenLayerDrop } from "@/pages/design-editor/live-screen-layer-drop";
import { resolveOverviewScreenFrameGeometry } from "@/pages/design-editor/selection-state";
import { prepareAcceptedSourceContent } from "@/pages/design-editor/source-publication";
import type { DesignFile } from "@/pages/design-editor/types";

import type { ApplyFileContentUpdateResult } from "./apply-file-content-update";
import { prepareLayerNodeIdentities } from "./layer-node-identity";
import {
  mapAcceptedSelectionNode,
  projectAcceptedSource,
} from "./selection-publication";

export interface LayerMoveToScreenArgs {
  activeFileId?: string | null;
  activeBreakpointWidthState?: number;
  activeFile: DesignFile;
  applyFileContentUpdate: (
    fileId: string,
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      historyBeforeContent?: string;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => ApplyFileContentUpdateResult;
  boardFileId: string | undefined;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  codeLayerOwnerByNodeId: ReadonlyMap<
    string,
    {
      fileId: string;
      node: CodeLayerNode;
      sourceProjection: CodeLayerProjection;
      tree: CodeLayerTreeNode[];
      runtimeOnly: boolean;
    }
  >;
  effectiveCodeLayerState: EffectiveCodeLayerState;
  files: DesignFile[];
  overviewScreens?: readonly OverviewScreen[];
  overviewSelectedScreenIds?: string[];
  contentHistorySelectionAfterRef?: RefObject<ContentHistorySelectionAfterMap>;
  contentUndoStackRef?: RefObject<ContentHistoryEntry[]>;
  getFreshActiveContent: () => string;
  getScreenContent: (screenId: string) => string;
  recordContentHistoryEntry: (entry: ContentHistoryEntry) => void;
  recordLocalContentHistoryEntry: (change: ContentHistoryChange) => void;
  runtimeStructureInsertRevisionRef: RefObject<number>;
  setExpandedLayerIds: Dispatch<SetStateAction<string[]>>;
  setRuntimeStructureInsertRequest: Dispatch<
    SetStateAction<
      (RuntimeStructureInsertRequest & { screenId: string }) | null
    >
  >;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  t: (key: string, options?: Record<string, unknown>) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

function pruneEmptySourceGroup(
  content: string,
  parent: CodeLayerNode | undefined,
): string {
  const parentId = parent?.dataAttributes["data-agent-native-node-id"];
  return parent && parentId && isGeneratedGroupWrapperNode(parent)
    ? removeEmptyGeneratedGroupWrappers(content, new Set([parentId]))
    : content;
}

export function runLayerMoveToScreen(
  {
    activeFileId,
    activeBreakpointWidthState,
    activeFile,
    applyFileContentUpdate,
    boardFileId,
    canvasFrameGeometryById,
    codeLayerOwnerByNodeId,
    effectiveCodeLayerState,
    files,
    getFreshActiveContent,
    getScreenContent,
    overviewScreens,
    overviewSelectedScreenIds,
    contentHistorySelectionAfterRef,
    contentUndoStackRef,
    recordContentHistoryEntry,
    recordLocalContentHistoryEntry,
    runtimeStructureInsertRevisionRef,
    setExpandedLayerIds,
    setRuntimeStructureInsertRequest,
    setSelectedElement,
    setSelectedLayerIdsState,
    t,
    viewModeRef,
  }: LayerMoveToScreenArgs,
  intent: LayersPanelMoveIntent,
  targetFileId: string,
) {
  const placeBoardLayerInScreen = (
    destHtml: string,
    movedNodeId: string,
    boardPosition: { x: number; y: number } | null,
  ): string | null => {
    const screenIndex =
      overviewScreens?.findIndex((screen) => screen.id === targetFileId) ?? -1;
    const screen = overviewScreens?.[screenIndex];
    if (!screen || !boardPosition) return null;
    const frame = resolveOverviewScreenFrameGeometry({
      screen,
      screenIndex,
      canvasFrameGeometryById,
    });
    const local = boardPointToScreenLocalPoint(
      {
        x: stripBoardSurfaceOffsetFromCoord(boardPosition.x),
        y: stripBoardSurfaceOffsetFromCoord(boardPosition.y),
      },
      frame,
      {
        width: screen.width ?? frame.width,
        height: screen.height ?? frame.height,
      },
    );
    let placed = destHtml;
    for (const [property, value] of [
      ["left", local.x],
      ["top", local.y],
    ] as const) {
      const patch = applyVisualEdit(placed, {
        kind: "style",
        target: { nodeId: movedNodeId },
        property,
        value: `${Math.round(value)}px`,
      });
      if (patch.result.status !== "applied") return null;
      placed = patch.content;
    }
    return placed;
  };
  const freshActiveContent = getFreshActiveContent();
  const destFile = files.find((file) => file.id === targetFileId);
  const destContent =
    targetFileId === activeFile?.id
      ? freshActiveContent
      : destFile
        ? getScreenContent(targetFileId)
        : "";
  if (!destContent) return;

  if (isStandaloneHttpUrl(destContent)) {
    if (intent.draggedIds.length !== 1) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      return;
    }
    const draggedId = intent.draggedIds[0]!;
    const draggedOwner = codeLayerOwnerByNodeId.get(draggedId);
    if (
      !draggedOwner ||
      effectiveCodeLayerState.lockedIds.has(draggedId) ||
      !boardFileId ||
      draggedOwner.fileId !== boardFileId
    ) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      return;
    }
    const sourceContent = getLayerMoveSourceContent({
      sourceFileId: draggedOwner.fileId,
      activeFileId: activeFile?.id,
      activeContent: freshActiveContent,
      sourceFileContent: getScreenContent(draggedOwner.fileId),
      sourceContentMap: new Map(),
    });
    const nodeId =
      draggedOwner.node.dataAttributes["data-agent-native-node-id"] ??
      draggedId;
    const liveLayout = readLiveLayerMoveLayout({
      activeBreakpointWidthState,
      activeFileId: activeFile?.id,
      boardFileId,
      destination: {
        fileId: targetFileId,
        projection: buildCodeLayerProjection("", {
          source: { kind: "design-file", fileId: targetFileId },
        }),
        root: "body",
      },
      overviewScreens,
      placement: "inside",
      source: {
        fileId: draggedOwner.fileId,
        node: draggedOwner.node,
        projection: draggedOwner.sourceProjection,
      },
    });
    if (liveLayout.status === "stale") {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      return;
    }
    const sourceIsOutOfFlow =
      liveLayout.status === "resolved" &&
      (liveLayout.sourcePosition === "absolute" ||
        liveLayout.sourcePosition === "fixed");
    const destinationIsFlow =
      liveLayout.status === "resolved" &&
      isFlowDisplay(liveLayout.destinationDisplay);
    const sourceWasIgnoredInFlow =
      sourceIsOutOfFlow &&
      liveLayout.status === "resolved" &&
      isFlowDisplay(liveLayout.sourceParentDisplay);
    const prepared = prepareLiveScreenLayerDrop({
      sourceContent,
      destinationContent: destContent,
      nodeId,
      moveLayout:
        liveLayout.status === "resolved"
          ? {
              destinationIsFlow,
              sourceWasIgnoredInFlow,
              forceRootIntoFlow:
                destinationIsFlow &&
                sourceIsOutOfFlow &&
                !sourceWasIgnoredInFlow,
            }
          : undefined,
    });
    if (prepared.status !== "applied") {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      return;
    }
    runtimeStructureInsertRevisionRef.current += 1;
    setRuntimeStructureInsertRequest({
      requestId: runtimeStructureInsertRevisionRef.current,
      screenId: targetFileId,
      sourceScreenId: draggedOwner.fileId,
      html: prepared.html,
      anchor: { selector: "body" },
      placement: "inside",
    });
    return;
  }

  let nextDestContent = destContent;
  const sourceContentMap = new Map<string, string>();
  const sourceOriginalContentMap = new Map<string, string>();
  const preparedSourceContentMap = new Map<string, string>();
  const preparedNodeIdByDraggedId = new Map<string, string>();
  const movedNodeSnapshots = new Map<string, CodeLayerNode>();
  const movedNodeIdByDraggedId = new Map<string, string>();
  let moved = false;

  const destinationOwners: Array<{
    draggedId: string;
    node: CodeLayerNode;
    sourceProjection: CodeLayerProjection;
  }> = [];
  const ownersBySourceFile = new Map<
    string,
    Array<{
      draggedId: string;
      node: CodeLayerNode;
      sourceProjection: CodeLayerProjection;
    }>
  >();
  for (const draggedId of intent.draggedIds) {
    const owner = codeLayerOwnerByNodeId.get(draggedId);
    if (
      !owner ||
      owner.runtimeOnly ||
      effectiveCodeLayerState.lockedIds.has(draggedId)
    ) {
      continue;
    }
    const entry = {
      draggedId,
      node: owner.node,
      sourceProjection: owner.sourceProjection,
    };
    if (owner.fileId === targetFileId) {
      destinationOwners.push(entry);
      continue;
    }
    const owners = ownersBySourceFile.get(owner.fileId) ?? [];
    owners.push(entry);
    ownersBySourceFile.set(owner.fileId, owners);
  }
  if (destinationOwners.length > 0) {
    const prepared = prepareLayerNodeIdentities({
      content: destContent,
      nodes: destinationOwners.map((owner) => owner.node),
      renderedProjection: destinationOwners[0]!.sourceProjection,
    });
    nextDestContent = prepared.content;
    for (const owner of destinationOwners) {
      const nodeId = prepared.nodeIds.get(owner.node.id);
      if (nodeId) preparedNodeIdByDraggedId.set(owner.draggedId, nodeId);
    }
  }
  for (const [sourceFileId, owners] of ownersBySourceFile) {
    if (!files.some((file) => file.id === sourceFileId)) continue;
    const sourceContent = getLayerMoveSourceContent({
      sourceFileId,
      activeFileId: activeFile?.id,
      activeContent: freshActiveContent,
      sourceFileContent: getScreenContent(sourceFileId),
      sourceContentMap: preparedSourceContentMap,
    });
    sourceOriginalContentMap.set(sourceFileId, sourceContent);
    const prepared = prepareLayerNodeIdentities({
      content: sourceContent,
      nodes: owners.map((owner) => owner.node),
      renderedProjection: owners[0]!.sourceProjection,
    });
    preparedSourceContentMap.set(sourceFileId, prepared.content);
    for (const owner of owners) {
      const nodeId = prepared.nodeIds.get(owner.node.id);
      if (nodeId) preparedNodeIdByDraggedId.set(owner.draggedId, nodeId);
    }
  }

  for (const draggedId of intent.draggedIds) {
    const draggedOwner = codeLayerOwnerByNodeId.get(draggedId);
    if (!draggedOwner || effectiveCodeLayerState.lockedIds.has(draggedId)) {
      continue;
    }
    if (draggedOwner.runtimeOnly) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      continue;
    }
    movedNodeSnapshots.set(draggedId, draggedOwner.node);

    if (draggedOwner.fileId === targetFileId) {
      const draggedNodeId = preparedNodeIdByDraggedId.get(draggedId);
      if (!draggedNodeId) {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.layerMoveFailed"),
          timeout: 4000,
        });
        continue;
      }
      const source = draggedOwner.sourceProjection.source;
      const projection = buildCodeLayerProjection(nextDestContent, { source });
      const tree = buildCodeLayerTree(projection);
      const lastRootId = tree[tree.length - 1]?.id;
      const currentDragged = projection.nodes.find(
        (node) =>
          node.dataAttributes["data-agent-native-node-id"] === draggedNodeId,
      );
      if (!lastRootId || !currentDragged || lastRootId === currentDragged.id) {
        continue;
      }
      const isReparenting = !tree.some((node) => node.id === currentDragged.id);
      const liveLayout = isReparenting
        ? readLiveLayerMoveLayout({
            activeBreakpointWidthState,
            activeFileId: activeFile.id,
            boardFileId,
            destination: { fileId: targetFileId, projection, root: "body" },
            overviewScreens,
            placement: "inside",
            source: {
              fileId: targetFileId,
              node: draggedOwner.node,
              projection: draggedOwner.sourceProjection,
            },
          })
        : undefined;
      if (liveLayout?.status === "stale") {
        toast.add({
          type: "error",
          title: t("designEditor.toasts.layerMoveFailed"),
          timeout: 4000,
        });
        continue;
      }
      const formerParent = projection.nodes.find(
        (node) => node.id === currentDragged.parentId,
      );
      const root = projection.nodes.find((node) => node.tag === "body");
      const rootId = root?.dataAttributes["data-agent-native-node-id"];
      const measuredLayout =
        liveLayout?.status === "resolved" ? liveLayout : undefined;
      const keepAbsolutePosition =
        isReparenting &&
        (measuredLayout?.sourcePosition ?? currentDragged.style.position) ===
          "absolute" &&
        !isFlowDisplay(
          measuredLayout?.destinationDisplay ?? root?.layout.display,
        );
      const position = !keepAbsolutePosition
        ? undefined
        : (measuredLayout?.sourceAbsoluteOffsetInDestination ??
          (rootId &&
          formerParent?.style.position === "absolute" &&
          isGeneratedGroupWrapperNode(formerParent)
            ? authoredReparentedChildPosition(
                nextDestContent,
                draggedNodeId,
                rootId,
              )
            : undefined));
      const patch = applyVisualEdit(
        nextDestContent,
        {
          kind: "moveNode",
          target: { nodeId: draggedNodeId },
          anchor: { nodeId: lastRootId },
          placement: "after",
        },
        { source },
      );
      if (patch.result.status !== "applied") {
        toast.add({
          type: "error",
          title: codeLayerPatchMessage(
            patch.result.message,
            t("designEditor.toasts.layerMoveFailed"),
            t,
          ),
          timeout: 4000,
        });
        continue;
      }
      nextDestContent = position
        ? setAbsolutePositioningForNodeInHtml(
            patch.content,
            draggedNodeId,
            position,
          )
        : patch.content;
      if (isReparenting) {
        nextDestContent = pruneEmptySourceGroup(nextDestContent, formerParent);
      }
      movedNodeIdByDraggedId.set(draggedId, draggedNodeId);
      moved = true;
      continue;
    }

    const sourceFileId = draggedOwner.fileId;
    const srcFile = files.find((f) => f.id === sourceFileId);
    if (!srcFile) continue;
    const nodeAttrId = preparedNodeIdByDraggedId.get(draggedId);
    if (!nodeAttrId) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      continue;
    }
    const currentSourceContent =
      sourceContentMap.get(sourceFileId) ??
      preparedSourceContentMap.get(sourceFileId) ??
      getLayerMoveSourceContent({
        sourceFileId,
        activeFileId: activeFile?.id,
        activeContent: freshActiveContent,
        sourceFileContent: getScreenContent(sourceFileId),
        sourceContentMap,
      });
    if (!sourceOriginalContentMap.has(sourceFileId)) {
      sourceOriginalContentMap.set(sourceFileId, currentSourceContent);
    }
    const sourceProjection = buildCodeLayerProjection(currentSourceContent, {
      source: { kind: "design-file", fileId: sourceFileId },
    });
    const sourceNode = sourceProjection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === nodeAttrId,
    );
    const destinationProjection = buildCodeLayerProjection(nextDestContent, {
      source: { kind: "design-file", fileId: targetFileId },
    });
    if (!sourceNode) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      continue;
    }
    const liveLayout = readLiveLayerMoveLayout({
      activeBreakpointWidthState,
      activeFileId: activeFile?.id,
      boardFileId,
      destination: {
        fileId: targetFileId,
        projection: destinationProjection,
        root: "body",
      },
      overviewScreens,
      placement: "inside",
      source: {
        fileId: sourceFileId,
        node: draggedOwner.node,
        projection: draggedOwner.sourceProjection,
      },
    });
    if (liveLayout.status === "stale") {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      continue;
    }
    const destinationIsFlow =
      liveLayout.status === "resolved"
        ? isFlowDisplay(liveLayout.destinationDisplay)
        : false;
    const sourceIsOutOfFlow =
      liveLayout.status === "resolved" &&
      (liveLayout.sourcePosition === "absolute" ||
        liveLayout.sourcePosition === "fixed");
    const sourceWasIgnoredInFlow =
      sourceIsOutOfFlow &&
      liveLayout.status === "resolved" &&
      isFlowDisplay(liveLayout.sourceParentDisplay);
    const result = moveNodeBetweenDocuments(
      currentSourceContent,
      nextDestContent,
      {
        nodeId: nodeAttrId,
        sourceSelector: sourceNode.path,
        placement: "inside",
        moveLayout:
          liveLayout.status === "resolved"
            ? {
                destinationIsFlow,
                sourceWasIgnoredInFlow,
                forceRootIntoFlow:
                  destinationIsFlow &&
                  sourceIsOutOfFlow &&
                  !sourceWasIgnoredInFlow,
              }
            : undefined,
      },
    );
    if (result.status !== "applied") {
      toast.add({
        type: "error",
        title: codeLayerPatchMessage(
          result.message,
          t("designEditor.toasts.layerMoveFailed"),
          t,
        ),
        timeout: 4000,
      });
      continue;
    }
    const movedNodeId = result.movedNodeId ?? nodeAttrId;
    const destHtml =
      sourceFileId === boardFileId && sourceIsOutOfFlow && !destinationIsFlow
        ? placeBoardLayerInScreen(
            result.destHtml,
            movedNodeId,
            getAbsolutePositioningForNodeInHtml(
              currentSourceContent,
              nodeAttrId,
            ),
          )
        : result.destHtml;
    if (!destHtml) {
      toast.add({
        type: "error",
        title: t("designEditor.toasts.layerMoveFailed"),
        timeout: 4000,
      });
      continue;
    }
    sourceContentMap.set(
      sourceFileId,
      pruneEmptySourceGroup(
        result.sourceHtml,
        sourceProjection.nodes.find((node) => node.id === sourceNode.parentId),
      ),
    );
    nextDestContent = destHtml;
    movedNodeIdByDraggedId.set(draggedId, movedNodeId);
    moved = true;
  }

  if (!moved) return;

  const liveDestination = getLivePreviewDocument({
    activeBreakpointWidthState,
    activeFileId: activeFile?.id,
    boardFileId,
    fileId: targetFileId,
    overviewScreens,
  });
  const movedNodeAttrIds = intent.draggedIds.flatMap((draggedId) => {
    if (codeLayerOwnerByNodeId.get(draggedId)?.fileId === targetFileId) {
      return [];
    }
    const nodeId = movedNodeIdByDraggedId.get(draggedId);
    return nodeId ? [nodeId] : [];
  });
  nextDestContent = adaptAutoTextColorsForCrossScreenNodes(
    nextDestContent,
    movedNodeAttrIds,
    liveDestination.status === "resolved" ? liveDestination.document : null,
  );

  const finalDestProjection = buildCodeLayerProjection(nextDestContent, {
    source: { kind: "design-file", fileId: targetFileId },
  });
  const movedNodesAfterMove = intent.draggedIds
    .map((draggedId) => {
      const node = movedNodeSnapshots.get(draggedId);
      return node
        ? findMovedCodeLayerNodeInProjection(
            finalDestProjection,
            node,
            movedNodeIdByDraggedId.get(draggedId),
          )
        : null;
    })
    .filter((node): node is CodeLayerNode => Boolean(node));

  const hasCrossFileMoves = sourceContentMap.size > 0;
  try {
    for (const [sourceFileId, nextSourceContent] of sourceContentMap) {
      const sourceFile = files.find((file) => file.id === sourceFileId);
      prepareAcceptedSourceContent(nextSourceContent, {
        fileId: sourceFileId,
        fileType: sourceFile?.fileType,
        previousContent:
          sourceOriginalContentMap.get(sourceFileId) ??
          sourceFile?.content ??
          "",
      });
    }
    if (nextDestContent !== destContent) {
      const destinationFile = files.find((file) => file.id === targetFileId);
      prepareAcceptedSourceContent(nextDestContent, {
        fileId: targetFileId,
        fileType: destinationFile?.fileType,
        previousContent: destContent,
      });
    }
  } catch {
    toast.add({
      type: "error",
      title: t("designEditor.toasts.layerMoveFailed"),
      timeout: 4000,
    });
    return;
  }

  const publicationFileIds = new Set(sourceContentMap.keys());
  if (nextDestContent !== destContent) publicationFileIds.add(targetFileId);
  if ([...publicationFileIds].some(isShaderWriteInFlight)) {
    toast.add({ type: "error", title: t("designEditor.toasts.saveConflict") });
    return;
  }

  let crossFileHistoryChanges: ContentHistoryChange[] | null = null;
  const contentUndoStackTopBeforeMove = contentUndoStackRef
    ? captureContentUndoStackTop(contentUndoStackRef.current)
    : undefined;
  if (hasCrossFileMoves) {
    const crossFileChanges = [
      ...Array.from(sourceContentMap.entries()).map(
        ([sourceFileId, newSourceContent]) => ({
          fileId: sourceFileId,
          before:
            sourceOriginalContentMap.get(sourceFileId) ??
            files.find((file) => file.id === sourceFileId)?.content ??
            "",
          after: newSourceContent,
        }),
      ),
      ...(nextDestContent !== destContent
        ? [
            {
              fileId: targetFileId,
              before: destContent,
              after: nextDestContent,
            },
          ]
        : []),
    ];
    crossFileHistoryChanges = crossFileChanges;
  }

  for (const [sourceFileId, newSourceContent] of sourceContentMap) {
    const publication = applyFileContentUpdate(sourceFileId, newSourceContent, {
      recordHistory: !hasCrossFileMoves,
      historyBeforeContent:
        sourceOriginalContentMap.get(sourceFileId) ??
        files.find((file) => file.id === sourceFileId)?.content ??
        "",
      refreshPreview: false,
    });
    if (publication.status !== "accepted") return;
    const historyChange = crossFileHistoryChanges?.find(
      (change) => change.fileId === sourceFileId,
    );
    if (historyChange) historyChange.after = publication.content;
  }
  let destinationPublication: ApplyFileContentUpdateResult | null = null;
  if (nextDestContent !== destContent) {
    destinationPublication = applyFileContentUpdate(
      targetFileId,
      nextDestContent,
      {
        recordHistory: !hasCrossFileMoves,
        historyBeforeContent: destContent,
        refreshPreview: false,
      },
    );
  }
  if (destinationPublication?.status !== "accepted" || !finalDestProjection) {
    return;
  }
  const destinationHistoryChange = crossFileHistoryChanges?.find(
    (change) => change.fileId === targetFileId,
  );
  if (destinationHistoryChange) {
    destinationHistoryChange.after = destinationPublication.content;
  } else if (contentUndoStackRef) {
    const entry =
      contentUndoStackRef.current[contentUndoStackRef.current.length - 1];
    const change =
      entry && entry !== contentUndoStackTopBeforeMove
        ? getContentHistoryChanges(entry).find(
            (candidate) => candidate.fileId === targetFileId,
          )
        : undefined;
    if (change) change.after = destinationPublication.content;
  }
  if (crossFileHistoryChanges) {
    if (viewModeRef.current === "overview") {
      recordContentHistoryEntry({ changes: crossFileHistoryChanges });
    } else {
      crossFileHistoryChanges.forEach((change) =>
        recordLocalContentHistoryEntry(change),
      );
    }
  }
  const acceptedProjection = projectAcceptedSource(destinationPublication, {
    kind: "design-file",
    fileId: targetFileId,
  });
  const acceptedMovedNodes = movedNodesAfterMove
    .map((node) =>
      mapAcceptedSelectionNode(
        destinationPublication,
        acceptedProjection,
        node,
      ),
    )
    .filter((node): node is CodeLayerNode => Boolean(node));
  if (acceptedMovedNodes.length > 0) {
    setSelectedLayerIdsState(acceptedMovedNodes.map((node) => node.id));
    const lastMovedNode = acceptedMovedNodes[acceptedMovedNodes.length - 1];
    if (lastMovedNode && targetFileId === activeFile?.id) {
      setSelectedElement(elementInfoFromCodeLayerNode(lastMovedNode));
    }
    const acceptedTree = buildCodeLayerTree(acceptedProjection);
    const movedAncestorIds = acceptedMovedNodes.flatMap((node) =>
      collectCodeLayerAncestors(acceptedTree, node.id),
    );
    setExpandedLayerIds((current) => {
      const next = new Set(current);
      next.add(targetFileId);
      movedAncestorIds.forEach((ancestorId) => next.add(ancestorId));
      return next.size === current.length ? current : Array.from(next);
    });
    if (contentUndoStackRef && contentHistorySelectionAfterRef) {
      stampContentHistorySelectionAfter(
        contentUndoStackRef.current,
        contentHistorySelectionAfterRef.current,
        contentUndoStackTopBeforeMove,
        {
          activeFileId: activeFileId ?? activeFile?.id ?? null,
          overviewSelectedScreenIds: overviewSelectedScreenIds ?? [],
          selectedLayerIds: acceptedMovedNodes.map((node) => node.id),
        },
      );
    }
  }
}
