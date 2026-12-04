import { useT } from "@agent-native/core/client/i18n";
import {
  EyeClosedIcon,
  EyeOpenIcon,
  LockClosedIcon,
  LockOpen1Icon,
  MagnifyingGlassIcon,
  PlusIcon,
} from "@radix-ui/react-icons";
import {
  IconArrowUpRight,
  IconArtboard,
  IconCircle,
  IconCode,
  IconComponents,
  IconFile,
  IconFrame,
  IconLayoutColumns,
  IconLayoutGrid,
  IconLayoutRows,
  IconLine,
  IconListTree,
  IconPhoto,
  IconSquare,
  IconSquareDashed,
  IconStar,
  IconTriangle,
  IconTypography,
  IconVectorBezier2,
} from "@tabler/icons-react";
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";

import { LeftPanelSearchField } from "@/components/design/editor/LeftPanelSearchField";
import {
  TREE_GRID_ICON_SLOT_CLASS,
  TREE_GRID_OFFSCREEN_SKIP_CLASS,
  TREE_GRID_ROW_CLASS,
  TreeGridChevron,
  TreeGridLead,
  TreeGridSectionHead,
} from "@/components/design/TreeGridRow";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isFlowDisplay } from "@/pages/design-editor/live-layer-move-layout";

export type LayersPanelNodeType =
  | "file"
  | "screen"
  | "frame"
  | "group"
  | "component"
  | "instance"
  | "section"
  | "shape"
  | "ellipse"
  | "rectangle"
  | "vector"
  | "line"
  | "arrow"
  | "polygon"
  | "star"
  | "text"
  | "image"
  | "code"
  | "element"
  | "board-element"
  | "unknown";

export interface LayersPanelComponent {
  name: string;
  instanceCount: number;
  sampleFileId: string;
  sampleNodeId: string;
}

export interface LayersPanelNode {
  id: string;
  name: string;
  type?: LayersPanelNodeType;
  isComponent?: boolean;
  tagName?: string;
  layout?: {
    display?: string;
    flexDirection?: string;
    alignItems?: string;
    justifyContent?: string;
    isFlexContainer?: boolean;
    isGridContainer?: boolean;
    parentDisplay?: string;
  };
  children?: LayersPanelNode[];
  /** Has layers that are only built once the row is expanded. */
  childrenPending?: boolean;
  detail?: string;
  badge?: string | number;
  hidden?: boolean;
  locked?: boolean;
  selectable?: boolean;
  renamable?: boolean;
  lockable?: boolean;
  hideable?: boolean;
  icon?: ReactNode;
}

export interface LayersPanelScreen extends Omit<
  LayersPanelNode,
  "children" | "type"
> {
  type?: "screen" | "frame";
  layers?: LayersPanelNode[];
}

export interface LayersPanelFile extends Omit<
  LayersPanelNode,
  "children" | "type"
> {
  type?: "file";
  filename?: string;
  fileType?: string;
  screens?: LayersPanelScreen[];
  layers?: LayersPanelNode[];
}

export interface LayersPanelSelectionIntent {
  id: string;
  selectedIds: string[];
  additive: boolean;
  range: boolean;
  source: "keyboard" | "pointer";
}

interface LayersPanelMoveIntent {
  draggedIds: string[];
  targetId: string;
  placement: "before" | "after" | "inside";
  duplicate?: boolean;
}

export interface LayersPanelLabels {
  title: string;
  screens: string;
  components: string;
  resizeScreens: string;
  addScreen: string;
  searchPlaceholder: string;
  empty: string;
  noMatches: string;
  designLayers: string;
  codeLayers: string;
  elementLayers: string;
  collapse: string;
  collapseAll: string;
  expand: string;
  lock: string;
  unlock: string;
  hide: string;
  show: string;
  rename: string;
  clearSearch: string;
}

export interface LayersPanelProps {
  screens?: LayersPanelFile[];
  activeScreenId?: string;
  screenOverviewActive?: boolean;
  files?: LayersPanelFile[];
  layers?: LayersPanelNode[];
  codeLayers?: LayersPanelNode[];
  elementLayers?: LayersPanelNode[];
  selectedIds: readonly string[];
  expandedIds: readonly string[];
  searchQuery: string;
  className?: string;
  footer?: ReactNode;
  labels?: Partial<LayersPanelLabels>;
  onSearchQueryChange: (query: string) => void;
  onScreenSelect?: (id: string) => void;
  components?: readonly LayersPanelComponent[];
  componentsLoading?: boolean;
  onComponentsExpandedChange?: (expanded: boolean) => void;
  onComponentSelect?: (component: LayersPanelComponent) => void;
  onAddScreen?: () => void;
  onExpandedIdsChange: (ids: string[]) => void;
  onSelectionChange: (
    ids: string[],
    intent: LayersPanelSelectionIntent,
  ) => void;
  onRename?: (id: string, name: string) => void;
  onToggleLocked?: (id: string, locked: boolean) => void;
  onToggleHidden?: (id: string, hidden: boolean) => void;
  onHoverLayer?: (id: string) => void;
  onLeaveLayer?: (id: string) => void;
  onMoveLayer?: (intent: LayersPanelMoveIntent) => void;
  canMoveLayer?: (intent: LayersPanelMoveIntent) => boolean;
  boardElements?: LayersPanelNode[];
  hoveredLayerId?: string | null;
  /** Opens the canvas context menu after the row's layer is selected. */
  onOpenContextMenu?: (point: { clientX: number; clientY: number }) => void;
}

export interface LayersPanelHandle {
  beginRename: (layerId: string) => boolean;
  focusSearch: () => void;
  canFocusRow: (layerId: string) => boolean;
  focusRow: (layerId: string) => void;
}

export interface FlatLayerRow {
  node: LayersPanelNode;
  rowKey: string;
  depth: number;
  positionInSet: number;
  setSize: number;
  ancestorIds: string[];
  hasChildren: boolean;
  canAcceptChildren: boolean;
  siblingsInLayoutOrder: boolean;
}

const CONTAINER_TYPES = new Set<LayersPanelNodeType | undefined>([
  "file",
  "screen",
  "frame",
  "group",
  "section",
  "component",
  "instance",
  "code",
  "element",
]);

const SECTION_CODE_ID = "__design_layers_code__";
const SECTION_ELEMENT_ID = "__design_layers_elements__";

const ROW_WINDOW_MIN_ROWS = 300;
const ROW_WINDOW_OVERSCAN = 12;
const ROW_WINDOW_BUCKET = 6;

export function mountedLayerRowSegments(
  rowCount: number,
  viewport: { firstRow: number; visibleCount: number; rowHeight: number },
  pinnedIndices: readonly number[],
): { start: number; end: number }[] {
  if (
    rowCount <= ROW_WINDOW_MIN_ROWS ||
    viewport.rowHeight <= 0 ||
    viewport.visibleCount <= 0
  )
    return rowCount > 0 ? [{ start: 0, end: rowCount }] : [];
  const segments = [
    {
      start: Math.max(0, viewport.firstRow - ROW_WINDOW_OVERSCAN),
      end: Math.min(
        rowCount,
        viewport.firstRow + viewport.visibleCount + ROW_WINDOW_OVERSCAN,
      ),
    },
    ...pinnedIndices.map((index) => ({ start: index, end: index + 1 })),
  ].sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const segment of segments) {
    if (segment.end <= segment.start) continue;
    const last = merged.length > 0 ? merged[merged.length - 1] : undefined;
    if (last !== undefined && segment.start <= last.end)
      last.end = Math.max(last.end, segment.end);
    else merged.push({ ...segment });
  }
  return merged;
}

let activeDragState: { sourceId: string; draggedIds: string[] } | null = null;
let activeDropIntent: LayersPanelMoveIntent | null = null;

function canUseActiveDragStateForDrop(
  dragState: { sourceId: string; draggedIds: string[] } | null,
  dropIntent: LayersPanelMoveIntent | null,
  targetId: string,
): boolean {
  return Boolean(
    dragState &&
    dragState.sourceId !== targetId &&
    dragState.draggedIds.includes(dragState.sourceId) &&
    dropIntent?.targetId === targetId,
  );
}

export { canUseActiveDragStateForDrop };
export type { LayersPanelMoveIntent };

let activeIconToggleDrag: {
  kind: "hidden" | "locked";
  value: boolean;
  row: HTMLElement;
  appliedIds: Set<string>;
  clear: () => void;
} | null = null;

function clearIconToggleDrag(row?: HTMLElement | null): void {
  const drag = activeIconToggleDrag;
  if (!drag || (row !== undefined && drag.row !== row)) return;

  activeIconToggleDrag = null;
  drag.row.draggable = drag.row.dataset.layerRowDraggable === "true";
  window.removeEventListener("mouseup", drag.clear, true);
  window.removeEventListener("pointerup", drag.clear, true);
  window.removeEventListener("pointercancel", drag.clear, true);
  window.removeEventListener("lostpointercapture", drag.clear, true);
  window.removeEventListener("blur", drag.clear, true);
}

function beginIconToggleDrag(
  kind: "hidden" | "locked",
  value: boolean,
  nodeId: string,
  button: HTMLButtonElement,
): void {
  const row = button.closest<HTMLElement>('[role="treeitem"]');
  if (!row) return;

  clearIconToggleDrag();
  row.draggable = false;
  const clear = () => clearIconToggleDrag(row);
  activeIconToggleDrag = {
    kind,
    value,
    row,
    appliedIds: new Set([nodeId]),
    clear,
  };
  window.addEventListener("mouseup", clear, true);
  window.addEventListener("pointerup", clear, true);
  window.addEventListener("pointercancel", clear, true);
  window.addEventListener("lostpointercapture", clear, true);
  window.addEventListener("blur", clear, true);
}

function defaultLabels(t: ReturnType<typeof useT>): LayersPanelLabels {
  return {
    title: t("layersPanel.title"),
    screens: t("layersPanel.screens"),
    components: t("layersPanel.components"),
    resizeScreens: t("layersPanel.resizeScreens"),
    addScreen: t("layersPanel.addScreen"),
    searchPlaceholder: t("layersPanel.searchPlaceholder"),
    empty: t("layersPanel.empty"),
    noMatches: t("layersPanel.noMatches"),
    designLayers: t("layersPanel.designLayers"),
    codeLayers: t("layersPanel.codeLayers"),
    elementLayers: t("layersPanel.elementLayers"),
    collapse: t("layersPanel.collapse"),
    collapseAll: t("layersPanel.collapseAll"),
    expand: t("layersPanel.expand"),
    lock: t("layersPanel.lock"),
    unlock: t("layersPanel.unlock"),
    hide: t("layersPanel.hide"),
    show: t("layersPanel.show"),
    rename: t("layersPanel.rename"),
    clearSearch: t("layersPanel.clearSearch"),
  };
}

function mergeLabels(
  labels: LayersPanelProps["labels"],
  t: ReturnType<typeof useT>,
): LayersPanelLabels {
  return { ...defaultLabels(t), ...labels };
}

// Memoized rows skip rendering only while their node keeps its identity.
const fileNodeByFile = new WeakMap<LayersPanelFile, LayersPanelNode>();

