import { useT } from "@agent-native/core/client/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@agent-native/toolkit/ui/base-ui/alert-dialog";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { SelectionLabel } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
import {
  DesignFileSection,
  DesignFilePageList,
  DesignFileTreeViewport,
} from "@agent-native/toolkit/ui/base-ui/design-file-panel";
import {
  LayerTree,
  type LayerAction,
  type LayerChange,
  type LayerDropTarget,
  type LayerMoveIntent,
  type LayerRecord,
  type LayerRowProps,
  type LayerSelectEvent,
  type LayerTreeHandle,
} from "@agent-native/toolkit/ui/base-ui/layer-tree";
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { getSplitPaneKeyAction } from "@agent-native/toolkit/ui/base-ui/split-pane";
import {
  Tooltip,
  TooltipPopup,
  TooltipProvider,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ArrowTopRightIcon,
  CircleIcon,
  CodeIcon,
  ColumnsIcon,
  Component1Icon,
  FileIcon,
  FrameIcon,
  GridIcon,
  GroupIcon,
  ImageIcon,
  MagnifyingGlassIcon,
  MixerHorizontalIcon,
  Pencil2Icon,
  PlusIcon,
  RowsIcon,
  SectionIcon,
  SlashIcon,
  SquareIcon,
  StarIcon,
  TextIcon,
} from "@radix-ui/react-icons";
import type { ComponentSelectionTone } from "@shared/component-model";
import { IconArtboard, IconTriangle } from "@tabler/icons-react";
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
} from "react";
import { flushSync } from "react-dom";

import { LeftPanelSearchField } from "@/components/design/editor/LeftPanelSearchField";
import { cn } from "@/lib/utils";
import { isFlowDisplay } from "@/pages/design-editor/live-layer-move-layout";

import {
  ContextCommands,
  type ContextCommand,
  moveCommands,
  runMenuShortcut,
} from "./context-commands";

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

