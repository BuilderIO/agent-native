import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import { keepsPixelGrid } from "@shared/canvas-math";
import type { MoveNodeEditIntent } from "@shared/code-layer";
import { applyVisualEdit, buildCodeLayerProjection } from "@shared/code-layer";
import { sourceContentHash } from "@shared/source-workspace";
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
import type {
  CommitNodeStylePatches,
  LayoutMoveRefusal,
  MeasureAlignSelection,
} from "@/pages/design-editor/commands/align-selection";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  cloneCanvasFrameGeometry,
  getCanvasFrameGeometry,
} from "@/pages/design-editor/design-data-geometry-utils";
import type { DesignEditorPreferences } from "@/pages/design-editor/editor-preferences";
import {
  invertLinear,
  offsetStylePatch,
  planSharedMoves,
  type MeasuredAlignNode,
} from "@/pages/design-editor/layout-operations";
import {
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
  activeBreakpointUpperBoundPx?: number | null;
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
  getFreshActiveContent: () => string;
  getActiveFileSelectedNodeIds: (content: string) => string[];
  measureAlignSelection: MeasureAlignSelection;
  commitNodePositions: CommitNodeStylePatches;
  handleGeometryCommit: (
    before: CanvasFrameGeometryById,
    after: CanvasFrameGeometryById,
    options?: { source?: "pointer" | "keyboard" },
  ) => void;
  hideSelectionChromeForNudge: () => void;
  refuseMove: (refusal: LayoutMoveRefusal) => void;
  overviewScreens: OverviewScreen[];
  overviewSelectedScreenIds: string[];
  selectedElement: ElementInfo | null;
  selectedLayerIdsState: string[];
  selectedLayerTargetsRef: RefObject<SelectedLayerTarget[]>;
  renderedElementInfoByLayerKeyRef: RefObject<Map<string, ElementInfo>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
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
    (selectedLayerTargets.length > 0 ? selectedLayerTargets[0] : undefined);
  const selected = selectedElement?.selector ? selectedElement : null;
  if (!selectedLayerTarget) return selected;
  const { fileId, layerId, elementInfo } = selectedLayerTarget;
  const rendered = renderedElementInfoByLayerKey.get(`${fileId}:${layerId}`);
  if (!rendered) return selected ?? elementInfo;
  const flexDirection = elementInfo.parentLayout?.flexDirection;
  if (rendered.parentLayout?.flexDirection || !flexDirection) {
    return rendered;
  }
  const parentDisplay = rendered.parentDisplay ?? elementInfo.parentDisplay;
  return {
    ...rendered,
    ...(parentDisplay !== undefined ? { parentDisplay } : {}),
    parentLayout: { ...rendered.parentLayout, flexDirection },
  };
}

