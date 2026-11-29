import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type { CodeLayerNode, MoveNodeEditIntent } from "@shared/code-layer";
import { applyVisualEdit, buildCodeLayerProjection } from "@shared/code-layer";
import {
  parseSvgShapeTranslate,
  svgShapeTranslateAfterMove,
} from "@shared/svg-shape-offset";
import type { Dispatch, RefObject, SetStateAction } from "react";

import { trace } from "@/components/design/design-trace";
import { getInitialFrameGeometry } from "@/components/design/multi-screen/frame-geometry";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";
import type { ClipboardContentMutationPublication } from "@/lib/clipboard-content-lineage";
import type { SelectedLayerTarget } from "@/pages/design-editor/code-layer-state";
import {
  elementInfoFromCodeLayerNode,
  resolveCodeLayerNodeFromElementInfo,
} from "@/pages/design-editor/code-layer-state";
import {
  runSharedLayoutMove,
  type CommitNodeStylePatches,
  type LayoutMoveRefusal,
  type MeasureAlignSelection,
} from "@/pages/design-editor/commands/align-selection";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  cloneCanvasFrameGeometry,
  getCanvasFrameGeometry,
} from "@/pages/design-editor/design-data-geometry-utils";
import type { DesignEditorPreferences } from "@/pages/design-editor/editor-preferences";
import type { MeasuredAlignNode } from "@/pages/design-editor/layout-operations";
import {
  inlinePxPosition,
  resolveElementNudgeIntent,
  resolveNudgeIntent,
} from "@/pages/design-editor/nudge-intent";
import { overviewSelectionTargetsElement } from "@/pages/design-editor/selection-state";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  dispatchLinkedComponentStructure,
  type ApplyLinkedComponentEdit,
} from "./linked-component-structure";

