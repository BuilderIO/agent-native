import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type { CodeLayerNode } from "@shared/code-layer";
import { buildCodeLayerProjection } from "@shared/code-layer";
import type { RefObject } from "react";

import type { ElementInfo } from "@/components/design/types";
import type { DesignHotkeyDistributeAxis } from "@/hooks/useDesignHotkeys";
import {
  getCanvasFrameGeometry,
  moveFramesToRectPositions,
} from "@/pages/design-editor/design-data-geometry-utils";
import { computeDistributedPositions } from "@/pages/design-editor/layout-operations";
import { overviewSelectionTargetsElement } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  type CommitNodeStylePatches,
  type MeasureAlignSelection,
  type OverviewArrangementArgs,
  getOverviewArrangementRects,
  runSharedLayoutMove,
  selectedElementLayerIds,
  toastLayoutMoveRefusal,
} from "./align-selection";

export interface DistributeSelectionArgs extends OverviewArrangementArgs {
  activeFile: DesignFile;
  canEditDesign: boolean;
  commitNodePositions: CommitNodeStylePatches;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  files: DesignFile[];
  getActiveFileSelectedNodeIds: (content: string) => string[];
  getFreshActiveContent: () => string;
  handleGeometryCommit: (
    before: CanvasFrameGeometryById,
    after: CanvasFrameGeometryById,
    options?: { source?: "pointer" | "keyboard" },
  ) => void;
  measureSelection: MeasureAlignSelection;
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  t: (key: string) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function runDistributeSelection(
  args: DistributeSelectionArgs,
  axis: DesignHotkeyDistributeAxis,
) {
  const {
    activeFile,
    canEditDesign,
    commitNodePositions,
    designDataJsonRef,
    files,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    handleGeometryCommit,
    measureSelection,
    overviewSelectedScreenIds,
    selectedElement,
    selectedLayerIdsState,
    t,
    viewModeRef,
  } = args;
  if (!canEditDesign) return;

  if (
    viewModeRef.current === "overview" &&
    !overviewSelectionTargetsElement({
      selectedElement,
      selectedLayerIds: selectedLayerIdsState,
      fileIds: files.map((file) => file.id),
    })
  ) {
    if (overviewSelectedScreenIds.length < 3) return;
    const before = getCanvasFrameGeometry(designDataJsonRef.current);
    const screenRects = getOverviewArrangementRects(args, before);
    if (screenRects.length < 3) return;
    const positions = computeDistributedPositions(screenRects, axis);
    if (positions.size === 0) return;
    handleGeometryCommit(
      before,
      moveFramesToRectPositions(before, screenRects, positions),
    );
    return;
  }

  if (!activeFile) return;
  const baseContent = getFreshActiveContent();
  const source = { kind: "design-file" as const, fileId: activeFile.id };
  const nodeIds = getActiveFileSelectedNodeIds(baseContent);
  const selectedCount = selectedElementLayerIds(
    selectedLayerIdsState,
    files.map((file) => file.id),
  ).length;
  if (nodeIds.length < selectedCount) {
    return toastLayoutMoveRefusal(t, "unmeasurable");
  }
  if (nodeIds.length < 3) return;
  const projection = buildCodeLayerProjection(baseContent, { source });
  const nodesById = new Map(projection.nodes.map((node) => [node.id, node]));
  const selectedNodes = nodeIds
    .map((nodeId) => nodesById.get(nodeId))
    .filter((node): node is CodeLayerNode => Boolean(node));
  if (selectedNodes.length < 3) return;
  runSharedLayoutMove({
    baseContent,
    commitNodePositions,
    measureSelection,
    nodes: selectedNodes,
    source,
    t,
    traceName: "distribute",
    targets: (rects) => computeDistributedPositions(rects, axis),
  });
}