export interface LayersPanelNode {
  id: string;
  name: string;
  type?: LayersPanelNodeType;
  isComponent?: boolean;
  selectionTone?: ComponentSelectionTone;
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

export interface LayersPanelMoveIntent {
  draggedIds: string[];
  targetId: string;
  placement: "before" | "after" | "inside";
  duplicate?: boolean;
}

export interface LayersPanelPage {
  id: string;
  name: string;
  frameCount?: number;
}

export interface LayersPanelLabels {
  title: string;
  pages: string;
  components: string;
  resizeScreens: string;
  addScreen: string;
  filterLayers: string;
  filterFrames: string;
  filterText: string;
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
  pages?: readonly LayersPanelPage[];
  activePageId?: string;
  activeScreenId?: string;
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
  onPageSelect?: (id: string) => void;
  onAddPage?: () => void;
  onRenamePage?: (id: string, name: string) => void;
  onDeletePage?: (id: string) => void;
  onReorderPages?: (ids: string[]) => void;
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
  canMoveLayersToPage?: (ids: string[]) => boolean;
  onMoveLayersToPage?: (ids: string[], pageId: string) => void;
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

function defaultLabels(t: ReturnType<typeof useT>): LayersPanelLabels {
  return {
    title: t("layersPanel.title"),
    pages: t("layersPanel.pages"),
    components: t("layersPanel.components"),
    resizeScreens: t("layersPanel.resizeScreens"),
    addScreen: t("layersPanel.addScreen"),
    filterLayers: t("layersPanel.filterLayers"),
    filterFrames: t("layersPanel.filterFrames"),
    filterText: t("layersPanel.filterText"),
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

export type LayerTypeFilter = "frame" | "text" | "component";

function nodeMatchesType(
  node: LayersPanelNode,
  types: ReadonlySet<LayerTypeFilter>,
) {
  if (types.size === 0) return true;
  if (types.has("text") && node.type === "text") return true;
  if (types.has("component") && layerNodeIsComponent(node)) return true;
  return (
    types.has("frame") &&
    (node.type === "frame" ||
      node.type === "screen" ||
      node.type === "section" ||
      node.type === "group")
  );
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
  types: ReadonlySet<LayerTypeFilter>,
): LayersPanelNode | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized && types.size === 0) return node;

  const children = node.children
    ?.map((child) => filterNode(child, normalized, types))
    .filter((child): child is LayersPanelNode => Boolean(child));

  if (
    (nodeMatches(node, normalized) && nodeMatchesType(node, types)) ||
    children?.length
  ) {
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

function clampScreenSectionHeight(nextHeight: number, panelHeight: number) {
  const maxHeight = panelHeight > 0 ? panelHeight * 0.3 : nextHeight;
  const minHeight = Math.min(96, maxHeight);
  return Math.min(maxHeight, Math.max(minHeight, nextHeight));
}

interface PanelItem extends LayerRecord {
  node: LayersPanelNode;
  row: FlatLayerRow;
}

function buildPanelItems(
  rows: readonly FlatLayerRow[],
  editable: { rename: boolean; lock: boolean; hide: boolean },
): PanelItem[] {
  const keys: string[] = [];
  return rows.map((row) => {
    const { node } = row;
    keys[row.depth] = row.rowKey;
    return {
      id: row.rowKey,
      parentId: row.depth === 0 ? null : (keys[row.depth - 1] ?? null),
      name: node.name,
      container: layerCanDropInside(
        node,
        row.hasChildren,
        row.canAcceptChildren,
      ),
      hidden: node.hidden === true,
      locked: node.locked === true,
      childrenPending: node.childrenPending === true,
      selectable: node.selectable !== false,
      renamable: editable.rename && node.renamable !== false,
      lockable: editable.lock && node.lockable !== false,
      hideable: editable.hide && node.hideable !== false,
      node,
      row,
    };
  });
}

const SPRING_LOAD_DELAY_MS = 600;
const AUTO_SCROLL_EDGE_PX = 40;
const AUTO_SCROLL_MAX_SPEED_PX = 14;

function LayersPanelImpl(
  {
    pages,
    activePageId,
    activeScreenId,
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
    onPageSelect,
    onAddPage,
    onRenamePage,
    onDeletePage,
    onReorderPages,
    onExpandedIdsChange,
    onSelectionChange,
    onRename,
    onToggleLocked,
    onToggleHidden,
    onHoverLayer,
    onLeaveLayer,
    canMoveLayersToPage,
    onMoveLayersToPage,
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
  const onExpandedIdsChangeRef = useRef(onExpandedIdsChange);
  onExpandedIdsChangeRef.current = onExpandedIdsChange;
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
  const [screenResizeMetrics, setScreenResizeMetrics] = useState({
    min: 0,
    max: 0,
    now: 0,
  });
  const treeRef = useRef<HTMLDivElement>(null);
  const treeHandleRef = useRef<LayerTreeHandle>(null);
  const autoScrollFrameRef = useRef<number | null>(null);
  const autoScrollSpeedRef = useRef(0);
  const dragPayloadRef = useRef<string[] | null>(null);
  const springLoadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [renameNodeId, setRenameNodeId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const [screensExpanded, setScreensExpanded] = useState(true);
  const [typeFilter, setTypeFilter] = useState<ReadonlySet<LayerTypeFilter>>(
    new Set(),
  );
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
  const searching = Boolean(searchQuery.trim()) || typeFilter.size > 0;
  const canRename = Boolean(onRename);
  const canLock = Boolean(onToggleLocked);
  const canHide = Boolean(onToggleHidden);
  const items = useMemo(
    () =>
      buildPanelItems(
        flattenRows(
          roots
            .map((node) => filterNode(node, searchQuery, typeFilter))
            .filter((node): node is LayersPanelNode => Boolean(node)),
          new Set(),
          true,
        ),
        { rename: canRename, lock: canLock, hide: canHide },
      ),
    [canHide, canLock, canRename, roots, searchQuery, typeFilter],
  );
  const itemByKey = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const itemByKeyRef = useRef(itemByKey);
  itemByKeyRef.current = itemByKey;
  const openKeys = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.row.hasChildren &&
            (searching || expandedIdSet.has(item.node.id)),
        )
        .map((item) => item.id),
    [expandedIdSet, items, searching],
  );
  const openKeysRef = useRef(openKeys);
  openKeysRef.current = openKeys;
  const visibleRows = useMemo(() => {
    const open = new Set(openKeys);
    const shown = new Set<string>();
    const rows: FlatLayerRow[] = [];
    for (const item of items) {
      if (
        item.parentId === null ||
        (shown.has(item.parentId) && open.has(item.parentId))
      ) {
        shown.add(item.id);
        rows.push(item.row);
      }
    }
    return rows;
  }, [items, openKeys]);
  const selectedKeys = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.selectable !== false && selectedIdSet.has(item.node.id),
        )
        .map((item) => item.id),
    [items, selectedIdSet],
  );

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
      treeHandleRef.current?.revealItem(selectedScrollRowKey),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [selectedScrollRowKey]);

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