export function runNudgeSelection(
  {
    applyLinkedComponentEdit,
    activeFile,
    activeBreakpointUpperBoundPx,
    applyLocalContentUpdate,
    boardFileId,
    boardFrameGeometry,
    canEditDesign,
    canEditLiveScreen,
    isRunningAppSource,
    commitVisualStyles,
    designDataJsonRef,
    editorPreferences,
    files,
    getFreshActiveContent,
    getActiveFileSelectedNodeIds,
    measureAlignSelection,
    commitNodePositions,
    handleGeometryCommit,
    hideSelectionChromeForNudge,
    refuseMove,
    overviewScreens,
    overviewSelectedScreenIds,
    selectedElement,
    selectedLayerIdsState,
    selectedLayerTargetsRef,
    renderedElementInfoByLayerKeyRef,
    setSelectedElement,
    setSelectedLayerIdsState,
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

  const fileIds = new Set(files.map((file) => file.id));
  const selectedIds = selectedLayerIdsState.filter(
    (id) => !id.startsWith("__") && !fileIds.has(id),
  );
  if (selectedIds.length > 1) {
    if (!canEditDesign || isRunningAppSource) {
      refuseMove("unsupported-position");
      return;
    }
    const content = getFreshActiveContent();
    const source = { kind: "design-file" as const, fileId: activeFile.id };
    const projection = buildCodeLayerProjection(content, { source });
    const ids = getActiveFileSelectedNodeIds(content);
    const nodes = ids.map((id) =>
      projection.nodes.find((node) => node.id === id),
    );
    if (ids.length !== selectedIds.length || nodes.some((node) => !node)) {
      refuseMove("unmeasurable");
      return;
    }
    const measurement = measureAlignSelection(
      nodes.filter((node) => node !== undefined),
      { checkNestedLayers: true },
    );
    if (measurement.status !== "measured") {
      refuseMove("unmeasurable");
      return;
    }
    for (const node of measurement.nodes) {
      if (
        node.selectedAncestorId ||
        node.layout.kind !== "offset" ||
        node.layout.position !== "static"
      )
        continue;
      const target = selectedLayerTargetsRef.current.find(
        (item) => item.node.id === node.id && item.fileId === activeFile.id,
      );
      const info =
        target &&
        (renderedElementInfoByLayerKeyRef.current.get(
          `${target.fileId}:${target.layerId}`,
        ) ??
          target.elementInfo);
      if (
        !info ||
        resolveElementNudgeIntent({
          content,
          source,
          selectedElement: info,
          direction,
          largeStep,
          amounts: nudgeAmounts,
        }).kind !== "translate"
      ) {
        refuseMove("auto-layout-children");
        return;
      }
    }
    const selectionKey = `${activeFile.id}:${activeBreakpointUpperBoundPx ?? "base"}:${[...ids].sort().join("\n")}`;
    if (multiNudgeSelectionKey !== selectionKey) {
      multiNudgeChains.clear();
      multiNudgeScopedSourceHash = undefined;
      multiNudgeSelectionKey = selectionKey;
    }
    const scopedSourceMatches =
      multiNudgeScopedSourceHash !== undefined &&
      multiNudgeScopedSourceHash === sourceContentHash(content);
    const continued = new Map<string, MultiNudgeChain>();
    const measured = measurement.nodes.map((node) => {
      const chain = multiNudgeChains.get(node.id);
      const sourceNode = projection.nodes.find(
        (candidate) => candidate.id === node.id,
      );
      const position = measuredNudgePosition(node);
      if (!chain || !sourceNode || !position) return node;
      const sourceMatches =
        activeBreakpointUpperBoundPx != null
          ? scopedSourceMatches
          : Object.entries(chain.styles).every(
              ([key, value]) => sourceNode.style[key] === value,
            );
      if (
        !sourceMatches ||
        !chain.positions.some((previous) => samePosition(previous, position))
      )
        return node;
      const last = chain.positions.slice(-1).pop();
      if (!last) return node;
      continued.set(node.id, chain);
      if (node.layout.kind === "offset")
        return {
          ...node,
          layout: { ...node.layout, left: last.left, top: last.top },
        };
      if (node.layout.kind === "svg-shape")
        return {
          ...node,
          layout: { ...node.layout, offset: { x: last.left, y: last.top } },
        };
      return node;
    });
    const plan = planSharedMoves(
      measured,
      new Map(ids.map((id) => [id, { dx, dy }])),
    );
    if (plan.status !== "planned") {
      refuseMove(plan.blocker);
      return;
    }
    hideSelectionChromeForNudge();
    const committed = commitNodePositions(content, plan.patches, source);
    if (!committed.applied) {
      refuseMove("commit-failed");
      return;
    }
    multiNudgeScopedSourceHash = committed.scopedSourceHash;
    for (const node of measured) {
      const patch = plan.patches.get(node.id);
      const position = measuredNudgePosition(node);
      if (!patch || !position) continue;
      const previous = continued.get(node.id);
      const styles = Object.fromEntries(patch);
      const translate = styles.translate
        ? parseSvgShapeTranslate(styles.translate)
        : null;
      const next = translate
        ? { left: translate.x, top: translate.y }
        : {
            left: styles.left ? parseFloat(styles.left) : position.left,
            top: styles.top ? parseFloat(styles.top) : position.top,
          };
      const renderedNode = measurement.nodes.find(
        (item) => item.id === node.id,
      );
      const rendered = renderedNode
        ? measuredNudgePosition(renderedNode)
        : null;
      const caughtUp = rendered && samePosition(rendered, position);
      multiNudgeChains.set(node.id, {
        styles: { ...previous?.styles, ...styles },
        positions:
          previous && !caughtUp
            ? [...previous.positions, next]
            : [position, next],
      });
    }
    return;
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

  const liveNudge = isRunningAppSource && canEditLiveScreen;
  const content = liveNudge ? "" : getFreshActiveContent();
  const source = { kind: "design-file" as const, fileId: activeFile.id };
  const projection = content
    ? buildCodeLayerProjection(content, { source })
    : undefined;
  const intent = liveNudge
    ? { kind: "translate" as const, dx, dy }
    : resolveElementNudgeIntent({
        content,
        ...(projection ? { projection } : {}),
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
      const movedElement = elementInfoFromCodeLayerNode(movedNode);
      setSelectedElement({
        ...movedElement,
        ...(nudgeTarget.parentDisplay !== undefined
          ? { parentDisplay: nudgeTarget.parentDisplay }
          : {}),
        ...(nudgeTarget.parentLayout !== undefined
          ? { parentLayout: nudgeTarget.parentLayout }
          : {}),
      });
      setSelectedLayerIdsState([movedNode.id]);
    }
    return;
  }

  const sourceNode =
    projection && resolveCodeLayerNodeFromElementInfo(projection, nudgeTarget);
  const measure = sourceNode ? measureAlignSelection([sourceNode]) : undefined;
  const layout =
    measure?.status === "measured" ? measure.nodes[0]?.layout : undefined;
  const offset = layout?.kind === "offset" ? layout : undefined;
  const transform = nudgeTarget.positionContainingBlockTransform;
  const local = invertLinear(transform ?? { a: 1, b: 0, c: 0, d: 1 }, intent);
  if (!local) {
    refuseMove("unsupported-position");
    return;
  }
  const rendered = {
    left:
      offset?.left ?? (parseFloat(nudgeTarget.computedStyles.left || "0") || 0),
    top:
      offset?.top ?? (parseFloat(nudgeTarget.computedStyles.top || "0") || 0),
  };
  const key = `${activeFile.id}:${nudgeTarget.selector}`;
  const sourceStyles = sourceNode?.style;
  const chain = continuedTranslateNudgeChain(key, sourceStyles, rendered);
  const base = chain?.positions[chain.positions.length - 1] ?? rendered;
  const pixelGrid = keepsPixelGrid(transform);
  const format = (value: number) =>
    `${pixelGrid ? Math.round(value) : Number(value.toFixed(6))}px`;
  const threshold = pixelGrid ? 0.5 : 1e-6;
  const position = nudgeTarget.computedStyles.position;
  const newlyPositioned = position === "static" || !position;
  const styles: Record<string, string> = offset
    ? Object.fromEntries(
        offsetStylePatch({ ...offset, ...base }, local, transform),
      )
    : {
        ...(newlyPositioned ? { position: "relative" } : {}),
        ...(newlyPositioned || Math.abs(local.dx) >= threshold
          ? { left: format(base.left + local.dx) }
          : {}),
        ...(newlyPositioned || Math.abs(local.dy) >= threshold
          ? { top: format(base.top + local.dy) }
          : {}),
      };
  if (Object.keys(styles).length === 0) return;
  hideSelectionChromeForNudge();
  commitVisualStyles(nudgeTarget.selector, styles, {
    elementInfo: nudgeTarget,
  });
  if (sourceStyles) {
    const positionStyles: Partial<Record<string, string>> = styles;
    const { left, top } = positionStyles;
    const next = {
      left: left === undefined ? base.left : parseFloat(left),
      top: top === undefined ? base.top : parseFloat(top),
    };
    translateNudgeChain = {
      key,
      styles: Object.fromEntries(
        ["position", "left", "right", "top", "bottom", "width", "height"].map(
          (property) => [
            property,
            positionStyles[property] ?? sourceStyles[property],
          ],
        ),
      ),
      positions:
        chain && !samePosition(rendered, base)
          ? [...chain.positions, next]
          : [rendered, next],
    };
  }
}

function measuredNudgePosition(node: MeasuredAlignNode): NudgePosition | null {
  if (node.layout.kind === "offset")
    return { left: node.layout.left, top: node.layout.top };
  if (node.layout.kind === "svg-shape")
    return { left: node.layout.offset.x, top: node.layout.offset.y };
  return null;
}

interface MultiNudgeChain {
  styles: Record<string, string>;
  positions: NudgePosition[];
}
let multiNudgeSelectionKey = "";
let multiNudgeScopedSourceHash: string | undefined;
const multiNudgeChains = new Map<string, MultiNudgeChain>();

interface NudgePosition {
  left: number;
  top: number;
}

interface TranslateNudgeChain {
  key: string;
  styles: Partial<Record<string, string>>;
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
  key: string,
  sourceStyles: Partial<Record<string, string>> | undefined,
  rendered: NudgePosition,
): TranslateNudgeChain | null {
  const chain = translateNudgeChain;
  if (
    !chain ||
    chain.key !== key ||
    !sourceStyles ||
    !Object.entries(chain.styles).every(
      ([property, value]) => sourceStyles[property] === value,
    )
  ) {
    return null;
  }
  return chain.positions.some((position) => samePosition(position, rendered))
    ? chain
    : null;
}