function asFileNode(file: LayersPanelFile): LayersPanelNode {
  const cached = fileNodeByFile.get(file);
  if (cached) return cached;
  const node = buildFileNode(file);
  fileNodeByFile.set(file, node);
  return node;
}

function buildFileNode(file: LayersPanelFile): LayersPanelNode {
  const screens = file.screens?.map(asScreenNode) ?? [];
  return {
    ...file,
    type: "file",
    name: file.name || file.filename || "Untitled file",
    detail: file.detail ?? file.fileType,
    children: [...screens, ...(file.layers ?? [])],
  };
}

function asScreenNode(screen: LayersPanelScreen): LayersPanelNode {
  return {
    ...screen,
    type: screen.type ?? "screen",
    children: screen.layers ?? [],
  };
}

function sectionNode(
  id: string,
  name: string,
  children: LayersPanelNode[] | undefined,
): LayersPanelNode | null {
  if (!children?.length) return null;
  return {
    id,
    name,
    type: "section",
    selectable: false,
    renamable: false,
    lockable: false,
    hideable: false,
    children,
  };
}

function buildRootNodes({
  files,
  layers,
  codeLayers,
  elementLayers,
  boardElements,
  labels,
}: Pick<
  LayersPanelProps,
  "files" | "layers" | "codeLayers" | "elementLayers" | "boardElements"
> & {
  labels: LayersPanelLabels;
}) {
  const roots: LayersPanelNode[] = [
    ...(boardElements ?? []),
    ...(files?.map(asFileNode) ?? []),
    ...(layers ?? []),
  ];
  const codeSection = sectionNode(
    SECTION_CODE_ID,
    labels.codeLayers,
    codeLayers,
  );
  const elementSection = sectionNode(
    SECTION_ELEMENT_ID,
    labels.elementLayers,
    elementLayers,
  );

  if (codeSection) roots.push(codeSection);
  if (elementSection) roots.push(elementSection);
  return roots;
}

function nodeMatches(node: LayersPanelNode, query: string) {
  if (!query) return true;
  const haystack = [node.name, node.detail, node.type, node.badge]
    .filter((value) => value !== null && value !== undefined)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function filterNode(
  node: LayersPanelNode,
  query: string,
): LayersPanelNode | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return node;

  const children = node.children
    ?.map((child) => filterNode(child, normalized))
    .filter((child): child is LayersPanelNode => Boolean(child));

  if (nodeMatches(node, normalized) || children?.length) {
    return { ...node, children };
  }
  return null;
}

// As in Figma: auto-layout children list in layout order, everything else
// lists topmost (last DOM child) first.
function siblingsListInLayoutOrder(siblings: readonly LayersPanelNode[]) {
  return (
    siblings.length > 0 &&
    siblings.every((node) => isFlowDisplay(node.layout?.parentDisplay))
  );
}

function childrenListInLayoutOrder(node: LayersPanelNode): boolean {
  return (
    Boolean(node.layout?.isFlexContainer || node.layout?.isGridContainer) ||
    siblingsListInLayoutOrder(node.children ?? [])
  );
}

export function flattenRows(
  nodes: LayersPanelNode[],
  expandedIds: ReadonlySet<string>,
  forceExpanded: boolean,
  depth = 0,
  parentKey = "root",
  ancestorIds: string[] = [],
  rows: FlatLayerRow[] = [],
  siblingsInLayoutOrder = siblingsListInLayoutOrder(nodes),
) {
  const displayOrder = siblingsInLayoutOrder ? nodes : [...nodes].reverse();
  const siblingCounts = new Map<string, number>();
  for (const node of nodes) {
    siblingCounts.set(node.id, (siblingCounts.get(node.id) ?? 0) + 1);
  }
  const duplicateSiblingIndexes = new Map<string, number>();
  displayOrder.forEach((node, siblingIndex) => {
    const children = node.children ?? [];
    const hasChildren = children.length > 0 || node.childrenPending === true;
    const canAcceptChildren = CONTAINER_TYPES.has(node.type);
    const duplicateIndex =
      siblingCounts.get(node.id) === 1
        ? null
        : (duplicateSiblingIndexes.get(node.id) ?? 0) + 1;
    if (duplicateIndex !== null) {
      duplicateSiblingIndexes.set(node.id, duplicateIndex);
    }
    const rowKey = `${parentKey}/${node.id}${duplicateIndex ? `#${duplicateIndex}` : ""}`;
    rows.push({
      node,
      rowKey,
      depth,
      positionInSet: siblingIndex + 1,
      setSize: displayOrder.length,
      ancestorIds,
      hasChildren,
      canAcceptChildren,
      siblingsInLayoutOrder,
    });
    if (hasChildren && (forceExpanded || expandedIds.has(node.id))) {
      flattenRows(
        children,
        expandedIds,
        forceExpanded,
        depth + 1,
        rowKey,
        [...ancestorIds, node.id],
        rows,
        childrenListInLayoutOrder(node),
      );
    }
  });
  return rows;
}

/** Keeps each unchanged row object so memoized rows skip rendering. */
export function reuseUnchangedRows(
  previous: ReadonlyMap<string, FlatLayerRow>,
  rows: FlatLayerRow[],
): FlatLayerRow[] {
  // The row key encodes the ancestor path, so equal keys mean equal ancestorIds and depth.
  return rows.map((row) => {
    const prior = previous.get(row.rowKey);
    return prior &&
      prior.node === row.node &&
      prior.positionInSet === row.positionInSet &&
      prior.setSize === row.setSize &&
      prior.hasChildren === row.hasChildren &&
      prior.canAcceptChildren === row.canAcceptChildren &&
      prior.siblingsInLayoutOrder === row.siblingsInLayoutOrder
      ? prior
      : row;
  });
}

export function mapPanelPlacementToDomPlacement(
  placement: LayersPanelMoveIntent["placement"],
): LayersPanelMoveIntent["placement"] {
  if (placement === "before") return "after";
  if (placement === "after") return "before";
  return "inside";
}

export function mapPanelMoveIntentToDomIntent(
  intent: LayersPanelMoveIntent,
  targetRow: Pick<FlatLayerRow, "node" | "siblingsInLayoutOrder">,
): LayersPanelMoveIntent {
  const receiverInLayoutOrder =
    intent.placement === "inside"
      ? childrenListInLayoutOrder(targetRow.node)
      : targetRow.siblingsInLayoutOrder;
  if (receiverInLayoutOrder) return intent;
  return {
    ...intent,
    draggedIds: [...intent.draggedIds].reverse(),
    placement: mapPanelPlacementToDomPlacement(intent.placement),
  };
}

function nextExpandedIds(
  ids: readonly string[],
  nodeId: string,
  expanded: boolean,
) {
  const next = new Set(ids);
  if (expanded) {
    next.add(nodeId);
  } else {
    next.delete(nodeId);
  }
  return Array.from(next);
}

export function collectDescendantContainerIds(node: LayersPanelNode): string[] {
  const ids: string[] = [];
  function visit(current: LayersPanelNode) {
    const children = current.children ?? [];
    if (children.length === 0) return;
    ids.push(current.id);
    children.forEach(visit);
  }
  visit(node);
  return ids;
}

export function nextExpandedIdsForSubtree(
  ids: readonly string[],
  node: LayersPanelNode,
  expanded: boolean,
): string[] {
  const subtreeIds = collectDescendantContainerIds(node);
  const next = new Set(ids);
  subtreeIds.forEach((id) => {
    if (expanded) {
      next.add(id);
    } else {
      next.delete(id);
    }
  });
  return Array.from(next);
}

export function nextAutoExpandedIds(args: {
  selectedAncestorIds: readonly string[];
  expandedIds: readonly string[];
}): string[] | null {
  if (args.selectedAncestorIds.length === 0) return null;
  const next = new Set(args.expandedIds);
  let changed = false;
  args.selectedAncestorIds.forEach((id) => {
    if (!next.has(id)) {
      next.add(id);
      changed = true;
    }
  });
  return changed ? Array.from(next) : null;
}

type LayerSubtreeIndex = {
  ids: string[];
  parentIndexes: number[];
  indexesById: Map<string, number[]>;
};

// Keyed by each root's children: file and screen wrappers are rebuilt every
// render, but the layer nodes under them keep identity for untouched screens.
const layerSubtreeIndexCache = new WeakMap<
  LayersPanelNode,
  LayerSubtreeIndex
>();

function layerSubtreeIndex(subtree: LayersPanelNode): LayerSubtreeIndex {
  const cached = layerSubtreeIndexCache.get(subtree);
  if (cached) return cached;
  const ids: string[] = [];
  const parentIndexes: number[] = [];
  const indexesById = new Map<string, number[]>();

  function visit(node: LayersPanelNode): number {
    const childIndexes = (node.children ?? []).map(visit);
    const index = ids.push(node.id) - 1;
    parentIndexes.push(-1);
    childIndexes.forEach((childIndex) => {
      parentIndexes[childIndex] = index;
    });
    const sameIdIndexes = indexesById.get(node.id);
    if (sameIdIndexes) {
      sameIdIndexes.push(index);
    } else {
      indexesById.set(node.id, [index]);
    }
    return index;
  }

  visit(subtree);
  const built = { ids, parentIndexes, indexesById };
  layerSubtreeIndexCache.set(subtree, built);
  return built;
}

export function collectAncestorIds(
  nodes: LayersPanelNode[],
  targetIds: ReadonlySet<string>,
): string[] {
  if (targetIds.size === 0) return [];
  const targets = [...targetIds];
  const ancestors = new Set<string>();

  nodes.forEach((root) => {
    root.children?.forEach((child) => {
      const { ids, parentIndexes, indexesById } = layerSubtreeIndex(child);
      const hits = targets
        .flatMap((id) => indexesById.get(id) ?? [])
        .sort((a, b) => a - b);
      hits.forEach((hit) => {
        const path: string[] = [];
        for (let i = parentIndexes[hit]; i !== -1; i = parentIndexes[i]) {
          path.push(ids[i]);
        }
        ancestors.add(root.id);
        path.reverse().forEach((id) => ancestors.add(id));
      });
    });
  });
  return Array.from(ancestors);
}