  const handleItemSelect = useCallback(
    (event: LayerSelectEvent) => {
      const item = itemByKeyRef.current.get(event.id);
      if (!item) return;
      selectNode(item.node.id, {
        additive: event.additive,
        range: event.range,
        source: event.source,
      });
    },
    [selectNode],
  );

  const handleItemChange = useCallback(
    (item: PanelItem, change: LayerChange) => {
      if (change.name !== undefined) onRename?.(item.node.id, change.name);
      if (change.hidden !== undefined)
        onToggleHidden?.(item.node.id, change.hidden);
      if (change.locked !== undefined)
        onToggleLocked?.(item.node.id, change.locked);
    },
    [onRename, onToggleHidden, onToggleLocked],
  );

  const handleExpandedChange = useCallback((keys: readonly string[]) => {
    const before = new Set(openKeysRef.current);
    const after = new Set(keys);
    const next = new Set(expandedIdsRef.current);
    for (const key of after) {
      const item = itemByKeyRef.current.get(key);
      if (item && !before.has(key)) next.add(item.node.id);
    }
    for (const key of before) {
      const item = itemByKeyRef.current.get(key);
      if (item && !after.has(key)) next.delete(item.node.id);
    }
    onExpandedIdsChangeRef.current(Array.from(next));
  }, []);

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

