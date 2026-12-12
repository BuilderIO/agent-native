import type {
  CanvasFrameGeometry,
  CanvasFrameGeometryById,
} from "@shared/canvas-frames";
import type { CodeLayerNode } from "@shared/code-layer";
import { buildCodeLayerProjection } from "@shared/code-layer";
import type { RefObject } from "react";

import { getInitialFrameGeometry } from "@/components/design/multi-screen/frame-geometry";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  cloneCanvasFrameGeometry,
  getCanvasFrameGeometry,
} from "@/pages/design-editor/design-data-geometry-utils";
import type { AlignableRect } from "@/pages/design-editor/layout-operations";
import { computeTidyPositions } from "@/pages/design-editor/layout-operations";
import { overviewSelectionTargetsElement } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  alignSelectionStructuralBlocker,
  type AlignSelectionAvailabilityArgs,
  type CommitNodeStylePatches,
  type MeasureAlignSelection,
  runSharedLayoutMove,
  selectedElementLayerIds,
  selectedLayerNodes,
  toastLayoutMoveRefusal,
} from "./align-selection";

export function tidyUpAvailable(args: AlignSelectionAvailabilityArgs): boolean {
  if (!args.canEditDesign) return false;
  if (
    args.viewMode === "overview" &&
    !overviewSelectionTargetsElement({
      selectedElement: args.selectedElement,
      selectedLayerIds: args.selectedLayerIds,
      fileIds: args.fileIds,
    })
  ) {
    return false;
  }
  const nodes = selectedLayerNodes(
    args.selectedLayerIds,
    args.fileIds,
    args.resolveNodesById(),
  );
  if (
    nodes.length < 2 ||
    nodes.length <
      selectedElementLayerIds(args.selectedLayerIds, args.fileIds).length
  ) {
    return false;
  }
  const measurement = args.measureSelection(nodes);
  if (
    measurement.status !== "measured" ||
    alignSelectionStructuralBlocker(measurement.nodes)
  ) {
    return false;
  }
  const rects = measurement.nodes.map((node) => ({
    id: node.id,
    ...node.rect,
  }));
  const positions = computeTidyPositions(rects);
  return rects.some((rect) => {
    const target = positions.get(rect.id);
    return (
      target !== undefined &&
      (Math.abs(target.x - rect.x) > 0.5 || Math.abs(target.y - rect.y) > 0.5)
    );
  });
}

export interface TidyUpArgs {
  activeFile: DesignFile;
  boardFileId: string | undefined;
  boardFrameGeometry: FrameGeometry | undefined;
  canEditDesign: boolean;
  commitNodePositions: CommitNodeStylePatches;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  getActiveFileSelectedNodeIds: (content: string) => string[];
  getFreshActiveContent: () => string;
  getScreenGroupFootprint: (
    screenId: string,
    geometry: CanvasFrameGeometry,
    breakpointWidthsOverride?: readonly number[],
  ) => { x: number; y: number; width: number; height: number };
  handleGeometryCommit: (
    before: CanvasFrameGeometryById,
    after: CanvasFrameGeometryById,
    options?: { source?: "pointer" | "keyboard" },
  ) => void;
  measureSelection: MeasureAlignSelection;
  overviewScreens: OverviewScreen[];
  overviewSelectedScreenIds: string[];
  files: DesignFile[];
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  t: (key: string) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function runTidyUp({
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
  measureSelection,
  overviewScreens,
  overviewSelectedScreenIds,
  files,
  selectedElement,
  selectedLayerIdsState,
  t,
  viewModeRef,
}: TidyUpArgs) {
  if (!canEditDesign) return;

  if (
    viewModeRef.current === "overview" &&
    !overviewSelectionTargetsElement({
      selectedElement,
      selectedLayerIds: selectedLayerIdsState,
      fileIds: files.map((file) => file.id),
    })
  ) {
    if (overviewSelectedScreenIds.length === 0) return;
    const before = getCanvasFrameGeometry(designDataJsonRef.current);
    const screenRects: AlignableRect[] = [];
    const geometryById = new Map<string, FrameGeometry>();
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
      const footprint = getScreenGroupFootprint(screenId, geometry);
      geometryById.set(screenId, geometry);
      screenRects.push({
        id: screenId,
        x: footprint.x,
        y: footprint.y,
        width: footprint.width,
        height: footprint.height,
      });
    });
    if (screenRects.length === 0) return;
    const positions = computeTidyPositions(screenRects);
    if (positions.size === 0) return;
    const after = cloneCanvasFrameGeometry(before);
    screenRects.forEach((rect) => {
      const position = positions.get(rect.id);
      const geometry = geometryById.get(rect.id);
      if (!position || !geometry) return;
      after[rect.id] = {
        ...geometry,
        x: geometry.x + position.x - rect.x,
        y: geometry.y + position.y - rect.y,
      };
    });
    handleGeometryCommit(before, after);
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
  if (nodeIds.length === 0) return;
  const projection = buildCodeLayerProjection(baseContent, { source });
  const nodesById = new Map(projection.nodes.map((node) => [node.id, node]));
  const selectedNodes = nodeIds
    .map((nodeId) => nodesById.get(nodeId))
    .filter((node): node is CodeLayerNode => Boolean(node));
  if (selectedNodes.length === 0) return;
  runSharedLayoutMove({
    baseContent,
    commitNodePositions,
    measureSelection,
    nodes: selectedNodes,
    source,
    t,
    traceName: "tidy",
    targets: computeTidyPositions,
  });
}