export interface NudgeSelectionArgs {
  applyLinkedComponentEdit?: ApplyLinkedComponentEdit;
  activeFile: DesignFile;
  applyLocalContentUpdate: (
    nextContent: string,
    options?: {
      refreshPreview?: boolean;
      skipPreview?: boolean;
      forcePreviewFullDocument?: boolean;
      immediateSave?: boolean;
      persist?: boolean;
      recordHistory?: boolean;
      historyBeforeContent?: string;
      updatedAt?: string;
      clipboardMutation?: ClipboardContentMutationPublication;
    },
  ) => void;
  boardFileId: string | undefined;
  boardFrameGeometry: FrameGeometry | undefined;
  canEditDesign: boolean;
  canEditLiveScreen?: boolean;
  isRunningAppSource: boolean;
  commitNodePositions: CommitNodeStylePatches;
  commitVisualStyles: (
    selector: string,
    styles: Record<string, string>,
    options?: {
      runtimeApplied?: boolean;
      elementInfo?: ElementInfo;
      originalStyles?: Record<string, string>;
    },
  ) => void;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  editorPreferences: DesignEditorPreferences;
  files: DesignFile[];
  getActiveFileSelectedNodeIds: (content: string) => string[];
  getFreshActiveContent: () => string;
  handleGeometryCommit: (
    before: CanvasFrameGeometryById,
    after: CanvasFrameGeometryById,
    options?: { source?: "pointer" | "keyboard" },
  ) => void;
  hideSelectionChromeForNudge: () => void;
  measureSelection: MeasureAlignSelection;
  refuseMove: (refusal: LayoutMoveRefusal) => void;
  overviewScreens: OverviewScreen[];
  overviewSelectedScreenIds: string[];
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  selectedLayerTargetsRef: RefObject<SelectedLayerTarget[]>;
  renderedElementInfoByLayerKeyRef: RefObject<Map<string, ElementInfo>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  t: (key: string) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function resolveNudgeTarget(
  selectedElement: ElementInfo | null,
  selectedLayerTargets: readonly SelectedLayerTarget[],
  renderedElementInfoByLayerKey: ReadonlyMap<string, ElementInfo>,
): ElementInfo | null {
  const selectedLayerTarget =
    selectedLayerTargets.find(
      (target) =>
        selectedElement?.sourceLayerIdentity?.screenId === target.fileId &&
        selectedElement.sourceLayerIdentity.nodeId === target.layerId,
    ) ??
    selectedLayerTargets.find(
      (target) =>
        selectedElement?.sourceId === target.layerId ||
        selectedElement?.sourceId === target.node.id,
    ) ??
    selectedLayerTargets[0];
  return (
    (selectedLayerTarget
      ? renderedElementInfoByLayerKey.get(
          `${selectedLayerTarget.fileId}:${selectedLayerTarget.layerId}`,
        )
      : undefined) ??
    (selectedElement?.selector
      ? selectedElement
      : selectedLayerTarget?.elementInfo) ??
    null
  );
}

export function runNudgeSelection(
  {
    applyLinkedComponentEdit,
    activeFile,
    applyLocalContentUpdate,
    boardFileId,
    boardFrameGeometry,
    canEditDesign,
    canEditLiveScreen,
    isRunningAppSource,
    commitNodePositions,
    commitVisualStyles,
    designDataJsonRef,
    editorPreferences,
    files,
    getActiveFileSelectedNodeIds,
    getFreshActiveContent,
    handleGeometryCommit,
    hideSelectionChromeForNudge,
    measureSelection,
    refuseMove,
    overviewScreens,
    overviewSelectedScreenIds,
    selectedElement,
    selectedLayerIdsState,
    selectedLayerTargetsRef,
    renderedElementInfoByLayerKeyRef,
    setSelectedElement,
    setSelectedLayerIdsState,
    t,
    viewModeRef,
  }: NudgeSelectionArgs,
  direction: "up" | "right" | "down" | "left",
  largeStep: boolean,
) {
  trace("structure", "nudge", { direction, largeStep });
  if (!canEditDesign && !canEditLiveScreen) return;
  const nudgeAmounts = editorPreferences.nudge;
  const freeTranslation = resolveNudgeIntent({
    direction,
    largeStep,
    amounts: nudgeAmounts,
  });
  const dx = freeTranslation.kind === "translate" ? freeTranslation.dx : 0;
  const dy = freeTranslation.kind === "translate" ? freeTranslation.dy : 0;

  if (
    viewModeRef.current === "overview" &&
    overviewSelectedScreenIds.length > 0 &&
    canEditDesign &&
    !overviewSelectionTargetsElement({
      selectedElement,
      selectedLayerIds: selectedLayerIdsState,
      fileIds: files.map((file) => file.id),
    })
  ) {
    const before = getCanvasFrameGeometry(designDataJsonRef.current);
    const after = cloneCanvasFrameGeometry(before);
    let changed = false;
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
      const current = { ...fallbackGeometry, ...before[screenId] };
      after[screenId] = {
        ...current,
        x: current.x + dx,
        y: current.y + dy,
      };
      changed = true;
    });
    if (changed) {
      handleGeometryCommit(before, after, { source: "keyboard" });
    }
    return;
  }

  if (!isRunningAppSource) {
    const baseContent = getFreshActiveContent();
    const nodeIds = getActiveFileSelectedNodeIds(baseContent);
    if (nodeIds.length > 1) {
      const source = { kind: "design-file" as const, fileId: activeFile.id };
      const nodesById = new Map(
        buildCodeLayerProjection(baseContent, { source }).nodes.map((node) => [
          node.id,
          node,
        ]),
      );
      const nodes = nodeIds
        .map((nodeId) => nodesById.get(nodeId))
        .filter((node): node is CodeLayerNode => Boolean(node));
      hideSelectionChromeForNudge();
      runSharedLayoutMove({
        baseContent,
        commitNodePositions: (content, patches, patchSource) => {
          const committed = commitNodePositions(content, patches, patchSource);
          multiNudgeWrites = committed.applied
            ? writtenPositions(nodesById, patches)
            : new Map();
          return committed;
        },
        measureSelection: (measuredNodes, options) => {
          const measured = measureSelection(measuredNodes, options);
          if (measured.status !== "measured") return measured;
          return {
            ...measured,
            nodes: measured.nodes.map((node) =>
              continueFromLastNudge(node, nodesById.get(node.id)),
            ),
          };
        },
        nodes,
        source,
        t,
        traceName: "nudge",
        targets: (rects) =>
          new Map(
            rects.map((rect) => [rect.id, { x: rect.x + dx, y: rect.y + dy }]),
          ),
      });
      return;
    }
  }

  const nudgeTarget = resolveNudgeTarget(
    selectedElement,
    selectedLayerTargetsRef.current,
    renderedElementInfoByLayerKeyRef.current,
  );
  if (!nudgeTarget?.selector) return;

  if (nudgeTarget.svgShapeOffset !== undefined) {
    // The render still reports the offset from before a quick previous tap;
    // the source already holds it.
    const sourceNode = !isRunningAppSource
      ? resolveCodeLayerNodeFromElementInfo(
          buildCodeLayerProjection(getFreshActiveContent(), {
            source: { kind: "design-file", fileId: activeFile.id },
          }),
          nudgeTarget,
        )
      : null;
    const authored = sourceNode?.style.translate;
    const offset =
      authored === undefined
        ? nudgeTarget.svgShapeOffset
        : parseSvgShapeTranslate(authored);
    const translate = offset
      ? svgShapeTranslateAfterMove(
          offset,
          nudgeTarget.positionContainingBlockTransform ?? {
            a: 1,
            b: 0,
            c: 0,
            d: 1,
          },
          { dx, dy },
        )
      : null;
    if (!translate) {
      refuseMove("unsupported-position");
      return;
    }
    hideSelectionChromeForNudge();
    commitVisualStyles(
      nudgeTarget.selector,
      { translate },
      { elementInfo: nudgeTarget },
    );
    return;
  }

  if (isRunningAppSource && canEditLiveScreen) {
    hideSelectionChromeForNudge();
    const left = parseFloat(nudgeTarget.computedStyles.left || "0") || 0;
    const top = parseFloat(nudgeTarget.computedStyles.top || "0") || 0;
    commitVisualStyles(
      nudgeTarget.selector,
      {
        position:
          nudgeTarget.computedStyles.position === "static"
            ? "relative"
            : nudgeTarget.computedStyles.position || "relative",
        left: `${Math.round(left + dx)}px`,
        top: `${Math.round(top + dy)}px`,
      },
      { elementInfo: nudgeTarget },
    );
    return;
  }

  const intent = resolveElementNudgeIntent({
    content: activeFile ? getFreshActiveContent() : "",
    source: activeFile
      ? { kind: "design-file", fileId: activeFile.id }
      : undefined,
    selectedElement: nudgeTarget,
    direction,
    largeStep,
    amounts: nudgeAmounts,
  });
  if (intent.kind === "none") return;
  if (intent.kind === "reorder") {
    if (
      activeFile &&
      dispatchLinkedComponentStructure({
        content: intent.content,
        source: { kind: "design-file", fileId: activeFile.id },
        intents: [
          {
            kind: "moveNode",
            target: { nodeId: intent.targetNodeId },
            anchor: { nodeId: intent.anchorNodeId },
            placement: intent.placement,
          },
        ],
        applyLinkedComponentEdit,
      })
    )
      return;
    const patch = applyVisualEdit(
      intent.content,
      {
        kind: "moveNode",
        target: { nodeId: intent.targetNodeId },
        anchor: { nodeId: intent.anchorNodeId },
        placement: intent.placement,
      } satisfies MoveNodeEditIntent,
      {
        ...(activeFile
          ? { source: { kind: "design-file" as const, fileId: activeFile.id } }
          : {}),
      },
    );
    if (patch.result.status !== "applied") return;
    applyLocalContentUpdate(patch.content, { forcePreviewFullDocument: true });
    const movedNode =
      patch.projection.nodes.find(
        (node) =>
          node.id === intent.targetNodeId ||
          node.dataAttributes["data-agent-native-node-id"] ===
            intent.targetNodeId,
      ) ??
      resolveCodeLayerNodeFromElementInfo(patch.projection, selectedElement);
    if (movedNode) {
      setSelectedElement(elementInfoFromCodeLayerNode(movedNode));
      setSelectedLayerIdsState([movedNode.id]);
    }
    return;
  }

  hideSelectionChromeForNudge();
  const rendered = {
    left: parseFloat(nudgeTarget.computedStyles.left || "0") || 0,
    top: parseFloat(nudgeTarget.computedStyles.top || "0") || 0,
  };
  const chain = continuedTranslateNudgeChain(
    nudgeTarget.selector,
    intent.sourcePosition,
    rendered,
  );
  const base = chain?.positions[chain.positions.length - 1] ?? rendered;
  const next = {
    left: Math.round(base.left + intent.dx),
    top: Math.round(base.top + intent.dy),
  };
  commitVisualStyles(nudgeTarget.selector, {
    position:
      nudgeTarget.computedStyles.position === "static"
        ? "relative"
        : nudgeTarget.computedStyles.position || "relative",
    left: `${next.left}px`,
    top: `${next.top}px`,
  });
  translateNudgeChain = {
    selector: nudgeTarget.selector,
    positions:
      chain && !samePosition(rendered, base)
        ? [...chain.positions, next]
        : [rendered, next],
  };
}