  const focusRow = useCallback(
    (layerId: string) => {
      const row = focusableRow(layerId);
      if (row) treeHandleRef.current?.focusItem(row.rowKey);
    },
    [focusableRow],
  );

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
      setRenameNodeId(node.id);
      const nextExpanded = nextAutoExpandedIds({
        selectedAncestorIds: ancestorIds,
        expandedIds: expandedIdsRef.current,
      });
      if (nextExpanded) onExpandedIdsChange(nextExpanded);
      return true;
    },
    [onExpandedIdsChange, onRename, onSearchQueryChange, searchQuery],
  );

  useImperativeHandle(
    ref,
    () => ({ beginRename, focusSearch, canFocusRow, focusRow }),
    [beginRename, focusSearch, canFocusRow, focusRow],
  );

  const renamingKey =
    renameNodeId === null
      ? null
      : (visibleRows.find((row) => row.node.id === renameNodeId)?.rowKey ??
        null);

  const renameSibling = useCallback((item: PanelItem, step: 1 | -1) => {
    const rows = visibleRowsRef.current;
    const index = rows.findIndex((row) => row.rowKey === item.id);
    if (index < 0) return null;
    const ordered =
      step === 1 ? rows.slice(index + 1) : rows.slice(0, index).reverse();
    return (
      ordered.find(
        ({ node }) => node.selectable !== false && node.renamable !== false,
      )?.rowKey ?? null
    );
  }, []);

  const handleRenamingChange = useCallback((key: string | null) => {
    setRenameNodeId(
      key === null ? null : (itemByKeyRef.current.get(key)?.node.id ?? null),
    );
  }, []);

  const pageRows = pages ?? [];
  const showPages = pages !== undefined || Boolean(onAddPage);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [deletingPageId, setDeletingPageId] = useState<string | null>(null);
  const deletingPage = pageRows.find((page) => page.id === deletingPageId);
  const needsDeleteConfirmation = (id: string) =>
    Boolean(pageRows.find((page) => page.id === id)?.frameCount);
  const requestDeletePage = (id: string) => {
    if (needsDeleteConfirmation(id)) {
      setDeletingPageId(id);
    } else {
      onDeletePage?.(id);
    }
  };
  function movePage(id: string, destination: number) {
    const next = pageRows.map((page) => page.id);
    const index = next.indexOf(id);
    if (index < 0 || index === destination) return;
    next.splice(index, 1);
    next.splice(destination, 0, id);
    onReorderPages?.(next);
  }
  function pageCommands(id: string): ContextCommand[][] {
    const index = pageRows.findIndex((page) => page.id === id);
    if (index < 0) return [];
    const groups: ContextCommand[][] = [];
    if (onRenamePage)
      groups.push([
        {
          label: t("layersPanel.menuRename"),
          binding: "$mod+r",
          run: () => setRenamingPageId(id),
        },
      ]);
    if (onReorderPages && pageRows.length > 1) {
      groups.push(
        moveCommands(
          t,
          (destination) => movePage(id, destination),
          index,
          index,
          pageRows.length,
        ),
      );
    }
    if (onDeletePage)
      groups.push([
        {
          label:
            t("layersPanel.delete") + (needsDeleteConfirmation(id) ? "…" : ""),
          binding: "delete",
          disabled: pageRows.length < 2,
          destructive: true,
          run: () => requestDeletePage(id),
        },
      ]);
    return groups;
  }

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
  }, [refreshScreenResizeMetrics, pageRows.length, screenSectionHeight]);

  useEffect(() => {
    if (!activePageId) return;
    const frame = window.requestAnimationFrame(() => {
      screenSectionRef.current
        ?.querySelector<HTMLElement>('[aria-current="page"]')
        ?.scrollIntoView({ block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activePageId, pageRows.length]);

  // The first press keeps the selection's ancestors open; once only they are
  // open, the next press collapses those too.
  const collapseLayers = useCallback(() => {
    onExpandedIdsChange(
      collapsedIds.length < expandedIds.length ? collapsedIds : [],
    );
  }, [collapsedIds, expandedIds.length, onExpandedIdsChange]);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(autoScrollFrameRef.current);
      autoScrollFrameRef.current = null;
    }
    autoScrollSpeedRef.current = 0;
  }, []);

  const runAutoScrollFrame = useCallback(() => {
    const container = treeRef.current;
    const speed = autoScrollSpeedRef.current;
    if (!container || speed === 0) {
      autoScrollFrameRef.current = null;
      return;
    }
    container.scrollTop += speed;
    autoScrollFrameRef.current =
      window.requestAnimationFrame(runAutoScrollFrame);
  }, []);

  const handleTreeDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!dragPayloadRef.current) {
        stopAutoScroll();
        return;
      }
      const container = treeRef.current;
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

  const clearSpringLoad = useCallback(() => {
    if (springLoadTimerRef.current !== null) {
      clearTimeout(springLoadTimerRef.current);
      springLoadTimerRef.current = null;
    }
  }, []);

  const endTreeDrag = useCallback(() => {
    dragPayloadRef.current = null;
    stopAutoScroll();
  }, [stopAutoScroll]);

  useEffect(
    () => () => {
      stopAutoScroll();
      clearSpringLoad();
    },
    [clearSpringLoad, stopAutoScroll],
  );

  const movableIdsFor = useCallback((nodeId: string | undefined) => {
    if (!nodeId) return [];
    const roots = rootsRef.current;
    return getDraggedLayerIdsForRows({
      selectedIds: selectedIdsRef.current,
      nodeId,
      visibleRows: flattenRows(roots, new Set(), true),
      ancestorIdMap: buildAncestorIdMap(roots),
      nodeById: buildLayerNodeMap(roots),
    });
  }, []);

  const handleItemDragStart = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      const draggedIds = movableIdsFor(event.currentTarget.dataset.layerNodeId);
      dragPayloadRef.current = draggedIds;
      if (draggedIds.length > 1) {
        const ghost = document.createElement("div");
        ghost.textContent = t("layersPanel.dragGhostCount", {
          count: draggedIds.length,
        });
        ghost.className =
          "type-label fixed left-[-9999px] top-[-9999px] pointer-events-none select-none whitespace-nowrap rounded-full border border-line bg-surface-raised px-2.5 py-1 leading-none text-fg shadow-lg";
        document.body.appendChild(ghost);
        event.dataTransfer.setDragImage(ghost, -12, -12);
        requestAnimationFrame(() => {
          ghost.remove();
        });
      }
    },
    [movableIdsFor, t],
  );

  const panelIntentFor = useCallback(
    (move: LayerMoveIntent) => {
      const target = itemByKeyRef.current.get(move.targetId);
      const [firstId] = move.ids;
      if (!target || !firstId) return null;
      const draggedIds = (
        dragPayloadRef.current ??
        movableIdsFor(itemByKeyRef.current.get(firstId)?.node.id)
      ).filter((id) => id && id !== target.node.id && !id.startsWith("__"));
      if (draggedIds.length === 0) return null;
      return mapPanelMoveIntentToDomIntent(
        {
          draggedIds,
          targetId: target.node.id,
          placement: move.placement,
          duplicate: move.duplicate,
        },
        target.row,
      );
    },
    [movableIdsFor],
  );

  const handleCanMove = useCallback(
    (move: LayerMoveIntent) => {
      const intent = panelIntentFor(move);
      return intent !== null && (!canMoveLayer || canMoveLayer(intent));
    },
    [canMoveLayer, panelIntentFor],
  );

  const handleMove = useCallback(
    (move: LayerMoveIntent) => {
      const intent = panelIntentFor(move);
      if (intent) onMoveLayer?.(intent);
    },
    [onMoveLayer, panelIntentFor],
  );

  const handleDropTargetChange = useCallback(
    (target: LayerDropTarget | null) => {
      clearSpringLoad();
      if (!target || target.placement !== "inside") return;
      const item = itemByKeyRef.current.get(target.id);
      if (!item?.row.hasChildren || openKeysRef.current.includes(item.id))
        return;
      springLoadTimerRef.current = setTimeout(() => {
        springLoadTimerRef.current = null;
        onExpandedIdsChangeRef.current(
          Array.from(new Set([...expandedIdsRef.current, item.node.id])),
        );
      }, SPRING_LOAD_DELAY_MS);
    },
    [clearSpringLoad],
  );

  const handleContextMenu = useCallback(
    (item: PanelItem, event: MouseEvent<HTMLDivElement>) => {
      if (item.node.selectable === false || !onOpenContextMenu) return;
      event.preventDefault();
      if (!selectedIdsRef.current.includes(item.node.id)) {
        flushSync(() =>
          selectNode(item.node.id, {
            additive: false,
            range: false,
            source: "pointer",
          }),
        );
      }
      onOpenContextMenu({ clientX: event.clientX, clientY: event.clientY });
    },
    [onOpenContextMenu, selectNode],
  );

  const getRowProps = useCallback(
    (item: PanelItem): LayerRowProps => {
      const { node, row } = item;
      const isSelected = selectedIdSet.has(node.id);
      const inSelectedSubtree = row.ancestorIds.some((id) =>
        selectedIdSet.has(id),
      );
      const isActiveScreen =
        node.id === activeScreenId &&
        (node.type === "file" ||
          node.type === "screen" ||
          node.type === "frame");
      const plain = !isSelected && !inSelectedSubtree;
      return {
        "data-layer-node-id": node.id,
        "data-layer-row-button": "",
        className: cn(
          plain && isActiveScreen && "bg-fill-selected",
          plain &&
            !isActiveScreen &&
            hoveredLayerId != null &&
            node.id === hoveredLayerId &&
            "bg-fill-hover",
        ),
      };
    },
    [activeScreenId, hoveredLayerId, selectedIdSet],
  );

  const getActionLabel = useCallback(
    (action: LayerAction) => labels[action],
    [labels],
  );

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
      const action = getSplitPaneKeyAction(event, "horizontal");
      if (action === null) return;
      const section = screenSectionRef.current;
      const panel = layersPanelRef.current;
      if (!section || !panel) return;
      const panelHeight = panel.getBoundingClientRect().height;
      const maxHeight = panelHeight * 0.3;
      const minHeight = Math.min(96, maxHeight);
      const currentHeight = section.getBoundingClientRect().height;
      const nextHeight =
        action === "min"
          ? minHeight
          : action === "max"
            ? maxHeight
            : currentHeight + action * 24;
      event.preventDefault();
      updateScreenSectionHeight(nextHeight);
    },
    [updateScreenSectionHeight],
  );

  return (
    <TooltipProvider delay={300} timeout={400}>
      <aside
        ref={layersPanelRef}
        data-layers-panel
        className={cn(
          "type-body-small flex h-full min-h-0 w-full flex-col overflow-hidden bg-surface-nav text-fg",
          className,
        )}
        aria-label={labels.title}
      >
        {showPages ? (
          <div
            ref={screenSectionRef}
            data-screen-section
            data-hotkeys-scope="text"
            className="flex min-h-0 shrink-0 flex-col overflow-hidden border-b border-line-subtle"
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
            <DesignFileSection
              label={labels.pages}
              expanded={screensExpanded}
              onExpandedChange={setScreensExpanded}
              actions={
                <IconTooltipButton
                  label={labels.addScreen}
                  dataAction="add-page"
                  disabled={!onAddPage}
                  onClick={onAddPage}
                >
                  <PlusIcon aria-hidden="true" />
                </IconTooltipButton>
              }
            >
              <DesignFilePageList
                label={labels.pages}
                pages={pageRows.map((page) => ({
                  id: page.id,
                  title: page.name,
                  label: page.name,
                }))}
                value={activePageId ?? ""}
                onValueChange={(id) => onPageSelect?.(id)}
                renamingId={renamingPageId}
                onRenameRequest={
                  onRenamePage ? (id) => setRenamingPageId(id) : undefined
                }
                onRenameSubmit={(id, name) => {
                  setRenamingPageId(null);
                  onRenamePage?.(id, name);
                }}
                onRenameCancel={() => setRenamingPageId(null)}
                onPageMove={onReorderPages ? movePage : undefined}
                canDropOnPage={() => {
                  const ids = dragPayloadRef.current;
                  return Boolean(
                    ids?.length &&
                    onMoveLayersToPage &&
                    canMoveLayersToPage?.(ids),
                  );
                }}
                onDropOnPage={(pageId) => {
                  const ids = dragPayloadRef.current;
                  endTreeDrag();
                  if (ids) onMoveLayersToPage?.([...ids].reverse(), pageId);
                }}
                onPageKeyDown={(id, event) =>
                  runMenuShortcut(event, pageCommands(id))
                }
                renderMenu={
                  onRenamePage || onReorderPages || onDeletePage
                    ? (page) => (
                        <ContextCommands groups={pageCommands(page.id)} />
                      )
                    : undefined
                }
              />
            </DesignFileSection>
          </div>
        ) : null}

        {showPages && screensExpanded ? (
          <div
            data-screen-section-resizer
            role="separator"
            aria-label={labels.resizeScreens}
            aria-orientation="horizontal"
            aria-valuemin={screenResizeMetrics.min}
            aria-valuemax={screenResizeMetrics.max}
            aria-valuenow={screenResizeMetrics.now}
            tabIndex={0}
            className="group relative z-10 h-2 shrink-0 cursor-row-resize touch-none bg-transparent outline-none focus-visible:bg-fill-brand-subtle"
            onKeyDown={handleScreenResizeKeyDown}
            onPointerCancel={stopScreenResize}
            onPointerDown={handleScreenResizePointerDown}
            onPointerMove={handleScreenResizePointerMove}
            onPointerUp={stopScreenResize}
          ></div>
        ) : null}

        <DesignFileSection
          fill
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
                <MagnifyingGlassIcon aria-hidden="true" />
              </IconTooltipButton>
              <Menu>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <MenuTrigger
                        render={
                          <IconButton
                            type="button"
                            variant="ghost"
                            color="gray"
                            size="md"
                            data-layers-panel-action="filter"
                            aria-label={labels.filterLayers}
                          />
                        }
                      />
                    }
                  >
                    <MixerHorizontalIcon aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipPopup>{labels.filterLayers}</TooltipPopup>
                </Tooltip>
                <MenuPopup size="sm" align="end">
                  {(
                    [
                      ["frame", labels.filterFrames],
                      ["text", labels.filterText],
                      ["component", labels.components],
                    ] as const
                  ).map(([type, label]) => (
                    <MenuCheckboxItem
                      key={type}
                      checked={typeFilter.has(type)}
                      onCheckedChange={(checked) =>
                        setTypeFilter((current) => {
                          const next = new Set(current);
                          if (checked) next.add(type);
                          else next.delete(type);
                          return next;
                        })
                      }
                    >
                      {label}
                    </MenuCheckboxItem>
                  ))}
                  <MenuSeparator />
                  <MenuItem
                    disabled={!hasExpandedRows}
                    onClick={collapseLayers}
                  >
                    {labels.collapseAll}
                  </MenuItem>
                </MenuPopup>
              </Menu>
            </>
          }
        >
          {shouldShowSearch ? (
            <LeftPanelSearchField
              ref={searchInputRef}
              value={searchQuery}
              placeholder={labels.searchPlaceholder}
              clearLabel={labels.clearSearch}
              onValueChange={onSearchQueryChange}
              onEscapeWhenEmpty={() => setSearchOpen(false)}
            />
          ) : null}
          {items.length ? (
            <DesignFileTreeViewport>
              {(height) => (
                <LayerTree
                  ref={treeRef}
                  className="[--layer-tree-surface:var(--surface-nav)]"
                  handle={treeHandleRef}
                  aria-label={labels.title}
                  viewportHeight={height}
                  items={items}
                  selection={selectedKeys}
                  expanded={openKeys}
                  onExpandedChange={handleExpandedChange}
                  onItemSelect={handleItemSelect}
                  typeahead={false}
                  onItemChange={handleItemChange}
                  renaming={renamingKey}
                  onRenamingChange={handleRenamingChange}
                  renameSibling={renameSibling}
                  {...(onMoveLayer ? { onMove: handleMove } : {})}
                  canMove={handleCanMove}
                  getDropPlacement={({ item, offset, expanded, hasChildren }) =>
                    dropPlacementForOffset(
                      offset,
                      item.container === true,
                      expanded && hasChildren,
                    )
                  }
                  onDropTargetChange={handleDropTargetChange}
                  onItemDragStart={handleItemDragStart}
                  onDragOver={handleTreeDragOver}
                  onDragLeave={(event) => {
                    const nextTarget = event.relatedTarget;
                    if (
                      !(nextTarget instanceof Node) ||
                      !event.currentTarget.contains(nextTarget)
                    ) {
                      stopAutoScroll();
                    }
                  }}
                  onDrop={endTreeDrag}
                  onDragEnd={endTreeDrag}
                  onItemHover={(item) => onHoverLayer?.(item.node.id)}
                  onItemLeave={(item) => onLeaveLayer?.(item.node.id)}
                  onItemContextMenu={handleContextMenu}
                  getRowProps={getRowProps}
                  getActionLabel={getActionLabel}
                  renderIcon={({ node }) =>
                    node.icon ?? <MemoLayerGlyph node={node} />
                  }
                  renderLabel={({ node }) => (
                    <bdi>
                      <HighlightedName name={node.name} query={searchQuery} />
                    </bdi>
                  )}
                  renderActions={({ node }) =>
                    layerCanShowBadge(node) && node.badge !== undefined ? (
                      <Badge variant="soft" color="gray" data-persistent="">
                        {node.badge}
                      </Badge>
                    ) : null
                  }
                  showEmptyDisclosure={false}
                  cascadeLocks={false}
                  actionTooltips
                  persistSelectedActions
                />
              )}
            </DesignFileTreeViewport>
          ) : (
            <div className="type-body-small px-4 py-8 text-center text-fg-muted">
              {roots.length > 0 ? labels.noMatches : labels.empty}
            </div>
          )}
        </DesignFileSection>
        {footer ? <div className="shrink-0">{footer}</div> : null}
        <AlertDialog
          open={deletingPage !== undefined}
          onOpenChange={(open) => {
            if (!open) setDeletingPageId(null);
          }}
        >
          <AlertDialogPopup>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("layersPanel.deletePageTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("layersPanel.deletePageDescription", {
                  name: deletingPage?.name ?? "",
                  count: deletingPage?.frameCount ?? 0,
                })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("home.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (deletingPage) onDeletePage?.(deletingPage.id);
                  setDeletingPageId(null);
                }}
              >
                {t("layersPanel.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>
      </aside>
    </TooltipProvider>
  );
}