export function buildAncestorIdMap(
  nodes: LayersPanelNode[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();

  function visit(node: LayersPanelNode, ancestorIds: string[]) {
    map.set(node.id, ancestorIds);
    const children = node.children ?? [];
    children.forEach((child) => visit(child, [...ancestorIds, node.id]));
  }

  nodes.forEach((node) => visit(node, []));
  return map;
}

export function findNodeWithAncestors(
  nodes: LayersPanelNode[],
  targetId: string,
): { node: LayersPanelNode; ancestorIds: string[] } | null {
  function visit(
    node: LayersPanelNode,
    ancestorIds: string[],
  ): { node: LayersPanelNode; ancestorIds: string[] } | null {
    if (node.id === targetId) return { node, ancestorIds };
    const children = node.children ?? [];
    for (const child of children) {
      const found = visit(child, [...ancestorIds, node.id]);
      if (found) return found;
    }
    return null;
  }

  for (const node of nodes) {
    const found = visit(node, []);
    if (found) return found;
  }
  return null;
}

export function getLayerSelectionAnchorFromExternalSelection(args: {
  selectedIds: readonly string[];
  selectableVisibleIds: readonly string[];
}): string | null {
  const selectableVisibleIdSet = new Set(args.selectableVisibleIds);
  return (
    [...args.selectedIds]
      .reverse()
      .find((id) => selectableVisibleIdSet.has(id)) ?? null
  );
}

export function getTreeOrderedLayerIds(
  ids: readonly string[],
  visibleRows: readonly FlatLayerRow[],
): string[] {
  const idSet = new Set(ids.filter((id) => id && !id.startsWith("__")));
  const orderedIds = visibleRows
    .map((row) => row.node.id)
    .filter((id) => idSet.has(id));
  const orderedIdSet = new Set(orderedIds);
  return [
    ...orderedIds,
    ...ids.filter((id) => id && !id.startsWith("__") && !orderedIdSet.has(id)),
  ];
}

export function dropDescendantsOfSelectedAncestors(
  ids: readonly string[],
  visibleRows: readonly FlatLayerRow[],
): string[] {
  const idSet = new Set(ids);
  const ancestorIdsById = new Map(
    visibleRows.map((row) => [row.node.id, row.ancestorIds] as const),
  );
  return ids.filter((id) => {
    const ancestorIds = ancestorIdsById.get(id);
    return !ancestorIds?.some((ancestorId) => idSet.has(ancestorId));
  });
}

export function computeLayerMultiSelectIds(args: {
  id: string;
  additive: boolean;
  range: boolean;
  currentSelectedIds: readonly string[];
  anchor: string | null;
  selectableVisibleIds: readonly string[];
  visibleRows: readonly FlatLayerRow[];
  anchorFallbackSelectedIds?: readonly string[];
}): { nextIds: string[]; nextAnchor: string | null } {
  const {
    id,
    additive,
    range,
    currentSelectedIds,
    anchor,
    selectableVisibleIds,
    visibleRows,
    anchorFallbackSelectedIds = currentSelectedIds,
  } = args;
  const currentSelectedIdSet = new Set(currentSelectedIds);
  let nextIds: string[];
  let nextAnchor = range && anchor ? anchor : id;
  if (range && anchor) {
    let effectiveAnchor = anchor;
    if (selectableVisibleIds.indexOf(effectiveAnchor) < 0) {
      const fallback = [...anchorFallbackSelectedIds]
        .reverse()
        .find((sid) => selectableVisibleIds.includes(sid));
      if (fallback) {
        effectiveAnchor = fallback;
        nextAnchor = fallback;
      }
    }
    const from = selectableVisibleIds.indexOf(effectiveAnchor);
    const to = selectableVisibleIds.indexOf(id);
    if (from >= 0 && to >= 0) {
      const [start, end] = from < to ? [from, to] : [to, from];
      const rangeIds = selectableVisibleIds.slice(start, end + 1);
      const merged = additive
        ? Array.from(new Set([...currentSelectedIds, ...rangeIds]))
        : rangeIds;
      nextIds = dropDescendantsOfSelectedAncestors(merged, visibleRows);
    } else {
      nextIds = additive
        ? Array.from(new Set([...currentSelectedIds, id]))
        : [id];
      nextAnchor = id;
    }
  } else if (additive) {
    nextIds = currentSelectedIdSet.has(id)
      ? currentSelectedIds.filter((selectedId) => selectedId !== id)
      : [...currentSelectedIds, id];
  } else {
    nextIds = [id];
  }
  return { nextIds, nextAnchor };
}

export function getDraggedLayerIdsForRows(args: {
  selectedIds: readonly string[];
  nodeId: string;
  visibleRows: readonly FlatLayerRow[];
  ancestorIdMap?: ReadonlyMap<string, string[]>;
  nodeById?: ReadonlyMap<string, LayersPanelNode>;
}): string[] {
  const rawDraggedIds = args.selectedIds.includes(args.nodeId)
    ? getTreeOrderedLayerIds(args.selectedIds, args.visibleRows)
    : [args.nodeId];
  const movableDraggedIds = rawDraggedIds.filter(
    (id) => args.nodeById?.get(id)?.locked !== true,
  );
  const draggedIdSet = new Set(movableDraggedIds);
  return movableDraggedIds.filter((id) => {
    const ancestorIds =
      args.ancestorIdMap?.get(id) ??
      args.visibleRows.find((row) => row.node.id === id)?.ancestorIds;
    return !ancestorIds?.some((ancestorId) => draggedIdSet.has(ancestorId));
  });
}

export function buildLayerNodeMap(
  nodes: readonly LayersPanelNode[],
): Map<string, LayersPanelNode> {
  const map = new Map<string, LayersPanelNode>();
  const visit = (node: LayersPanelNode) => {
    map.set(node.id, node);
    node.children?.forEach(visit);
  };
  nodes.forEach(visit);
  return map;
}

export function shouldResyncLayerSelectionAnchor(args: {
  selectionSignature: string;
  lastPanelSelectionSignature: string;
  currentAnchor: string | null;
  selectableVisibleIds: readonly string[];
}) {
  const anchorStillVisible =
    args.currentAnchor !== null &&
    args.selectableVisibleIds.includes(args.currentAnchor);
  return (
    args.selectionSignature !== args.lastPanelSelectionSignature ||
    !anchorStillVisible
  );
}

function layerCanShowBadge(node: LayersPanelNode) {
  return (
    node.type === "file" ||
    node.type === "screen" ||
    (node.type === "frame" && node.id.startsWith("__"))
  );
}

// autoFocus would scroll the Layers tree to the input.
function focusRenameInput(input: HTMLInputElement | null) {
  input?.focus({ preventScroll: true });
}

function clampScreenSectionHeight(nextHeight: number, panelHeight: number) {
  const maxHeight = panelHeight > 0 ? panelHeight * 0.3 : nextHeight;
  const minHeight = Math.min(96, maxHeight);
  return Math.min(maxHeight, Math.max(minHeight, nextHeight));
}

function LayersPanelImpl(
  {
    screens,
    activeScreenId,
    screenOverviewActive = false,
    files,
    layers,
    codeLayers,
    elementLayers,
    selectedIds,
    expandedIds,
    searchQuery,
    className,
    footer,
    labels: labelsProp,
    onSearchQueryChange,
    onScreenSelect,
    components,
    componentsLoading,
    onComponentsExpandedChange,
    onComponentSelect,
    onAddScreen,
    onExpandedIdsChange,
    onSelectionChange,
    onRename,
    onToggleLocked,
    onToggleHidden,
    onHoverLayer,
    onLeaveLayer,
    onMoveLayer,
    canMoveLayer,
    boardElements,
    hoveredLayerId,
    onOpenContextMenu,
  }: LayersPanelProps,
  ref: Ref<LayersPanelHandle>,
) {
  const t = useT();
  const labels = useMemo(() => mergeLabels(labelsProp, t), [labelsProp, t]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedIdsRef = useRef<readonly string[]>(selectedIds);
  const visibleRowsRef = useRef<FlatLayerRow[]>([]);
  const rootsRef = useRef<LayersPanelNode[]>([]);
  const expandedIdsRef = useRef<readonly string[]>(expandedIds);
  expandedIdsRef.current = expandedIds;
  const lastPanelSelectionSignatureRef = useRef(selectedIds.join("\0"));
  const expandedIdSet = useMemo(() => new Set(expandedIds), [expandedIds]);
  const lastSelectionAnchorRef = useRef<string | null>(selectedIds[0] ?? null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const layersPanelRef = useRef<HTMLElement>(null);
  const screenSectionRef = useRef<HTMLDivElement>(null);
  const screenResizeRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
  } | null>(null);
  const [screenSectionHeight, setScreenSectionHeight] = useState<number | null>(
    null,
  );
  const rowElementRefs = useRef(new Map<string, HTMLDivElement>());
  const screenRowRefs = useRef(new Map<string, HTMLButtonElement>());
  const [screenResizeMetrics, setScreenResizeMetrics] = useState({
    min: 0,
    max: 0,
    now: 0,
  });
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rowsTreeRef = useRef<HTMLDivElement>(null);
  const [rowViewport, setRowViewport] = useState({
    firstRow: 0,
    visibleCount: 0,
    rowHeight: 0,
  });
  const autoScrollFrameRef = useRef<number | null>(null);
  const autoScrollSpeedRef = useRef(0);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const renameOriginalNameRef = useRef<string>("");
  const [dropIndicator, setDropIndicator] =
    useState<LayersPanelMoveIntent | null>(null);
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const [screensExpanded, setScreensExpanded] = useState(true);
  const [componentsExpanded, setComponentsExpanded] = useState(false);
  const [layersExpanded, setLayersExpanded] = useState(true);

  const roots = useMemo(
    () =>
      buildRootNodes({
        files,
        layers,
        codeLayers,
        elementLayers,
        boardElements,
        labels,
      }),
    [boardElements, codeLayers, elementLayers, files, labels, layers],
  );

  const previousRowsRef = useRef(new Map<string, FlatLayerRow>());
  const visibleRows = useMemo(() => {
    const filtered = roots
      .map((node) => filterNode(node, searchQuery))
      .filter((node): node is LayersPanelNode => Boolean(node));
    const rows = reuseUnchangedRows(
      previousRowsRef.current,
      flattenRows(filtered, expandedIdSet, Boolean(searchQuery.trim())),
    );
    previousRowsRef.current = new Map(rows.map((row) => [row.rowKey, row]));
    return rows;
  }, [expandedIdSet, roots, searchQuery]);

  const selectedAncestorIds = useMemo(
    () => collectAncestorIds(roots, selectedIdSet),
    [roots, selectedIdSet],
  );

  const selectableVisibleIds = useMemo(
    () =>
      visibleRows
        .map(({ node }) => node)
        .filter((node) => node.selectable !== false)
        .map((node) => node.id),
    [visibleRows],
  );
  const selectableVisibleIdsRef = useRef(selectableVisibleIds);
  const onSelectionChangeRef = useRef(onSelectionChange);
  selectableVisibleIdsRef.current = selectableVisibleIds;
  onSelectionChangeRef.current = onSelectionChange;

  visibleRowsRef.current = visibleRows;
  rootsRef.current = roots;

  useLayoutEffect(() => {
    selectedIdsRef.current = selectedIds;
    const signature = selectedIds.join("\0");
    if (
      !shouldResyncLayerSelectionAnchor({
        selectionSignature: signature,
        lastPanelSelectionSignature: lastPanelSelectionSignatureRef.current,
        currentAnchor: lastSelectionAnchorRef.current,
        selectableVisibleIds,
      })
    ) {
      return;
    }
    lastPanelSelectionSignatureRef.current = signature;
    lastSelectionAnchorRef.current =
      getLayerSelectionAnchorFromExternalSelection({
        selectedIds,
        selectableVisibleIds,
      });
  }, [selectableVisibleIds, selectedIds]);

  const lastAutoExpandedSelectionRef = useRef<string | null>(null);
  useEffect(() => {
    const signature = selectedIds.join("\0");
    if (lastAutoExpandedSelectionRef.current === signature) return;
    lastAutoExpandedSelectionRef.current = signature;
    const nextExpanded = nextAutoExpandedIds({
      selectedAncestorIds,
      expandedIds: expandedIdsRef.current,
    });
    if (nextExpanded) onExpandedIdsChange(nextExpanded);
    // Intentionally NOT depending on expandedIds: this effect must only react
    // to selection changes (selectedIds / selectedAncestorIds), and reads the
    // current expanded set from expandedIdsRef so a collapse doesn't retrigger it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onExpandedIdsChange, selectedAncestorIds, selectedIds]);

  const selectedScrollId = selectedIds[selectedIds.length - 1] ?? null;
  const selectedScrollRowKey = useMemo(() => {
    if (!selectedScrollId) return null;
    return (
      visibleRows.find((row) => row.node.id === selectedScrollId)?.rowKey ??
      null
    );
  }, [selectedScrollId, visibleRows]);

  useEffect(() => {
    if (!selectedScrollRowKey) return;
    const frame = window.requestAnimationFrame(() =>
      scrollRowIntoViewRef.current(selectedScrollRowKey),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [selectedScrollRowKey]);

  const rowsTreeOffset = useCallback(() => {
    const container = scrollContainerRef.current;
    const tree = rowsTreeRef.current;
    if (!container || !tree) return 0;
    return (
      tree.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop
    );
  }, []);

  const measureRowViewport = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const firstRowElement = rowElementRefs.current.values().next().value as
      | HTMLDivElement
      | undefined;
    const rowHeight = firstRowElement?.offsetHeight ?? 0;
    const height = container.clientHeight;
    const next =
      rowHeight > 0 && height > 0
        ? {
            firstRow:
              Math.floor(
                Math.max(0, container.scrollTop - rowsTreeOffset()) /
                  rowHeight /
                  ROW_WINDOW_BUCKET,
              ) * ROW_WINDOW_BUCKET,
            visibleCount: Math.ceil(height / rowHeight),
            rowHeight,
          }
        : { firstRow: 0, visibleCount: 0, rowHeight: 0 };
    setRowViewport((current) =>
      current.firstRow === next.firstRow &&
      current.visibleCount === next.visibleCount &&
      current.rowHeight === next.rowHeight
        ? current
        : next,
    );
  }, [rowsTreeOffset]);

  useLayoutEffect(() => {
    measureRowViewport();
    const container = scrollContainerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measureRowViewport);
    observer.observe(container);
    return () => observer.disconnect();
  }, [layersExpanded, measureRowViewport, visibleRows.length]);

  const scrollRowIntoView = useCallback(
    (rowKey: string) => {
      const element = rowElementRefs.current.get(rowKey);
      if (element) {
        element
          .querySelector<HTMLElement>("[data-layer-row-icon]")
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      const container = scrollContainerRef.current;
      const index = visibleRowsRef.current.findIndex(
        (row) => row.rowKey === rowKey,
      );
      if (!container || index < 0 || rowViewport.rowHeight <= 0) return;
      const top = rowsTreeOffset() + index * rowViewport.rowHeight;
      const bottom = top + rowViewport.rowHeight;
      if (top < container.scrollTop) container.scrollTop = top;
      else if (bottom > container.scrollTop + container.clientHeight)
        container.scrollTop = bottom - container.clientHeight;
    },
    [rowViewport.rowHeight, rowsTreeOffset],
  );

  const scrollRowIntoViewRef = useRef(scrollRowIntoView);
  scrollRowIntoViewRef.current = scrollRowIntoView;

  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;
  const selectNode = useCallback(
    (
      id: string,
      options: {
        additive: boolean;
        range: boolean;
        source: "keyboard" | "pointer";
      },
    ) => {
      // A search filter only hides selected rows; a collapsed group drops them.
      const shownIds = new Set(
        visibleRowsRef.current.map((row) => row.node.id),
      );
      const keptIds = searchQueryRef.current.trim()
        ? selectedIdsRef.current
        : selectedIdsRef.current.filter((selected) => shownIds.has(selected));
      const { nextIds, nextAnchor } = computeLayerMultiSelectIds({
        id,
        additive: options.additive,
        range: options.range,
        currentSelectedIds: getTreeOrderedLayerIds(
          keptIds,
          visibleRowsRef.current,
        ),
        anchor: lastSelectionAnchorRef.current,
        selectableVisibleIds: selectableVisibleIdsRef.current,
        visibleRows: visibleRowsRef.current,
        anchorFallbackSelectedIds: selectedIdsRef.current,
      });
      lastSelectionAnchorRef.current = nextAnchor;
      lastPanelSelectionSignatureRef.current = nextIds.join("\0");
      onSelectionChangeRef.current(nextIds, {
        id,
        selectedIds: nextIds,
        ...options,
      });
    },
    [],
  );

  const renameDraftRef = useRef(renameDraft);
  const onRenameRef = useRef(onRename);
  renameDraftRef.current = renameDraft;
  onRenameRef.current = onRename;
  const commitRename = useCallback((id: string) => {
    const nextName = renameDraftRef.current.trim();
    if (nextName) {
      onRenameRef.current?.(id, nextName);
    }
    setRenamingId(null);
    setRenameDraft("");
    renameOriginalNameRef.current = "";
  }, []);

  const pendingRenameFocusIdRef = useRef<string | null>(null);

  const startRename = useCallback(
    (node: LayersPanelNode) => {
      if (!onRename || node.renamable === false) return;
      renameOriginalNameRef.current = node.name;
      setRenamingId(node.id);
      setRenameDraft(node.name);
      pendingRenameFocusIdRef.current = node.id;
    },
    [onRename],
  );

  const registerRowElement = useCallback(
    (rowKey: string, element: HTMLDivElement | null) => {
      if (element) {
        rowElementRefs.current.set(rowKey, element);
      } else {
        rowElementRefs.current.delete(rowKey);
      }
    },
    [],
  );

  const focusSearch = useCallback(() => {
    setLayersExpanded(true);
    setSearchOpen(true);
    window.requestAnimationFrame(() => searchInputRef.current?.focus());
  }, []);

  const focusableRow = useCallback(
    (layerId: string) => {
      if (!layersExpanded) return null;
      const row = visibleRowsRef.current.find(
        (candidate) => candidate.node.id === layerId,
      );
      return row && row.node.selectable !== false ? row : null;
    },
    [layersExpanded],
  );

  const canFocusRow = useCallback(
    (layerId: string) => focusableRow(layerId) !== null,
    [focusableRow],
  );

  const pendingRowFocusIdRef = useRef<string | null>(null);
  const focusRow = useCallback(
    (layerId: string) => {
      const row = focusableRow(layerId);
      if (!row) return;
      const button = rowElementRefs.current
        .get(row.rowKey)
        ?.querySelector<HTMLElement>("[data-layer-row-button]");
      if (button) {
        button.focus({ preventScroll: true });
        return;
      }
      pendingRowFocusIdRef.current = layerId;
      setFocusedRowId(layerId);
    },
    [focusableRow],
  );

  useEffect(() => {
    const pendingId = pendingRowFocusIdRef.current;
    if (!pendingId || focusedRowId !== pendingId) return;
    pendingRowFocusIdRef.current = null;
    const rowKey = visibleRows.find((row) => row.node.id === pendingId)?.rowKey;
    if (!rowKey) return;
    rowElementRefs.current
      .get(rowKey)
      ?.querySelector<HTMLElement>("[data-layer-row-button]")
      ?.focus({ preventScroll: true });
  }, [focusedRowId, visibleRows]);

  const toggleSearch = useCallback(() => {
    if (searchOpen || searchQuery.trim()) {
      setSearchOpen(false);
      if (searchQuery) onSearchQueryChange("");
      return;
    }
    focusSearch();
  }, [focusSearch, onSearchQueryChange, searchOpen, searchQuery]);

  const beginRename = useCallback(
    (layerId: string): boolean => {
      if (!onRename) return false;
      const found = findNodeWithAncestors(rootsRef.current, layerId);
      if (!found || found.node.renamable === false) return false;
      const { node, ancestorIds } = found;

      setLayersExpanded(true);
      if (
        searchQuery.trim() &&
        !visibleRowsRef.current.some((row) => row.node.id === layerId)
      ) {
        onSearchQueryChange("");
      }
      renameOriginalNameRef.current = node.name;
      setRenamingId(node.id);
      setRenameDraft(node.name);

      const nextExpanded = nextAutoExpandedIds({
        selectedAncestorIds: ancestorIds,
        expandedIds: expandedIdsRef.current,
      });
      if (nextExpanded) onExpandedIdsChange(nextExpanded);

      pendingRenameFocusIdRef.current = node.id;
      return true;
    },
    [onExpandedIdsChange, onRename, onSearchQueryChange, searchQuery],
  );

  useImperativeHandle(
    ref,
    () => ({ beginRename, focusSearch, canFocusRow, focusRow }),
    [beginRename, focusSearch, canFocusRow, focusRow],
  );

  useEffect(() => {
    const pendingId = pendingRenameFocusIdRef.current;
    if (!layersExpanded || !pendingId || renamingId !== pendingId) return;
    const rowKey = visibleRows.find((row) => row.node.id === pendingId)?.rowKey;
    if (!rowKey) return;
    const frame = window.requestAnimationFrame(() => {
      pendingRenameFocusIdRef.current = null;
      const rowElement = rowElementRefs.current.get(rowKey);
      rowElement
        ?.querySelector<HTMLElement>("[data-layer-row-icon]")
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      rowElement
        ?.querySelector<HTMLInputElement>("input")
        ?.focus({ preventScroll: true });
      pendingRenameFocusIdRef.current = null;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [layersExpanded, renamingId, visibleRows]);

  const handleToggleExpanded = useCallback(
    (id: string, expanded: boolean, node?: LayersPanelNode) => {
      if (node) {
        onExpandedIdsChange(
          nextExpandedIdsForSubtree(expandedIdsRef.current, node, expanded),
        );
        return;
      }
      onExpandedIdsChange(
        nextExpandedIds(expandedIdsRef.current, id, expanded),
      );
    },
    [onExpandedIdsChange],
  );

  const handleCancelRename = useCallback(() => {
    renameDraftRef.current = "";
    setRenamingId(null);
    setRenameDraft("");
    renameOriginalNameRef.current = "";
  }, []);

  const renameAdjacentRow = useCallback(
    (id: string, step: 1 | -1) => {
      const rows = visibleRowsRef.current;
      const index = rows.findIndex((row) => row.node.id === id);
      for (
        let next = index + step;
        next >= 0 && next < rows.length;
        next += step
      ) {
        const { node } = rows[next]!;
        if (node.selectable !== false && node.renamable !== false) {
          commitRename(id);
          startRename(node);
          return true;
        }
      }
      return false;
    },
    [commitRename, startRename],
  );

  const mountedRowSegments = mountedLayerRowSegments(
    visibleRows.length,
    rowViewport,
    [renamingId, activeDragState?.sourceId, focusedRowId].flatMap(
      (pinnedId) => {
        if (!pinnedId) return [];
        const index = visibleRows.findIndex((row) => row.node.id === pinnedId);
        return index < 0 ? [] : [index];
      },
    ),
  );
  const mountedRowsEnd =
    mountedRowSegments[mountedRowSegments.length - 1]?.end ?? 0;

  const hasAnyRows = roots.length > 0;
  const screenRows = screens ?? files ?? [];
  const shouldShowSearch = searchOpen || Boolean(searchQuery.trim());
  const collapsedIds = useMemo(
    () => expandedIds.filter((id) => selectedAncestorIds.includes(id)),
    [expandedIds, selectedAncestorIds],
  );
  const hasExpandedRows = visibleRows.some(
    (row) => row.hasChildren && expandedIdSet.has(row.node.id),
  );

  const refreshScreenResizeMetrics = useCallback(() => {
    const panelHeight = layersPanelRef.current?.getBoundingClientRect().height;
    const sectionHeight =
      screenSectionRef.current?.getBoundingClientRect().height;
    if (!panelHeight || !sectionHeight) return;
    const max = panelHeight * 0.3;
    const min = Math.min(96, max);
    const next = {
      min: Math.round(min),
      max: Math.round(max),
      now: Math.round(Math.min(max, Math.max(min, sectionHeight))),
    };
    setScreenResizeMetrics((current) =>
      current.min === next.min &&
      current.max === next.max &&
      current.now === next.now
        ? current
        : next,
    );
  }, []);

  useLayoutEffect(() => {
    refreshScreenResizeMetrics();
    const panel = layersPanelRef.current;
    if (!panel || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(refreshScreenResizeMetrics);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [refreshScreenResizeMetrics, screenRows.length, screenSectionHeight]);

  useEffect(() => {
    if (!activeScreenId || screenOverviewActive) return;
    const frame = window.requestAnimationFrame(() => {
      screenRowRefs.current.get(activeScreenId)?.scrollIntoView({
        block: "nearest",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeScreenId, screenOverviewActive, screenRows]);

  // The first press keeps the selection's ancestors open; once only they are
  // open, the next press collapses those too.
  const collapseLayers = useCallback(() => {
    onExpandedIdsChange(
      collapsedIds.length < expandedIds.length ? collapsedIds : [],
    );
  }, [collapsedIds, expandedIds.length, onExpandedIdsChange]);

  const AUTO_SCROLL_EDGE_PX = 40;
  const AUTO_SCROLL_MAX_SPEED_PX = 14;

  const stopAutoScroll = useCallback(() => {
    if (autoScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(autoScrollFrameRef.current);
      autoScrollFrameRef.current = null;
    }
    autoScrollSpeedRef.current = 0;
  }, []);

  const runAutoScrollFrame = useCallback(() => {
    const container = scrollContainerRef.current;
    const speed = autoScrollSpeedRef.current;
    if (!container || speed === 0) {
      autoScrollFrameRef.current = null;
      return;
    }
    container.scrollTop += speed;
    autoScrollFrameRef.current =
      window.requestAnimationFrame(runAutoScrollFrame);
  }, []);

  const handleRowsDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!activeDragState) {
        stopAutoScroll();
        return;
      }
      const container = scrollContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const offsetFromTop = event.clientY - rect.top;
      const offsetFromBottom = rect.bottom - event.clientY;
      let speed = 0;
      if (offsetFromTop < AUTO_SCROLL_EDGE_PX) {
        const intensity = 1 - Math.max(0, offsetFromTop) / AUTO_SCROLL_EDGE_PX;
        speed = -Math.ceil(intensity * AUTO_SCROLL_MAX_SPEED_PX);
      } else if (offsetFromBottom < AUTO_SCROLL_EDGE_PX) {
        const intensity =
          1 - Math.max(0, offsetFromBottom) / AUTO_SCROLL_EDGE_PX;
        speed = Math.ceil(intensity * AUTO_SCROLL_MAX_SPEED_PX);
      }
      autoScrollSpeedRef.current = speed;
      if (speed !== 0 && autoScrollFrameRef.current === null) {
        autoScrollFrameRef.current =
          window.requestAnimationFrame(runAutoScrollFrame);
      } else if (speed === 0) {
        stopAutoScroll();
      }
    },
    [runAutoScrollFrame, stopAutoScroll],
  );

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  const updateScreenSectionHeight = useCallback((nextHeight: number) => {
    const panelHeight = layersPanelRef.current?.getBoundingClientRect().height;
    if (!panelHeight) return;
    setScreenSectionHeight(clampScreenSectionHeight(nextHeight, panelHeight));
  }, []);

  const handleScreenResizePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const section = screenSectionRef.current;
      if (!section) return;
      screenResizeRef.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        startHeight: section.getBoundingClientRect().height,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    [],
  );

  const handleScreenResizePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const resize = screenResizeRef.current;
      if (!resize || resize.pointerId !== event.pointerId) return;
      updateScreenSectionHeight(
        resize.startHeight + event.clientY - resize.startY,
      );
    },
    [updateScreenSectionHeight],
  );

  const stopScreenResize = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (screenResizeRef.current?.pointerId !== event.pointerId) return;
      screenResizeRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );

  const handleScreenResizeKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown" &&
        event.key !== "Home" &&
        event.key !== "End"
      ) {
        return;
      }
      const section = screenSectionRef.current;
      const panel = layersPanelRef.current;
      if (!section || !panel) return;
      const panelHeight = panel.getBoundingClientRect().height;
      const maxHeight = panelHeight * 0.3;
      const minHeight = Math.min(96, maxHeight);
      const currentHeight = section.getBoundingClientRect().height;
      const nextHeight =
        event.key === "Home"
          ? minHeight
          : event.key === "End"
            ? maxHeight
            : currentHeight + (event.key === "ArrowDown" ? 24 : -24);
      event.preventDefault();
      updateScreenSectionHeight(nextHeight);
    },
    [updateScreenSectionHeight],
  );

  return (
    <TooltipProvider delayDuration={300} skipDelayDuration={400}>
      <aside
        ref={layersPanelRef}
        data-layers-panel
        className={cn(
          "flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--design-editor-panel-bg)] text-xs font-normal text-foreground",
          className,
        )}
        aria-label={labels.title}
      >
        {screenRows.length > 0 ? (
          <div
            ref={screenSectionRef}
            data-screen-section
            className="flex min-h-0 shrink-0 flex-col overflow-hidden border-b border-[var(--design-editor-panel-divider-color)] pb-1"
            style={
              screensExpanded
                ? {
                    maxHeight: "30%",
                    ...(screenSectionHeight === null
                      ? {}
                      : { height: `${screenSectionHeight}px` }),
                  }
                : undefined
            }
          >
            <TreeGridSectionHead
              headerId="screens"
              label={labels.screens}
              expanded={screensExpanded}
              onExpandedChange={setScreensExpanded}
              actions={
                <IconTooltipButton
                  label={labels.addScreen}
                  dataAction="add-screen"
                  disabled={!onAddScreen}
                  onClick={onAddScreen}
                >
                  <PlusIcon className="design-ui-icon" aria-hidden="true" />
                </IconTooltipButton>
              }
            />
            {screensExpanded ? (
              <div className="min-h-0 flex-1 overflow-auto">
                {screenRows.map((screen) => {
                  const isActive =
                    !screenOverviewActive && screen.id === activeScreenId;
                  return (
                    <button
                      key={screen.id}
                      type="button"
                      data-screen-row
                      ref={(element) => {
                        if (element)
                          screenRowRefs.current.set(screen.id, element);
                        else screenRowRefs.current.delete(screen.id);
                      }}
                      className={cn(
                        TREE_GRID_ROW_CLASS,
                        TREE_GRID_OFFSCREEN_SKIP_CLASS,
                        "w-full cursor-default text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--design-focus-ring-color)]",
                        isActive
                          ? "bg-[var(--design-editor-active-row-color)] text-foreground"
                          : "text-foreground/85 hover:bg-[var(--design-editor-layer-hover-color)] hover:text-foreground",
                      )}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => onScreenSelect?.(screen.id)}
                      title={screen.filename ?? screen.name}
                    >
                      <TreeGridLead depth={0} />
                      <span
                        className={cn(
                          TREE_GRID_ICON_SLOT_CLASS,
                          "me-2 text-muted-foreground",
                        )}
                      >
                        <LayerGlyph node={{ ...screen, type: "file" }} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {screen.name}
                      </span>
                      {screen.badge ? (
                        <span className="rounded-sm bg-muted px-1 text-[10px] font-normal text-muted-foreground">
                          {screen.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {onComponentsExpandedChange || (components && components.length > 0) ? (
          <div
            data-components-section
            className="flex max-h-[25%] min-h-0 shrink-0 flex-col overflow-hidden border-b border-[var(--design-editor-panel-divider-color)] pb-1"
          >
            <TreeGridSectionHead
              headerId="components"
              label={labels.components}
              expanded={componentsExpanded}
              onExpandedChange={(expanded) => {
                setComponentsExpanded(expanded);
                onComponentsExpandedChange?.(expanded);
              }}
            />
            {componentsExpanded ? (
              <div className="min-h-0 flex-1 overflow-auto">
                {componentsLoading ? (
                  <Skeleton className="mx-2 my-1 h-5" />
                ) : null}
                {(components ?? []).map((component) => (
                  <button
                    key={component.name}
                    type="button"
                    data-component-row={component.name}
                    className={cn(
                      TREE_GRID_ROW_CLASS,
                      "w-full cursor-default text-start text-foreground/85 outline-none hover:bg-[var(--design-editor-layer-hover-color)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--design-focus-ring-color)]",
                    )}
                    onClick={() => onComponentSelect?.(component)}
                  >
                    <TreeGridLead depth={0} />
                    <span
                      className={cn(
                        TREE_GRID_ICON_SLOT_CLASS,
                        "me-2 text-[var(--design-editor-component-color)]",
                      )}
                    >
                      <IconComponents className="design-ui-icon" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {component.name}
                    </span>
                    <span className="rounded-sm bg-muted px-1 text-[10px] font-normal text-muted-foreground">
                      {component.instanceCount}
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {screenRows.length > 0 && screensExpanded ? (
          <div
            data-screen-section-resizer
            role="separator"
            aria-label={labels.resizeScreens}
            aria-orientation="horizontal"
            aria-valuemin={screenResizeMetrics.min}
            aria-valuemax={screenResizeMetrics.max}
            aria-valuenow={screenResizeMetrics.now}
            tabIndex={0}
            className="group relative z-10 h-2 shrink-0 cursor-row-resize touch-none bg-transparent outline-none focus-visible:bg-[var(--design-editor-selection-color)]"
            onKeyDown={handleScreenResizeKeyDown}
            onPointerCancel={stopScreenResize}
            onPointerDown={handleScreenResizePointerDown}
            onPointerMove={handleScreenResizePointerMove}
            onPointerUp={stopScreenResize}
          ></div>
        ) : null}

        <TreeGridSectionHead
          headerId="layers"
          label={labels.title}
          expanded={layersExpanded}
          onExpandedChange={setLayersExpanded}
          actions={
            <>
              <IconTooltipButton
                label={labels.searchPlaceholder}
                dataAction="search"
                onClick={() => {
                  setLayersExpanded(true);
                  toggleSearch();
                }}
              >
                <MagnifyingGlassIcon
                  className="design-ui-icon"
                  aria-hidden="true"
                />
              </IconTooltipButton>
              <IconTooltipButton
                label={labels.collapseAll}
                dataAction="collapse"
                disabled={!hasExpandedRows}
                onClick={collapseLayers}
              >
                <IconListTree className="design-ui-icon" aria-hidden="true" />
              </IconTooltipButton>
            </>
          }
        />

        {layersExpanded && shouldShowSearch ? (
          <LeftPanelSearchField
            ref={searchInputRef}
            value={searchQuery}
            placeholder={labels.searchPlaceholder}
            clearLabel={labels.clearSearch}
            onValueChange={onSearchQueryChange}
            onEscapeWhenEmpty={() => setSearchOpen(false)}
          />
        ) : null}

        <div
          ref={scrollContainerRef}
          hidden={!layersExpanded}
          className="min-h-0 flex-1 overflow-auto overscroll-contain pb-1"
          onScroll={measureRowViewport}
          onDragOver={handleRowsDragOver}
          onDragLeave={(event) => {
            const nextTarget = event.relatedTarget;
            if (
              !(nextTarget instanceof Node) ||
              !event.currentTarget.contains(nextTarget)
            ) {
              stopAutoScroll();
            }
          }}
          onDrop={stopAutoScroll}
          onDragEnd={stopAutoScroll}
        >
          {visibleRows.length ? (
            <div
              ref={rowsTreeRef}
              className="w-full min-w-0"
              role="tree"
              aria-label={labels.title}
              onFocus={(event) => {
                const rowButton =
                  event.target instanceof Element
                    ? event.target
                        .closest('[role="treeitem"]')
                        ?.querySelector<HTMLElement>("[data-layer-row-button]")
                    : null;
                setFocusedRowId(rowButton?.dataset.layerNodeId ?? null);
              }}
              onBlur={(event) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setFocusedRowId(null);
                }
              }}
            >
              {mountedRowSegments.flatMap((segment, segmentIndex) => [
                segment.start >
                (mountedRowSegments[segmentIndex - 1]?.end ?? 0) ? (
                  <div
                    key={`gap-${segment.start}`}
                    aria-hidden="true"
                    style={{
                      height:
                        (segment.start -
                          (mountedRowSegments[segmentIndex - 1]?.end ?? 0)) *
                        rowViewport.rowHeight,
                    }}
                  />
                ) : null,
                ...visibleRows.slice(segment.start, segment.end).map((row) => {
                  const isSelected = selectedIdSet.has(row.node.id);
                  const isInSelectedSubtree = row.ancestorIds.some((id) =>
                    selectedIdSet.has(id),
                  );
                  const isHovered =
                    hoveredLayerId != null && row.node.id === hoveredLayerId;
                  const isActiveScreen =
                    row.node.id === activeScreenId &&
                    (row.node.type === "file" ||
                      row.node.type === "screen" ||
                      row.node.type === "frame");
                  const isRenaming = renamingId === row.node.id;
                  const activeDropPlacement =
                    dropIndicator?.targetId === row.node.id
                      ? dropIndicator.placement
                      : null;
                  return (
                    <LayerRow
                      key={row.rowKey}
                      row={row}
                      labels={labels}
                      isExpanded={expandedIdSet.has(row.node.id)}
                      isSelected={isSelected}
                      isInSelectedSubtree={isInSelectedSubtree}
                      isActiveScreen={isActiveScreen}
                      isHovered={isHovered}
                      isRenaming={isRenaming}
                      renameDraft={isRenaming ? renameDraft : ""}
                      registerRowElement={registerRowElement}
                      onRenameDraftChange={setRenameDraft}
                      onCommitRename={commitRename}
                      onRenameAdjacent={renameAdjacentRow}
                      onCancelRename={handleCancelRename}
                      onStartRename={startRename}
                      onRename={onRename}
                      onSelect={selectNode}
                      onToggleExpanded={handleToggleExpanded}
                      onToggleLocked={onToggleLocked}
                      onToggleHidden={onToggleHidden}
                      onHoverLayer={onHoverLayer}
                      onLeaveLayer={onLeaveLayer}
                      onMoveLayer={onMoveLayer}
                      canMoveLayer={canMoveLayer}
                      activeDropPlacement={activeDropPlacement}
                      onDropIndicatorChange={setDropIndicator}
                      selectedIdsRef={selectedIdsRef}
                      rootsRef={rootsRef}
                      searchQuery={searchQuery}
                      onOpenContextMenu={onOpenContextMenu}
                    />
                  );
                }),
              ])}
              {mountedRowsEnd < visibleRows.length ? (
                <div
                  aria-hidden="true"
                  style={{
                    height:
                      (visibleRows.length - mountedRowsEnd) *
                      rowViewport.rowHeight,
                  }}
                />
              ) : null}
            </div>
          ) : (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              {hasAnyRows ? labels.noMatches : labels.empty}
            </div>
          )}
        </div>
        {footer ? <div className="shrink-0">{footer}</div> : null}
      </aside>
    </TooltipProvider>
  );
}

const LayersPanelWithRef = forwardRef(LayersPanelImpl);
LayersPanelWithRef.displayName = "LayersPanel";
export const LayersPanel = memo(LayersPanelWithRef);

interface LayerRowProps {
  row: FlatLayerRow;
  labels: LayersPanelLabels;
  isExpanded: boolean;
  isSelected: boolean;
  isInSelectedSubtree: boolean;
  isActiveScreen: boolean;
  isHovered: boolean;
  isRenaming: boolean;
  registerRowElement: (rowKey: string, element: HTMLDivElement | null) => void;
  renameDraft: string;
  onRenameDraftChange: (value: string) => void;
  onCommitRename: (id: string) => void;
  onRenameAdjacent: (id: string, step: 1 | -1) => boolean;
  onCancelRename: (id: string) => void;
  onStartRename: (node: LayersPanelNode) => void;
  onRename?: ((id: string, name: string) => void) | undefined;
  onSelect: (
    id: string,
    options: {
      additive: boolean;
      range: boolean;
      source: "keyboard" | "pointer";
    },
  ) => void;
  onToggleExpanded: (
    id: string,
    expanded: boolean,
    node?: LayersPanelNode,
  ) => void;
  onToggleLocked?: ((id: string, locked: boolean) => void) | undefined;
  onToggleHidden?: ((id: string, hidden: boolean) => void) | undefined;
  onHoverLayer?: ((id: string) => void) | undefined;
  onLeaveLayer?: ((id: string) => void) | undefined;
  onMoveLayer?: ((intent: LayersPanelMoveIntent) => void) | undefined;
  canMoveLayer?: ((intent: LayersPanelMoveIntent) => boolean) | undefined;
  activeDropPlacement: LayersPanelMoveIntent["placement"] | null;
  onDropIndicatorChange: (intent: LayersPanelMoveIntent | null) => void;
  selectedIdsRef: RefObject<readonly string[]>;
  rootsRef: RefObject<LayersPanelNode[]>;
  searchQuery: string;
  onOpenContextMenu?:
    | ((point: { clientX: number; clientY: number }) => void)
    | undefined;
}

function LayerDropIndicator({
  depth,
  placement,
}: {
  depth: number;
  placement: "before" | "after";
}) {
  return (
    <span
      data-layer-drop-indicator={placement}
      className={cn(
        "pointer-events-none absolute inset-x-4 z-10 flex h-px",
        placement === "before" ? "top-0" : "bottom-0",
      )}
    >
      <TreeGridLead depth={depth} chevronSlot={false} fit />
      <span className="h-px min-w-0 flex-1 bg-[var(--design-editor-accent-color)]" />
    </span>
  );
}

const LayerRow = memo(function LayerRow({
  row,
  labels,
  isExpanded,
  isSelected,
  isInSelectedSubtree,
  isActiveScreen,
  isHovered,
  isRenaming,
  registerRowElement,
  renameDraft,
  onRenameDraftChange,
  onCommitRename,
  onRenameAdjacent,
  onCancelRename,
  onStartRename,
  onRename,
  onSelect,
  onToggleExpanded,
  onToggleLocked,
  onToggleHidden,
  onHoverLayer,
  onLeaveLayer,
  onMoveLayer,
  canMoveLayer,
  activeDropPlacement,
  onDropIndicatorChange,
  selectedIdsRef,
  rootsRef,
  searchQuery,
  onOpenContextMenu,
}: LayerRowProps) {
  const t = useT();
  const { node, depth, hasChildren, canAcceptChildren } = row;
  const isComponentLayer = layerNodeIsComponent(node);
  const selectable = node.selectable !== false;
  const lockable = node.lockable !== false && Boolean(onToggleLocked);
  const hideable = node.hideable !== false && Boolean(onToggleHidden);
  const dragSourceEligible = selectable && !node.locked;
  const anchorEligible = selectable;
  const draggable = dragSourceEligible && Boolean(onMoveLayer);
  const canDropInside = layerCanDropInside(
    node,
    hasChildren,
    canAcceptChildren,
  );
  const isExpandedWithChildren = hasChildren && isExpanded;
  const activeDrop = activeDropPlacement;
  const rowElementRef = useRef<HTMLDivElement | null>(null);
  const setRowElement = useCallback(
    (element: HTMLDivElement | null) => {
      const previous = rowElementRef.current;
      if (!element && previous) clearIconToggleDrag(previous);
      rowElementRef.current = element;
      registerRowElement(row.rowKey, element);
    },
    [registerRowElement, row.rowKey],
  );
  const springLoadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const SPRING_LOAD_DELAY_MS = 600;
  const clearSpringLoadTimer = () => {
    if (springLoadTimerRef.current !== null) {
      clearTimeout(springLoadTimerRef.current);
      springLoadTimerRef.current = null;
    }
  };
  useEffect(() => clearSpringLoadTimer, []);

  const handlePointerSelect = (event: MouseEvent<HTMLElement>) => {
    if (!selectable) return;
    if (event.detail === 0) return;
    const nativeEvent = event.nativeEvent;
    const additive =
      event.metaKey ||
      event.ctrlKey ||
      nativeEvent.metaKey ||
      nativeEvent.ctrlKey;
    onSelect(node.id, {
      additive,
      range: event.shiftKey,
      source: "pointer",
    });
  };

  const applyIconToggleDrag = (row: HTMLElement, clientX: number) => {
    const toggleDrag = activeIconToggleDrag;
    if (!toggleDrag || toggleDrag.appliedIds.has(node.id)) return;
    const toggleButton = row.querySelector<HTMLButtonElement>(
      `[data-layer-toggle="${toggleDrag.kind}"]`,
    );
    if (!toggleButton) return;
    const bounds = toggleButton.getBoundingClientRect();
    if (bounds.width <= 0 || clientX < bounds.left || clientX > bounds.right)
      return;
    toggleDrag.appliedIds.add(node.id);
    if (toggleDrag?.kind === "locked" && node.locked !== toggleDrag.value) {
      onToggleLocked?.(node.id, toggleDrag.value);
    } else if (
      toggleDrag?.kind === "hidden" &&
      node.hidden !== toggleDrag.value
    ) {
      onToggleHidden?.(node.id, toggleDrag.value);
    }
  };

  const handleRowMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    onHoverLayer?.(node.id);
    applyIconToggleDrag(event.currentTarget, event.clientX);
  };

  const handleRowMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    applyIconToggleDrag(event.currentTarget, event.clientX);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " " || event.key === "Space") {
      if (event.key === "Enter" && isSelected) return;
      event.preventDefault();
      if (!selectable) return;
      onSelect(node.id, {
        additive: event.metaKey || event.ctrlKey,
        range: event.shiftKey,
        source: "keyboard",
      });
      return;
    }
    if (event.key === "F2") {
      event.preventDefault();
      onStartRename(node);
      return;
    }
    const plainArrow =
      !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey;
    if (
      plainArrow &&
      event.key === "ArrowRight" &&
      hasChildren &&
      !isExpanded
    ) {
      event.preventDefault();
      onToggleExpanded(node.id, true);
      return;
    }
    if (plainArrow && event.key === "ArrowLeft" && hasChildren && isExpanded) {
      event.preventDefault();
      onToggleExpanded(node.id, false);
      return;
    }
  };

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    if (!draggable || activeIconToggleDrag) {
      event.preventDefault();
      return;
    }
    const roots = rootsRef.current;
    const ancestorIdMap = buildAncestorIdMap(roots);
    const nodeById = buildLayerNodeMap(roots);
    const allRows = flattenRows(roots, new Set(), true);
    const draggedIds = getDraggedLayerIdsForRows({
      selectedIds: selectedIdsRef.current,
      nodeId: node.id,
      visibleRows: allRows,
      ancestorIdMap,
      nodeById,
    });
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-design-layer-id", node.id);
    event.dataTransfer.setData(
      "application/x-design-layer-ids",
      JSON.stringify(draggedIds),
    );
    if (draggedIds.length > 1) {
      const ghost = document.createElement("div");
      ghost.textContent = t("layersPanel.dragGhostCount", {
        count: draggedIds.length,
      });
      ghost.className =
        "fixed left-[-9999px] top-[-9999px] pointer-events-none select-none whitespace-nowrap rounded-full border border-[var(--design-editor-control-border)] bg-[var(--design-editor-panel-bg)] px-2.5 py-1 text-[11px] font-medium leading-none text-foreground shadow-[0_4px_16px_rgba(0,0,0,0.16),0_0_0_0.5px_rgba(0,0,0,0.08)]";
      document.body.appendChild(ghost);
      event.dataTransfer.setDragImage(ghost, -12, -12);
      requestAnimationFrame(() => {
        ghost.remove();
      });
    }
    activeDragState = { sourceId: node.id, draggedIds };
  };

  const clearStaleIndicatorForThisRow = () => {
    if (activeDropIntent?.targetId === node.id) activeDropIntent = null;
    if (activeDropPlacement !== null) onDropIndicatorChange(null);
    clearSpringLoadTimer();
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!onMoveLayer || !anchorEligible) {
      clearStaleIndicatorForThisRow();
      return;
    }
    if (!activeDragState) {
      clearStaleIndicatorForThisRow();
      return;
    }
    const { sourceId, draggedIds } = activeDragState;
    if (sourceId === node.id || draggedIds.includes(node.id)) {
      clearStaleIndicatorForThisRow();
      return;
    }
    const cleanedIds = draggedIds.filter((id) => id && !id.startsWith("__"));
    if (cleanedIds.length === 0) {
      clearStaleIndicatorForThisRow();
      return;
    }
    const panelIntent = {
      draggedIds: cleanedIds,
      targetId: node.id,
      placement: dropPlacementForEvent(
        event,
        canDropInside,
        isExpandedWithChildren,
      ),
      duplicate: event.altKey,
    } satisfies LayersPanelMoveIntent;
    const moveIntent = mapPanelMoveIntentToDomIntent(panelIntent, row);
    if (canMoveLayer && !canMoveLayer(moveIntent)) {
      clearStaleIndicatorForThisRow();
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    activeDropIntent = panelIntent;
    onDropIndicatorChange(panelIntent);

    if (
      panelIntent.placement === "inside" &&
      hasChildren &&
      !isExpanded &&
      springLoadTimerRef.current === null
    ) {
      springLoadTimerRef.current = setTimeout(() => {
        springLoadTimerRef.current = null;
        onToggleExpanded(node.id, true);
      }, SPRING_LOAD_DELAY_MS);
    } else if (
      panelIntent.placement !== "inside" ||
      !hasChildren ||
      isExpanded
    ) {
      clearSpringLoadTimer();
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!onMoveLayer || !anchorEligible) {
      onDropIndicatorChange(null);
      return;
    }
    event.preventDefault();
    const rawIds = event.dataTransfer.getData("application/x-design-layer-ids");
    let draggedIds = [
      event.dataTransfer.getData("application/x-design-layer-id"),
    ];
    try {
      const parsed = JSON.parse(rawIds);
      if (Array.isArray(parsed)) {
        draggedIds = parsed.filter(
          (id): id is string => typeof id === "string",
        );
      }
    } catch {
      // Ignore malformed drag payloads and fall back to the primary id.
    }
    if (
      !draggedIds.some(Boolean) &&
      canUseActiveDragStateForDrop(activeDragState, activeDropIntent, node.id)
    ) {
      draggedIds = activeDragState!.draggedIds;
    }
    const cleanedIds = draggedIds.filter((id) => id && !id.startsWith("__"));
    if (cleanedIds.length > 0 && !cleanedIds.includes(node.id)) {
      const storedIntent =
        activeDropIntent?.targetId === node.id
          ? {
              ...activeDropIntent,
              draggedIds: activeDropIntent.draggedIds.filter((id) =>
                cleanedIds.includes(id),
              ),
            }
          : null;
      const panelIntent: LayersPanelMoveIntent =
        storedIntent && storedIntent.draggedIds.length > 0
          ? { ...storedIntent, duplicate: event.altKey }
          : ({
              draggedIds: cleanedIds,
              targetId: node.id,
              placement: dropPlacementForEvent(
                event,
                canDropInside,
                isExpandedWithChildren,
              ),
              duplicate: event.altKey,
            } satisfies LayersPanelMoveIntent);
      const moveIntent = mapPanelMoveIntentToDomIntent(panelIntent, row);
      if (!canMoveLayer || canMoveLayer(moveIntent)) {
        onMoveLayer(moveIntent);
      }
    }
    activeDropIntent = null;
    onDropIndicatorChange(null);
    clearSpringLoadTimer();
  };

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (!selectable || !onOpenContextMenu) return;
    event.preventDefault();
    if (!selectedIdsRef.current.includes(node.id)) {
      // The canvas menu reads the editor's selection, so it must commit first.
      flushSync(() =>
        onSelect(node.id, { additive: false, range: false, source: "pointer" }),
      );
    }
    onOpenContextMenu({ clientX: event.clientX, clientY: event.clientY });
  };

  return (
    <div
      ref={setRowElement}
      role="treeitem"
      data-layer-row-draggable={draggable ? "true" : "false"}
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-level={depth + 1}
      aria-posinset={row.positionInSet}
      aria-setsize={row.setSize}
      aria-selected={selectable ? isSelected : undefined}
      className={cn("relative w-full min-w-0", TREE_GRID_OFFSCREEN_SKIP_CLASS)}
      onClick={(event) => {
        if ((event.target as Element).closest("button, input")) return;
        handlePointerSelect(event);
      }}
      draggable={draggable}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null))
          return;
        if (activeDropIntent?.targetId === node.id) activeDropIntent = null;
        onDropIndicatorChange(null);
        clearSpringLoadTimer();
      }}
      onDrop={handleDrop}
      onDragEnd={() => {
        activeDragState = null;
        activeDropIntent = null;
        onDropIndicatorChange(null);
        clearSpringLoadTimer();
      }}
      onContextMenu={handleContextMenu}
      onMouseEnter={handleRowMouseEnter}
      onMouseMove={handleRowMouseMove}
      onMouseLeave={() => onLeaveLayer?.(node.id)}
    >
      {activeDrop === "before" ? (
        <LayerDropIndicator depth={depth} placement="before" />
      ) : null}
      {activeDrop === "after" ? (
        <LayerDropIndicator depth={depth} placement="after" />
      ) : null}
      <div
        data-layer-row-content
        data-layer-depth={depth}
        data-layer-selection={
          isSelected
            ? "primary"
            : isInSelectedSubtree
              ? "descendant"
              : undefined
        }
        data-layer-drop-indicator={
          activeDrop === "inside" ? "inside" : undefined
        }
        className={cn(
          "group w-full bg-[var(--design-editor-panel-bg)]",
          TREE_GRID_ROW_CLASS,
          activeDrop === "inside" &&
            "ring-1 ring-inset ring-[var(--design-editor-accent-color)]",
          isSelected &&
            "bg-[var(--design-editor-selection-color)] text-foreground",
          !isSelected &&
            isInSelectedSubtree &&
            "bg-[var(--design-editor-selected-subtree-color)] text-foreground/95",
          !isSelected &&
            isActiveScreen &&
            "bg-[var(--design-editor-active-row-color)] text-foreground hover:bg-[var(--design-editor-active-row-color)]",
          !isSelected &&
            !isInSelectedSubtree &&
            !isActiveScreen &&
            "text-foreground/90 hover:bg-[var(--design-editor-layer-hover-color)] hover:text-foreground",
          isHovered &&
            !isSelected &&
            !isInSelectedSubtree &&
            !isActiveScreen &&
            "bg-[var(--design-editor-layer-hover-color)] text-foreground",
          node.hidden && "text-muted-foreground",
        )}
      >
        <TreeGridLead
          depth={depth}
          fit
          chevron={
            hasChildren ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                data-layer-row-chevron={isExpanded ? "expanded" : "collapsed"}
                className="size-4 shrink-0 rounded-sm p-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
                aria-label={isExpanded ? labels.collapse : labels.expand}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleExpanded(
                    node.id,
                    !isExpanded,
                    event.altKey ? node : undefined,
                  );
                }}
              >
                <TreeGridChevron expanded={isExpanded} />
              </Button>
            ) : undefined
          }
        />

        <button
          type="button"
          disabled={!selectable}
          data-layer-row-button
          data-layer-node-id={node.id}
          className={cn(
            "flex min-w-[44px] flex-1 items-center gap-2 rounded-sm py-0 text-left outline-none focus-visible:ring-1 focus-visible:ring-[var(--design-editor-accent-color)]",
            selectable ? "cursor-default" : "cursor-default opacity-80",
          )}
          onClick={handlePointerSelect}
          onDoubleClick={() => onStartRename(node)}
          onKeyDown={handleKeyDown}
        >
          <span
            data-layer-row-icon
            className={cn(
              // The icon is the scroll target so deep rows don't scroll
              // sideways; the margin brings the full row and the list's
              // padding into view with it.
              TREE_GRID_ICON_SLOT_CLASS,
              "scroll-my-3 text-muted-foreground",
              isComponentLayer
                ? "text-[var(--design-editor-component-color)]"
                : undefined,
            )}
          >
            {node.icon ?? <MemoLayerGlyph node={node} />}
          </span>
          {isRenaming ? (
            <input
              data-layer-row-name
              ref={focusRenameInput}
              value={renameDraft}
              onClick={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
              onChange={(event) => onRenameDraftChange(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              onBlur={() => onCommitRename(node.id)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.nativeEvent.isComposing || event.keyCode === 229)
                  return;
                if (event.key === "Enter" || event.key === "Escape") {
                  event.preventDefault();
                  const rowButton = event.currentTarget.parentElement;
                  if (event.key === "Enter") {
                    onCommitRename(node.id);
                  } else {
                    onCancelRename(node.id);
                  }
                  window.requestAnimationFrame(() => {
                    if (
                      rowButton?.isConnected &&
                      document.activeElement === document.body
                    ) {
                      rowButton.focus({ preventScroll: true });
                    }
                  });
                } else if (
                  event.key === "Tab" &&
                  onRenameAdjacent(node.id, event.shiftKey ? -1 : 1)
                ) {
                  event.preventDefault();
                }
              }}
              className="h-[var(--design-control-height)] min-w-0 flex-1 rounded-[3px] border border-[var(--design-editor-accent-color)] bg-[var(--design-editor-panel-bg)] px-1 text-xs text-foreground outline-none"
              aria-label={labels.rename}
            />
          ) : (
            <span
              data-layer-row-name
              className={cn(
                "min-w-0 flex-1 truncate font-normal leading-4",
                node.hidden ? "text-muted-foreground" : "text-foreground",
              )}
              title={node.name}
            >
              <HighlightedName name={node.name} query={searchQuery} />
            </span>
          )}
          {!isRenaming &&
          layerCanShowBadge(node) &&
          node.badge !== null &&
          node.badge !== undefined ? (
            <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">
              {node.badge}
            </span>
          ) : null}
        </button>

        {(lockable || hideable) && (
          <div
            data-layer-toggles
            className={cn(
              "sticky end-0 z-10 ms-auto flex shrink-0 items-center bg-inherit",
              node.locked || node.hidden || isSelected
                ? "w-auto overflow-visible"
                : "w-0 overflow-hidden group-focus-within:w-auto group-focus-within:overflow-visible group-hover:w-auto group-hover:overflow-visible",
            )}
          >
            <div className="absolute inset-0 -z-20 bg-[var(--design-editor-panel-bg)]" />
            <div className="absolute inset-0 -z-10 bg-inherit" />
            {lockable ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className={cn(
                      "shrink-0 text-muted-foreground [&_svg]:size-[var(--design-icon-size)] opacity-0 hover:bg-transparent hover:text-foreground group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100",
                      (node.locked || isSelected) && "opacity-100",
                      isSelected && "text-foreground",
                    )}
                    aria-label={node.locked ? labels.unlock : labels.lock}
                    data-layer-toggle="locked"
                    draggable={false}
                    onMouseDown={(event) => {
                      if (event.button !== 0) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const nextLocked = !node.locked;
                      onToggleLocked?.(node.id, nextLocked);
                      beginIconToggleDrag(
                        "locked",
                        nextLocked,
                        node.id,
                        event.currentTarget,
                      );
                    }}
                    onClick={(event) => {
                      if (event.detail !== 0) return;
                      event.stopPropagation();
                      onToggleLocked?.(node.id, !node.locked);
                    }}
                  >
                    {node.locked ? (
                      <LockClosedIcon
                        className="design-ui-icon"
                        aria-hidden="true"
                      />
                    ) : (
                      <LockOpen1Icon
                        className="design-ui-icon"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {node.locked ? labels.unlock : labels.lock}
                </TooltipContent>
              </Tooltip>
            ) : null}

            {hideable ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className={cn(
                      "shrink-0 text-muted-foreground [&_svg]:size-[var(--design-icon-size)] opacity-0 hover:bg-transparent hover:text-foreground group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100",
                      (node.hidden || isSelected) && "opacity-100",
                      isSelected && "text-foreground",
                    )}
                    aria-label={node.hidden ? labels.show : labels.hide}
                    data-layer-toggle="hidden"
                    draggable={false}
                    onMouseDown={(event) => {
                      if (event.button !== 0) return;
                      event.preventDefault();
                      event.stopPropagation();
                      const nextHidden = !node.hidden;
                      onToggleHidden?.(node.id, nextHidden);
                      beginIconToggleDrag(
                        "hidden",
                        nextHidden,
                        node.id,
                        event.currentTarget,
                      );
                    }}
                    onClick={(event) => {
                      if (event.detail !== 0) return;
                      event.stopPropagation();
                      onToggleHidden?.(node.id, !node.hidden);
                    }}
                  >
                    {node.hidden ? (
                      <EyeClosedIcon
                        className="design-ui-icon"
                        aria-hidden="true"
                      />
                    ) : (
                      <EyeOpenIcon
                        className="design-ui-icon"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {node.hidden ? labels.show : labels.hide}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
});

function HighlightedName({ name, query }: { name: string; query: string }) {
  const needle = query.trim().toLowerCase();
  const start = needle ? name.toLowerCase().indexOf(needle) : -1;
  if (start < 0) return <>{name}</>;
  const end = start + needle.length;
  return (
    <>
      {name.slice(0, start)}
      <mark className="rounded-[2px] bg-[var(--design-editor-selection-color)] text-inherit">
        {name.slice(start, end)}
      </mark>
      {name.slice(end)}
    </>
  );
}

function IconTooltipButton({
  label,
  dataAction,
  onClick,
  disabled,
  children,
}: {
  label: string;
  dataAction?: string;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            data-layers-panel-action={dataAction}
            className="text-muted-foreground [&_svg]:size-[var(--design-icon-size)] hover:bg-[var(--design-editor-layer-hover-color)] hover:text-foreground disabled:opacity-35"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function LayerGlyph({
  node,
}: {
  node: Pick<LayersPanelNode, "type" | "layout" | "tagName" | "detail">;
}) {
  const componentColor = "text-[var(--design-editor-component-color)]";
  const common = cn(
    "size-[var(--design-icon-size)]",
    layerNodeIsComponent(node) && componentColor,
  );
  if (layerNodeUsesImageGlyph(node)) {
    return <IconPhoto className={common} />;
  }
  switch (node.type) {
    case "file":
    case "screen":
      return <IconFile className={common} />;
    case "frame":
      return (
        <LayoutLayerGlyph node={node} className={common} fallback={IconFrame} />
      );
    case "group":
    case "section":
      return (
        <LayoutLayerGlyph
          node={node}
          className={common}
          fallback={IconSquareDashed}
        />
      );
    case "component":
    case "instance":
      return <IconComponents className={cn(common, componentColor)} />;
    case "ellipse":
      return <IconCircle className={common} />;
    case "board-element":
    case "shape":
    case "rectangle":
      return shapeLayerUsesLayoutGlyph(node) ? (
        <LayoutLayerGlyph node={node} className={common} fallback={IconFrame} />
      ) : (
        <IconSquare className={common} />
      );
    case "vector":
      return <IconVectorBezier2 className={common} />;
    case "line":
      return <IconLine className={common} />;
    case "arrow":
      return <IconArrowUpRight className={common} />;
    case "polygon":
      return <IconTriangle className={common} />;
    case "star":
      return <IconStar className={common} />;
    case "text":
      return <IconTypography className={common} />;
    case "image":
      return <IconPhoto className={common} />;
    case "code":
    case "element":
      return node.layout?.isFlexContainer || node.layout?.isGridContainer ? (
        <LayoutLayerGlyph node={node} className={common} fallback={IconFrame} />
      ) : (
        <IconCode className={common} />
      );
    default:
      return <IconArtboard className={common} />;
  }
}

const MemoLayerGlyph = memo(
  LayerGlyph,
  (previous, next) =>
    previous.node.type === next.node.type &&
    previous.node.layout === next.node.layout &&
    previous.node.tagName === next.node.tagName &&
    previous.node.detail === next.node.detail,
);

export function shapeLayerUsesLayoutGlyph(
  node: Pick<LayersPanelNode, "type" | "layout">,
): boolean {
  return (
    ["board-element", "shape", "rectangle"].includes(node.type ?? "") &&
    Boolean(node.layout?.isFlexContainer || node.layout?.isGridContainer)
  );
}

function layerNodeTagName(
  node: Pick<LayersPanelNode, "tagName" | "detail">,
): string | null {
  const explicit = node.tagName?.trim().toLowerCase();
  if (explicit) return explicit;
  const detailTag = /^<\s*([a-zA-Z][\w:-]*)/.exec(node.detail?.trim() ?? "");
  return detailTag?.[1]?.toLowerCase() ?? null;
}

function layerNodeUsesImageGlyph(
  node: Pick<LayersPanelNode, "type" | "tagName" | "detail">,
): boolean {
  const tag = layerNodeTagName(node);
  return node.type === "image" || tag === "img" || tag === "picture";
}

// `isComponent` also marks plain form controls, so only the layer type says
// whether this is a real component.
function layerNodeIsComponent(node: Pick<LayersPanelNode, "type">): boolean {
  return node.type === "component" || node.type === "instance";
}

function LayoutLayerGlyph({
  node,
  className,
  fallback: Fallback,
}: {
  node: Pick<LayersPanelNode, "layout">;
  className?: string;
  fallback: typeof IconFrame;
}) {
  if (node.layout?.isGridContainer) {
    return <IconLayoutGrid className={className} />;
  }
  if (node.layout?.isFlexContainer) {
    // flex-direction defaults to row when the source doesn't set it.
    return node.layout.flexDirection?.startsWith("column") ? (
      <IconLayoutRows className={className} />
    ) : (
      <IconLayoutColumns className={className} />
    );
  }
  return <Fallback className={className} />;
}
function layerCanDropInside(
  node: LayersPanelNode,
  hasChildren: boolean,
  canAcceptChildren: boolean,
) {
  return (
    hasChildren ||
    canAcceptChildren ||
    Boolean(node.layout?.isFlexContainer || node.layout?.isGridContainer) ||
    node.type === "file" ||
    node.type === "screen" ||
    node.type === "frame" ||
    node.type === "group" ||
    node.type === "section"
  );
}

export function dropPlacementForEvent(
  event: DragEvent<HTMLDivElement>,
  canDropInside: boolean,
  isExpandedWithChildren = false,
): LayersPanelMoveIntent["placement"] {
  const rect = event.currentTarget.getBoundingClientRect();
  const offset = event.clientY - rect.top;
  if (offset < rect.height * 0.3) return "before";
  if (offset > rect.height * 0.7) {
    if (canDropInside && isExpandedWithChildren) return "inside";
    return "after";
  }
  return canDropInside ? "inside" : "after";
}
