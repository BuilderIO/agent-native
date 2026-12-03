import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import { getRotatedFrameAABB } from "@shared/canvas-math";
import type { CodeLayerNode } from "@shared/code-layer";
import { buildCodeLayerProjection } from "@shared/code-layer";
import type { RefObject } from "react";

import { getInitialFrameGeometry } from "@/components/design/multi-screen/frame-geometry";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";
import type { DesignHotkeyDistributeAxis } from "@/hooks/useDesignHotkeys";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  getCanvasFrameGeometry,
  moveFramesToRectPositions,
} from "@/pages/design-editor/design-data-geometry-utils";
import type { AlignableRect } from "@/pages/design-editor/layout-operations";
import { computeDistributedPositions } from "@/pages/design-editor/layout-operations";
import { overviewSelectionTargetsElement } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  type CommitNodeStylePatches,
  type MeasureAlignSelection,
  runSharedLayoutMove,
  selectedElementLayerIds,
  toastLayoutMoveRefusal,
} from "./align-selection";

export interface DistributeSelectionArgs {
  activeFile: DesignFile;
  boardFileId: string | undefined;
  boardFrameGeometry: FrameGeometry | undefined;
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
  overviewScreens: OverviewScreen[];
  overviewSelectedScreenIds: string[];
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  t: (key: string) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function runDistributeSelection(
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
    measureSelection,
    overviewScreens,
    overviewSelectedScreenIds,
    selectedElement,
    selectedLayerIdsState,
    t,
    viewModeRef,
  }: DistributeSelectionArgs,
  axis: DesignHotkeyDistributeAxis,
) {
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
    const screenRects: Array<
      AlignableRect & { frame: { x: number; y: number } }
    > = [];
    overviewSelectedScreenIds.forEach((screenId) => {
      const screenIndex = overviewScreens.findIndex(
        (screen) => screen.id === screenId,
      );
      const screen =
        screenIndex >= 0 ? overviewScreens[screenIndex] : undefined;
      const fallbackGeometry =
        screenIndex >= 0
          ? getInitialFrameGeometry(screenIndex, {
              width: screen?.width ?? 1280,
              height: screen?.height ?? 2560,
            })
          : boardFileId === screenId
            ? boardFrameGeometry
            : undefined;
      if (!fallbackGeometry) return;
      const geometry = { ...fallbackGeometry, ...before[screenId] };
      const visible = getRotatedFrameAABB(geometry);
      screenRects.push({
        id: screenId,
        x: visible.left,
        y: visible.top,
        width: visible.width,
        height: visible.height,
        frame: { x: geometry.x, y: geometry.y },
      });
    });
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