const LayersPanelWithRef = forwardRef(LayersPanelImpl);
LayersPanelWithRef.displayName = "LayersPanel";
export const LayersPanel = memo(LayersPanelWithRef);

function HighlightedName({ name, query }: { name: string; query: string }) {
  const needle = query.trim().toLowerCase();
  const start = needle ? name.toLowerCase().indexOf(needle) : -1;
  if (start < 0) return <>{name}</>;
  const end = start + needle.length;
  return (
    <>
      {name.slice(0, start)}
      <mark className="rounded-control bg-fill-brand-subtle text-inherit">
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
  onClick?: (() => void) | undefined;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <IconButton
          type="button"
          variant="ghost"
          color="gray"
          size="md"
          data-layers-panel-action={dataAction}
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </IconButton>
      </TooltipTrigger>
      <TooltipPopup>{label}</TooltipPopup>
    </Tooltip>
  );
}

export function LayerGlyph({
  node,
}: {
  node: Pick<
    LayersPanelNode,
    "type" | "layout" | "tagName" | "detail" | "selectionTone"
  >;
}) {
  const tone =
    node.selectionTone ?? (layerNodeIsComponent(node) ? node.type : "object");
  const glyph = renderLayerGlyph(node);
  if (tone === "object") return glyph;
  return (
    <SelectionLabel variant="ghost" tone={tone} showTone aria-hidden="true">
      {glyph}
    </SelectionLabel>
  );
}