interface NudgePosition {
  left: number;
  top: number;
}

interface TranslateNudgeChain {
  selector: string;
  positions: NudgePosition[];
}

const samePosition = (a: NudgePosition, b: NudgePosition) =>
  a.left === b.left && a.top === b.top;

// A nudged layer's rendered position comes back from its iframe after the
// commit, so a quick next tap still reads the position from before the last
// one and would overwrite it. The chain continues from what this command wrote
// only while the source still holds the last tap's position and the render is
// one the chain passed through; any other edit (undo, a drag, a peer, a
// breakpoint-scoped write) breaks that and the next tap reads the render again.
let translateNudgeChain: TranslateNudgeChain | null = null;

function continuedTranslateNudgeChain(
  selector: string,
  sourcePosition: NudgePosition | undefined,
  rendered: NudgePosition,
): TranslateNudgeChain | null {
  const chain = translateNudgeChain;
  const last = chain?.positions[chain.positions.length - 1];
  if (
    !chain ||
    !last ||
    chain.selector !== selector ||
    !sourcePosition ||
    !samePosition(sourcePosition, last)
  ) {
    return null;
  }
  return chain.positions.some((position) => samePosition(position, rendered))
    ? chain
    : null;
}

let multiNudgeWrites = new Map<string, NudgePosition>();

function writtenPositions(
  nodesById: ReadonlyMap<string, CodeLayerNode>,
  patches: ReadonlyMap<string, ReadonlyArray<readonly [string, string]>>,
): Map<string, NudgePosition> {
  const written = new Map<string, NudgePosition>();
  patches.forEach((patch, nodeId) => {
    const style: Partial<Record<string, string>> = {
      ...nodesById.get(nodeId)?.style,
    };
    for (const [property, value] of patch) style[property] = value;
    const position = inlinePxPosition(style);
    if (position) written.set(nodeId, position);
  });
  return written;
}

function continueFromLastNudge(
  node: MeasuredAlignNode,
  sourceNode: CodeLayerNode | undefined,
): MeasuredAlignNode {
  const written = multiNudgeWrites.get(node.id);
  const authored = sourceNode ? inlinePxPosition(sourceNode.style) : undefined;
  const position = sourceNode?.style.position?.trim();
  if (
    node.layout.kind !== "offset" ||
    !written ||
    !authored ||
    !samePosition(written, authored) ||
    (position !== "relative" && position !== "absolute" && position !== "fixed")
  ) {
    return node;
  }
  return {
    ...node,
    layout: { ...node.layout, position, ...authored },
  };
}