function renderLayerGlyph(
  node: Pick<LayersPanelNode, "type" | "layout" | "tagName" | "detail">,
) {
  const common = "size-[var(--design-icon-size)]";
  if (layerNodeUsesImageGlyph(node)) {
    return <ImageIcon className={common} />;
  }
  switch (node.type) {
    case "file":
    case "screen":
      return <FileIcon className={common} />;
    case "frame":
      return (
        <LayoutLayerGlyph node={node} className={common} fallback={FrameIcon} />
      );
    case "group":
      return (
        <LayoutLayerGlyph node={node} className={common} fallback={GroupIcon} />
      );
    case "section":
      return (
        <LayoutLayerGlyph
          node={node}
          className={common}
          fallback={SectionIcon}
        />
      );
    case "component":
    case "instance":
      return <Component1Icon className={common} />;
    case "ellipse":
      return <CircleIcon className={common} />;
    case "board-element":
    case "shape":
    case "rectangle":
      return shapeLayerUsesLayoutGlyph(node) ? (
        <LayoutLayerGlyph node={node} className={common} fallback={FrameIcon} />
      ) : (
        <SquareIcon className={common} />
      );
    case "vector":
      return <Pencil2Icon className={common} />;
    case "line":
      return <SlashIcon className={common} />;
    case "arrow":
      return <ArrowTopRightIcon className={common} />;
    case "polygon":
      return <IconTriangle className={common} />;
    case "star":
      return <StarIcon className={common} />;
    case "text":
      return <TextIcon className={common} />;
    case "image":
      return <ImageIcon className={common} />;
    case "code":
    case "element":
      return node.layout?.isFlexContainer || node.layout?.isGridContainer ? (
        <LayoutLayerGlyph node={node} className={common} fallback={FrameIcon} />
      ) : (
        <CodeIcon className={common} />
      );
    default:
      return <IconArtboard className={common} />;
  }
}

const MemoLayerGlyph = memo(
  LayerGlyph,
  (previous, next) =>
    previous.node.type === next.node.type &&
    previous.node.selectionTone === next.node.selectionTone &&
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
function layerNodeIsComponent(node: Pick<LayersPanelNode, "type">): node is {
  type: "component" | "instance";
} {
  return node.type === "component" || node.type === "instance";
}

function LayoutLayerGlyph({
  node,
  className,
  fallback: Fallback,
}: {
  node: Pick<LayersPanelNode, "layout">;
  className?: string;
  fallback: import("react").ComponentType<{ className?: string }>;
}) {
  if (node.layout?.isGridContainer) {
    return <GridIcon className={className} />;
  }
  if (node.layout?.isFlexContainer) {
    // flex-direction defaults to row when the source doesn't set it.
    return node.layout.flexDirection?.startsWith("column") ? (
      <RowsIcon className={className} />
    ) : (
      <ColumnsIcon className={className} />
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

export function dropPlacementForOffset(
  offset: number,
  canDropInside: boolean,
  isExpandedWithChildren = false,
): LayersPanelMoveIntent["placement"] {
  if (offset < 0.3) return "before";
  if (offset > 0.7) {
    if (canDropInside && isExpandedWithChildren) return "inside";
    return "after";
  }
  return canDropInside ? "inside" : "after";
}
