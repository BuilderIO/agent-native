import {
  ChevronRightIcon,
  EyeClosedIcon,
  EyeOpenIcon,
  LockClosedIcon,
  LockOpen1Icon,
} from "@radix-ui/react-icons";
import * as React from "react";

import { cn } from "../../utils.js";
import { isComposingKey } from "../is-composing-key.js";
import { IconButton } from "./button.js";
import { useControlledValue } from "./controlled-value.js";
import { indexedItem, requireItem } from "./indexed-item.js";
import { Input } from "./input.js";
import {
  selectedAncestorLookup,
  indexLayers,
  visibleLayers,
  createLayerMovePlanner,
  createSiblingMoveTarget,
  planLayerMove,
  resolveLayerMove,
  type LayerRecord,
  type LayerMove,
  type LayerPlacement,
} from "./layer-tree-model.js";
import { activeElementInRoot, surfaceTarget } from "./surface-target.js";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./tooltip.js";

export type {
  LayerRecord,
  LayerMove,
  LayerPlacement,
} from "./layer-tree-model.js";
export type LayerAction =
  | "expand"
  | "collapse"
  | "rename"
  | "show"
  | "hide"
  | "lock"
  | "unlock";
export type LayerMoveDirection = "up" | "down" | "in" | "out";
export type LayerChange = Partial<
  Pick<LayerRecord, "name" | "locked" | "hidden">
>;
export interface LayerSelectEvent {
  id: string;
  range: boolean;
  additive: boolean;
  source: "pointer" | "keyboard";
}
/** A move the host resolves. Only an Alt-modified pointer drop requests duplication. */
export interface LayerMoveIntent extends LayerMove {
  duplicate: boolean;
}
export interface LayerDropTarget {
  id: string;
  placement: LayerPlacement;
}
export interface LayerDropContext<T extends LayerRecord> {
  item: T;
  /** Pointer position within the row, from 0 at the top edge to 1 at the bottom. */
  offset: number;
  expanded: boolean;
  hasChildren: boolean;
}
export interface LayerTreeHandle {
  /** Focus a row, scrolling it into the window first when it is not mounted. */
  focusItem: (id: string) => void;
  /** Scroll a row into view without moving focus. */
  revealItem: (id: string) => void;
}
export type LayerRowProps = Omit<
  React.ComponentPropsWithoutRef<"div">,
  "children"
> & { [attribute: `data-${string}`]: string | number | boolean | undefined };
export interface LayerRowCommands {
  rename: () => void;
  canRename: boolean;
  canMove: (direction: LayerMoveDirection) => boolean;
  move: (direction: LayerMoveDirection) => void;
  tabIndex: number;
}
export interface LayerTreeProps<T extends LayerRecord> extends Omit<
  React.ComponentPropsWithRef<"div">,
  "children" | "onChange"
> {
  /** Opt into a scrollable, windowed tree of uniformly sized rows. Height is in CSS pixels.
   * Set --layer-tree-row-height to change the row size across themes. */
  viewportHeight?: number;
  /** Space, in CSS pixels, above a row, given the visible row before it. */
  rowGapBefore?: (item: T, previous: T) => number;
  /** On mount focus the selected visible row, or the first row when none is selected. */
  autoFocus?: boolean;
  items: readonly T[];
  /** Receives the next list when the tree resolves edits itself. Omit it when the host handles
   * each edit through `onItemChange` and `onMove`. */
  onItemsChange?: (items: T[]) => void;
  /** Receives rename, visibility and lock edits instead of `onItemsChange`. */
  onItemChange?: (item: T, change: LayerChange) => void;
  /** Receives every selection gesture with its modifiers instead of the tree computing the next
   * selection. The host updates `selection`. Enter on a selected row and Control or Command + A are
   * left to the host. */
  onItemSelect?: (event: LayerSelectEvent) => void;
  /** Whether typing characters jumps to the row whose name starts with them. Turn it off when the
   * host binds plain keys to its own shortcuts. */
  typeahead?: boolean;
  /** Receives drops, Alt+arrow moves and row commands instead of `onItemsChange`. */
  onMove?: (move: LayerMoveIntent) => void;
  /** Veto a move during drag, when checking row commands or before committing a move. */
  canMove?: (move: LayerMoveIntent) => boolean;
  /** Reports the row and edge a drag would drop on, or null when there is no target. */
  onDropTargetChange?: (target: LayerDropTarget | null) => void;
  /** Chooses where a drop lands from the pointer position. Defaults to edges and the group center. */
  getDropPlacement?: (context: LayerDropContext<T>) => LayerPlacement;
  /** Runs when a row drag starts, with the ids it moves. Use it to set a drag image. */
  onItemDragStart?: (
    event: React.DragEvent<HTMLDivElement>,
    ids: readonly string[],
  ) => void;
  onItemHover?: (item: T) => void;
  onItemLeave?: (item: T) => void;
  onItemContextMenu?: (
    item: T,
    event: React.MouseEvent<HTMLDivElement>,
  ) => void;
  /** Decorates a row. Its class names merge with the tree's, and data attributes pass through. */
  getRowProps?: (item: T) => LayerRowProps | undefined;
  /** The layer being renamed. Pass it with `onRenamingChange` to start a rename from outside. */
  renaming?: string | null;
  onRenamingChange?: (id: string | null) => void;
  /** Tab in the rename field moves the rename to the id it returns. Return null to keep the default. */
  renameSibling?: (item: T, step: 1 | -1) => string | null;
  /** Show a disclosure on a container that has no children. Defaults to true. */
  showEmptyDisclosure?: boolean;
  /** A locked layer locks everything under it. Set false for locks that only affect their own row. */
  cascadeLocks?: boolean;
  /** Label the visibility and lock toggles in tooltips. Needs a TooltipProvider above the tree. */
  actionTooltips?: boolean;
  /** Keep the toggles visible on selected rows. */
  persistSelectedActions?: boolean;
  /** Exposes imperative focus and scrolling. */
  handle?: React.Ref<LayerTreeHandle>;
  selection?: readonly string[];
  defaultSelection?: readonly string[];
  onSelectionChange?: (ids: readonly string[]) => void;
  expanded?: readonly string[];
  defaultExpanded?: readonly string[];
  onExpandedChange?: (ids: readonly string[]) => void;
  /** Accessible row name. Defaults to the visible layer name. */
  getItemLabel?: (item: T) => string;
  getActionLabel: (action: LayerAction, item: T) => string;
  renderIcon?: (item: T) => React.ReactNode;
  renderLabel?: (item: T) => React.ReactNode;
  renderActions?: (item: T, commands: LayerRowCommands) => React.ReactNode;
}

const windowStep = 4;
const overscan = 3;
const emptySelection: ReadonlySet<string> = new Set();
const arrowMoves = new Map<string, LayerMoveDirection>([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowRight", "in"],
  ["ArrowLeft", "out"],
]);

/** A controlled document hierarchy. Each item has a stable id. Slots supply
 * document-specific icons, labels and supplementary row actions.
 * @import import { LayerTree } from "@agent-native/toolkit/ui/base-ui/layer-tree";
 */
export function LayerTree<T extends LayerRecord>({
  items,
  viewportHeight,
  rowGapBefore,
  autoFocus,
  onItemsChange,
  onItemChange,
  onItemSelect,
  typeahead = true,
  onMove,
  canMove,
  onDropTargetChange,
  getDropPlacement,
  onItemDragStart,
  onItemHover,
  onItemLeave,
  onItemContextMenu,
  getRowProps,
  renaming,
  onRenamingChange,
  renameSibling,
  showEmptyDisclosure = true,
  cascadeLocks = true,
  actionTooltips,
  persistSelectedActions,
  handle,
  selection,
  defaultSelection = [],
  onSelectionChange,
  expanded,
  defaultExpanded = [],
  onExpandedChange,
  getItemLabel,
  getActionLabel,
  renderIcon,
  renderLabel,
  renderActions,
  className,
  ref,
  ...props
}: LayerTreeProps<T>) {
  const index = React.useMemo(
    () => indexLayers(items, cascadeLocks),
    [items, cascadeLocks],
  );
  const [selected, setSelected] = useControlledValue(
    selection,
    defaultSelection,
    onSelectionChange,
  );
  const [opened, setOpened] = useControlledValue(
    expanded,
    defaultExpanded,
    onExpandedChange,
  );
  const open = React.useMemo(() => new Set(opened), [opened]);
  const selectedSet = React.useMemo(() => new Set(selected), [selected]);
  const windowed = viewportHeight !== undefined;
  const indexedSelection = windowed ? emptySelection : selectedSet;
  const hasSelectedAncestor = React.useMemo(() => {
    if (!windowed || !selectedSet.size) return undefined;
    return selectedAncestorLookup(index, selectedSet);
  }, [windowed, selectedSet, index]);
  const rows = React.useMemo(
    () => visibleLayers(index, open, indexedSelection),
    [index, open, indexedSelection],
  );
  const searchName = React.useMemo(() => {
    const names: string[] = [];
    return (position: number) =>
      (names[position] ??= requireItem(rows, position)
        .item.name.normalize()
        .toLocaleLowerCase());
  }, [rows]);
  const [active, setActive] = React.useState<string | null>(null);
  const anchor = React.useRef<string | null>(null);
  const tree = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
    ref,
    () => tree.current,
    [],
  );
  const focusedRow = React.useRef<HTMLDivElement | null>(null);
  const focusedPosition = React.useRef<{ id: string; index: number } | null>(
    null,
  );
  const detachedFocus = React.useRef<{ id: string; position: number } | null>(
    null,
  );
  const elements = React.useRef(new Map<string, HTMLDivElement>());
  const [editing, setEditing] = useControlledValue<string | null>(
    renaming,
    null,
    onRenamingChange,
  );
  const dragSource = React.useRef<string | null>(null);
  const [dragging, setDragging] = React.useState<readonly string[]>([]);
  const [candidate, setDrop] = React.useState<{
    index: typeof index;
    id: string;
    placement: LayerPlacement;
  } | null>(null);
  const siblingMoveTarget = React.useMemo(
    () => createSiblingMoveTarget(index, selectedSet),
    [index, selectedSet],
  );
  const planSelectionMove = React.useMemo(
    () => createLayerMovePlanner(index, selectedSet),
    [index, selectedSet],
  );
  const planDrop = React.useMemo(
    () => createLayerMovePlanner(index, dragging),
    [index, dragging],
  );
  const resolvesMoves = onMove === undefined;
  const drop = React.useMemo(() => {
    if (!candidate || candidate.index === index || !resolvesMoves)
      return candidate;
    return planDrop(candidate.id, candidate.placement) ? candidate : null;
  }, [candidate, index, planDrop, resolvesMoves]);
  const dropId = drop?.id;
  const dropPlacement = drop?.placement;
  const reportDropTarget = React.useRef(onDropTargetChange);
  reportDropTarget.current = onDropTargetChange;
  React.useEffect(() => {
    reportDropTarget.current?.(
      dropId === undefined || dropPlacement === undefined
        ? null
        : { id: dropId, placement: dropPlacement },
    );
  }, [dropId, dropPlacement]);
  const search = React.useRef({ prefix: "", at: 0 });
  const rowMeasure = React.useRef<HTMLDivElement>(null);
  const [rowHeight, setRowHeight] = React.useState(32);
  const [windowAnchor, setWindowAnchor] = React.useState(0);
  const latestAnchor = React.useRef(0);
  const updateWindow = React.useCallback((offset: number, height: number) => {
    const next = Math.max(
      0,
      Math.floor(offset / (height * windowStep)) * windowStep,
    );
    if (next !== latestAnchor.current) {
      latestAnchor.current = next;
      setWindowAnchor(next);
    }
  }, []);
  const pendingFocus = React.useRef<string | null>(null);
  const tops: number[] = [];
  let listHeight = 0;
  rows.forEach((row, i) => {
    const previous = i > 0 ? rows[i - 1] : undefined;
    if (previous) listHeight += rowGapBefore?.(row.item, previous.item) ?? 0;
    tops.push(listHeight);
    listHeight += rowHeight;
  });
  const gapRows = Math.ceil((listHeight - rows.length * rowHeight) / rowHeight);
  const rowIndices = React.useMemo(
    () => new Map(rows.map((row, i) => [row.item.id, i])),
    [rows],
  );
  type Row = (typeof rows)[number];
  const lockedOf = (row: Row) =>
    cascadeLocks ? row.locked : row.item.locked === true;
  const canRename = (row: Row) =>
    row.item.renamable ?? (!row.item.fixed && !lockedOf(row));
  const expandable = (item: T) =>
    item.container === true &&
    (showEmptyDisclosure ||
      index.children.has(item.id) ||
      item.childrenPending === true);
  React.useLayoutEffect(() => {
    const previous = focusedPosition.current;
    if (!previous) return;
    const position = rowIndices.get(previous.id);
    if (position === undefined || position === previous.index) return;
    focusedPosition.current = { id: previous.id, index: position };
    const row = elements.current.get(previous.id);
    if (row?.contains(activeElementInRoot(row)))
      row.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [rowIndices]);
  React.useLayoutEffect(() => {
    const probe = rowMeasure.current;
    if (!probe) return;
    function measure() {
      const height = probe
        ? Number.parseFloat(getComputedStyle(probe).height)
        : 0;
      if (height > 0) {
        setRowHeight(height);
        updateWindow(tree.current?.scrollTop ?? 0, height);
      }
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(probe);
    return () => observer.disconnect();
  }, [windowed, updateWindow]);
  const focusId = React.useMemo(() => {
    if (active !== null && rowIndices.has(active)) return active;
    let first = Infinity;
    for (const id of selectedSet) {
      const i = rowIndices.get(id);
      if (i !== undefined && i < first) first = i;
      if (first === 0) break;
    }
    return indexedItem(rows, first === Infinity ? 0 : first)?.item.id;
  }, [active, rowIndices, rows, selectedSet]);
  const focusOnMount = React.useRef(autoFocus);
  const focusedEmptyTree = React.useRef(false);
  React.useLayoutEffect(() => {
    if (dragSource.current !== null && !rowIndices.has(dragSource.current))
      endDrag();
    if (toggleDrag.current && !rowIndices.has(toggleDrag.current.id))
      endToggleDrag();
    const detached = detachedFocus.current;
    detachedFocus.current = null;
    const root = tree.current;
    if (focusedRow.current && !focusedRow.current.isConnected)
      focusedRow.current = null;
    if (editing !== null) {
      const position = rowIndices.get(editing);
      const row =
        position === undefined ? undefined : requireItem(rows, position);
      if (!row || !canRename(row)) {
        setEditing(null);
        if (
          position !== undefined &&
          root &&
          elements.current.get(editing)?.contains(activeElementInRoot(root))
        ) {
          pendingFocus.current = editing;
          return;
        }
      }
    }
    if (
      root &&
      detached &&
      !rowIndices.has(detached.id) &&
      root.ownerDocument.activeElement === root.ownerDocument.body
    ) {
      let parent = index.byId.get(detached.id)?.parentId;
      while (parent != null && !rowIndices.has(parent))
        parent = index.byId.get(parent)?.parentId;
      const next =
        parent ?? rows[Math.min(detached.position, rows.length - 1)]?.item.id;
      if (next) focus(next);
      else {
        focusedRow.current = null;
        focusedEmptyTree.current = true;
        root.focus();
      }
      return;
    }
    const id =
      pendingFocus.current ??
      (focusOnMount.current ||
      (focusedEmptyTree.current && root && activeElementInRoot(root) === root)
        ? focusId
        : undefined);
    focusOnMount.current = false;
    if (rows.length) focusedEmptyTree.current = false;
    if (id) elements.current.get(id)?.focus();
    pendingFocus.current = null;
  });
  function scrollToRow(id: string) {
    const root = tree.current;
    const position = rowIndices.get(id);
    if (windowed && root && position !== undefined) {
      const top = tops[position] ?? position * rowHeight;
      const bottom = top + rowHeight;
      const offset = root.scrollTop;
      const height = root.clientHeight;
      if (top < offset || bottom > offset + height) {
        root.scrollTop = top < offset ? top : bottom - height;
        updateWindow(root.scrollTop, rowHeight);
      }
    }
  }
  function focus(id: string) {
    setActive(id);
    const mounted = elements.current.get(id);
    if (mounted) {
      mounted.focus();
      return;
    }
    pendingFocus.current = id;
    scrollToRow(id);
  }
  function reveal(id: string) {
    const mounted = elements.current.get(id);
    if (mounted)
      mounted.scrollIntoView({ block: "nearest", inline: "nearest" });
    else scrollToRow(id);
  }
  const api = React.useRef({ focus, reveal });
  api.current = { focus, reveal };
  React.useImperativeHandle(
    handle,
    () => ({
      focusItem: (id) => api.current.focus(id),
      revealItem: (id) => api.current.reveal(id),
    }),
    [],
  );
  React.useEffect(() => {
    if (editing !== null && windowed) api.current.reveal(editing);
  }, [editing, windowed]);
  function toggle(id: string, subtree = false) {
    const ids = new Set([id]);
    if (subtree) {
      const pending = [id];
      for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        for (const child of index.children.get(next) ?? []) {
          if (!index.children.has(child.id)) continue;
          ids.add(child.id);
          pending.push(child.id);
        }
      }
    }
    setOpened(
      open.has(id)
        ? opened.filter((v) => !ids.has(v))
        : [...opened, ...Array.from(ids).filter((v) => !open.has(v))],
    );
  }
  function patch(id: string, change: LayerChange) {
    if (onItemChange) {
      const item = index.byId.get(id);
      if (item) onItemChange(item, change);
      return;
    }
    onItemsChange?.(items.map((n) => (n.id === id ? { ...n, ...change } : n)));
  }
  const toggleDrag = React.useRef<{
    id: string;
    kind: "hidden" | "locked";
    value: boolean;
    applied: Set<string>;
    clear: () => void;
  } | null>(null);
  const [toggling, setToggling] = React.useState(false);
  function endToggleDrag() {
    const drag = toggleDrag.current;
    if (!drag) return;
    toggleDrag.current = null;
    setToggling(false);
    const view = tree.current?.ownerDocument.defaultView ?? window;
    for (const type of [
      "mouseup",
      "pointerup",
      "pointercancel",
      "lostpointercapture",
      "blur",
    ])
      view.removeEventListener(type, drag.clear, true);
  }
  React.useEffect(() => endToggleDrag, []);
  function beginToggleDrag(
    kind: "hidden" | "locked",
    value: boolean,
    id: string,
  ) {
    endToggleDrag();
    const drag = {
      id,
      kind,
      value,
      applied: new Set([id]),
      clear: endToggleDrag,
    };
    toggleDrag.current = drag;
    setToggling(true);
    const view = tree.current?.ownerDocument.defaultView ?? window;
    for (const type of [
      "mouseup",
      "pointerup",
      "pointercancel",
      "lostpointercapture",
      "blur",
    ])
      view.addEventListener(type, drag.clear, true);
  }
  function applyToggleDrag(item: T, row: HTMLElement, clientX: number) {
    const drag = toggleDrag.current;
    if (!drag || drag.applied.has(item.id)) return;
    const button = row.querySelector<HTMLButtonElement>(
      `[data-layer-toggle="${drag.kind}"]`,
    );
    if (!button || button.disabled) return;
    const bounds = button.getBoundingClientRect();
    if (bounds.width <= 0 || clientX < bounds.left || clientX > bounds.right)
      return;
    drag.applied.add(item.id);
    if ((item[drag.kind] === true) !== drag.value)
      patch(item.id, { [drag.kind]: drag.value });
  }
  function pick(
    id: string,
    range: boolean,
    add: boolean,
    source: LayerSelectEvent["source"] = "pointer",
  ) {
    const to = rowIndices.get(id);
    if (to === undefined || index.byId.get(id)?.selectable === false) return;
    if (onItemSelect) {
      onItemSelect({ id, range, additive: add, source });
      return;
    }
    if (range) {
      let from =
        anchor.current === null ? undefined : rowIndices.get(anchor.current);
      if (from === undefined) {
        anchor.current = focusId ?? id;
        from = rowIndices.get(anchor.current) ?? to;
      }
      const ids: string[] = [];
      const last = Math.max(from, to);
      for (let i = Math.min(from, to); i <= last; i++) {
        const { item } = requireItem(rows, i);
        if (item.selectable !== false) ids.push(item.id);
      }
      setSelected(add ? [...new Set([...selected, ...ids])] : ids);
    } else {
      anchor.current = id;
      setSelected(
        add
          ? selectedSet.has(id)
            ? selected.filter((v) => v !== id)
            : [...selected, id]
          : [id],
      );
    }
  }
  function moveIds(id: string) {
    return selectedSet.has(id) ? selected : [id];
  }
  function relativeMove(
    item: T,
    direction: LayerMoveDirection,
  ): LayerMove | null {
    const ids = moveIds(item.id);
    if (direction === "out")
      return item.parentId === null
        ? null
        : { ids, targetId: item.parentId, placement: "after" };
    const step = direction === "up" || direction === "in" ? -1 : 1;
    const target = siblingMoveTarget(item, step);
    if (!target) return null;
    return {
      ids,
      targetId: target.id,
      placement: direction === "in" ? "inside" : step < 0 ? "before" : "after",
    };
  }
  function relativeIntent(
    item: T,
    direction: LayerMoveDirection,
  ): LayerMoveIntent | null {
    if (!onMove && !onItemsChange) return null;
    const move = relativeMove(item, direction);
    if (!move) return null;
    const plan =
      move.ids === selected
        ? planSelectionMove(move.targetId, move.placement)
        : planLayerMove(index, move);
    if (!plan) return null;
    const intent = { ...move, duplicate: false };
    return canMove?.(intent) === false ? null : intent;
  }
  function commitMove(move: LayerMoveIntent) {
    const next = onMove ? null : resolveLayerMove(index, move);
    if (move.placement === "inside" && !open.has(move.targetId))
      setOpened([...opened, move.targetId]);
    if (onMove) onMove(move);
    else if (next) onItemsChange?.(next);
  }
  function moveRelative(item: T, direction: LayerMoveDirection) {
    const move = relativeIntent(item, direction);
    if (!move) return;
    focus(item.id);
    commitMove(move);
  }
  function ownsRowClick(event: React.MouseEvent<HTMLDivElement>) {
    return (
      !event.defaultPrevented &&
      surfaceTarget(
        event.currentTarget,
        event.target,
        "[data-layer-actions]",
      ) !== null
    );
  }
  function keyboard(event: React.KeyboardEvent<HTMLDivElement>, i: number) {
    if (
      event.defaultPrevented ||
      event.currentTarget !== event.target ||
      isComposingKey(event)
    )
      return;
    const row = indexedItem(rows, i);
    if (!row) return;
    const { item } = row;
    const id = item.id;
    let key = event.key;
    if (
      (key === "ArrowLeft" || key === "ArrowRight") &&
      event.currentTarget.matches(":dir(rtl)")
    ) {
      key = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
    }
    const altGraphText =
      event.getModifierState("AltGraph") &&
      /^.$/u.test(key.normalize()) &&
      key !== " ";
    const command = event.metaKey || (event.ctrlKey && !altGraphText);
    if (event.altKey && !altGraphText) {
      const direction = arrowMoves.get(key);
      if (!direction || command || event.shiftKey) return;
      if (!onMove && !onItemsChange) return;
      event.preventDefault();
      moveRelative(item, direction);
      return;
    }
    if (
      !onItemSelect &&
      (key === "a" || key === "A") &&
      event.ctrlKey !== event.metaKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      search.current.prefix = "";
      anchor.current = id;
      const selectable = rows
        .filter((candidate) => candidate.item.selectable !== false)
        .map((candidate) => candidate.item.id);
      if (
        !event.repeat &&
        (selectedSet.size !== selectable.length ||
          selected.some((layer) => !rowIndices.has(layer)))
      )
        setSelected(selectable);
      return;
    }
    let next: T | undefined;
    switch (key) {
      case "ArrowDown":
        next = rows[Math.min(rows.length - 1, i + 1)]?.item;
        break;
      case "ArrowUp":
        next = rows[Math.max(0, i - 1)]?.item;
        break;
      case "PageDown":
      case "PageUp": {
        const root = tree.current;
        if (!windowed || !root || command) return;
        const pageRows = Math.max(1, Math.floor(root.clientHeight / rowHeight));
        const offset = key === "PageDown" ? pageRows : -pageRows;
        const target = Math.max(0, Math.min(rows.length - 1, i + offset));
        root.scrollTop += (target - i) * rowHeight;
        updateWindow(root.scrollTop, rowHeight);
        next = rows[target]?.item;
        break;
      }
      case "Home":
        next = rows[0]?.item;
        break;
      case "End":
        next = rows.at(-1)?.item;
        break;
      case "ArrowRight":
        if (expandable(item) && !open.has(id)) toggle(id);
        else next = index.children.get(id)?.[0];
        break;
      case "ArrowLeft":
        if (expandable(item) && open.has(id)) toggle(id);
        else if (item.parentId !== null) next = index.byId.get(item.parentId);
        break;
      case "Enter":
      case " ":
        if (onItemSelect && key === "Enter" && selectedSet.has(id)) return;
        pick(id, event.shiftKey, command, "keyboard");
        break;
      case "F2":
        if (canRename(row)) setEditing(id);
        break;
      default: {
        const character = key.normalize();
        if (!typeahead || command || !/^.$/u.test(character)) return;
        const now = performance.now();
        const letter = character.toLocaleLowerCase();
        const previous =
          now - search.current.at < 700 ? search.current.prefix : "";
        const prefix =
          previous === letter ? letter : (previous + letter).normalize();
        search.current = { at: now, prefix };
        const start = previous && previous !== letter ? i : i + 1;
        for (let step = 0; step < rows.length; step++) {
          const position = (start + step) % rows.length;
          if (searchName(position).startsWith(prefix)) {
            focus(requireItem(rows, position).item.id);
            break;
          }
        }
        event.preventDefault();
        return;
      }
    }
    search.current.prefix = "";
    event.preventDefault();
    if (next) {
      if (event.shiftKey) pick(next.id, true, command, "keyboard");
      focus(next.id);
    }
  }
  function placement(event: React.DragEvent, item: T): LayerPlacement {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientY - rect.top) / rect.height;
    if (getDropPlacement)
      return getDropPlacement({
        item,
        offset: ratio,
        expanded: open.has(item.id),
        hasChildren: index.children.has(item.id),
      });
    return item.container && ratio >= 0.25 && ratio <= 0.75
      ? "inside"
      : ratio < 0.5
        ? "before"
        : "after";
  }
  function dropAllowed(
    id: string,
    placement: LayerPlacement,
    duplicate: boolean,
  ) {
    if (index.byId.get(id)?.selectable === false) return false;
    if (resolvesMoves ? !planDrop(id, placement) : dragging.includes(id))
      return false;
    return (
      canMove?.({ ids: dragging, targetId: id, placement, duplicate }) !== false
    );
  }
  function endDrag() {
    dragSource.current = null;
    setDragging([]);
    setDrop(null);
  }
  const maxScroll = Math.max(0, listHeight - (viewportHeight ?? 0));
  const start = Math.max(
    0,
    Math.min(windowAnchor, Math.floor(maxScroll / rowHeight)) -
      overscan -
      gapRows,
  );
  const end = Math.min(
    rows.length,
    start +
      Math.ceil((viewportHeight ?? 0) / rowHeight) +
      2 * overscan +
      gapRows +
      windowStep,
  );
  const inView = windowed
    ? Array.from({ length: end - start }, (_, n) => start + n)
    : [];
  if (windowed) {
    for (const id of [focusId, editing, dragSource.current]) {
      const i = id == null ? undefined : rowIndices.get(id);
      if (i !== undefined && !inView.includes(i)) inView.push(i);
    }
    inView.sort((a, b) => a - b);
  }
  return (
    <div
      {...props}
      ref={tree}
      tabIndex={
        props.tabIndex ??
        (!rows.length || focusedEmptyTree.current ? -1 : undefined)
      }
      data-windowed={windowed || undefined}
      style={
        windowed ? { ...props.style, height: viewportHeight } : props.style
      }
      onScroll={
        windowed
          ? (event) => {
              updateWindow(event.currentTarget.scrollTop, rowHeight);
              props.onScroll?.(event);
            }
          : props.onScroll
      }
      role="tree"
      aria-multiselectable="true"
      className={cn("layer-tree", className)}
      onDragLeave={(event) => {
        props.onDragLeave?.(event);
        if (
          !event.currentTarget.contains(
            event.relatedTarget instanceof Node ? event.relatedTarget : null,
          )
        )
          setDrop(null);
      }}
    >
      {windowed && (
        <div ref={rowMeasure} className="layer-tree-measure" aria-hidden />
      )}
      {windowed && <div aria-hidden style={{ height: listHeight }} />}
      {Array.from(windowed ? inView : rows.keys(), (i) => {
        const row = requireItem(rows, i);
        const { item, depth, position, count, selectedAncestor } = row;
        const parentLocked = cascadeLocks && row.parentLocked;
        const locked = lockedOf(row);
        const id = item.id;
        const edit = editing === id;
        const tab = focusId === id ? 0 : -1;
        const selectable = item.selectable !== false;
        const selected = selectable && selectedSet.has(id);
        const selectedAt = (index: number) => {
          if (index < 0 || index >= rows.length) return false;
          const neighbor = rows.at(index)?.item;
          return (
            neighbor &&
            neighbor.selectable !== false &&
            selectedSet.has(neighbor.id)
          );
        };
        const expands = expandable(item);
        const extra = getRowProps?.(item);
        const toggles = (kind: "hidden" | "locked") => {
          const on = kind === "hidden" ? item.hidden === true : locked;
          const label = getActionLabel(
            kind === "hidden" ? (on ? "show" : "hide") : on ? "unlock" : "lock",
            item,
          );
          const change = (value: boolean) =>
            patch(
              id,
              kind === "hidden" ? { hidden: value } : { locked: value },
            );
          const button = (
            <IconButton
              type="button"
              size="md"
              variant="ghost"
              color="gray"
              tabIndex={tab}
              aria-label={label}
              disabled={kind === "locked" && parentLocked}
              draggable={false}
              data-layer-toggle={kind}
              data-persistent={
                on ||
                (persistSelectedActions && selectedSet.has(id)) ||
                undefined
              }
              onMouseDown={(event) => {
                if (event.button !== 0 || event.currentTarget.disabled) return;
                event.preventDefault();
                event.stopPropagation();
                change(!on);
                beginToggleDrag(kind, !on, id);
              }}
              onClick={(event) => {
                if (event.detail !== 0) return;
                event.stopPropagation();
                change(!on);
              }}
            >
              {kind === "hidden" ? (
                on ? (
                  <EyeClosedIcon aria-hidden />
                ) : (
                  <EyeOpenIcon aria-hidden />
                )
              ) : on ? (
                <LockClosedIcon aria-hidden />
              ) : (
                <LockOpen1Icon aria-hidden />
              )}
            </IconButton>
          );
          return actionTooltips ? (
            <Tooltip>
              <TooltipTrigger render={button} />
              <TooltipPopup>{label}</TooltipPopup>
            </Tooltip>
          ) : (
            button
          );
        };
        return (
          <div
            {...extra}
            key={id}
            ref={(el) => {
              if (el) elements.current.set(id, el);
              else {
                const node = elements.current.get(id);
                if (
                  node &&
                  focusedRow.current === node &&
                  node.contains(activeElementInRoot(node))
                )
                  detachedFocus.current = { id, position: i };
                elements.current.delete(id);
              }
            }}
            role="treeitem"
            tabIndex={tab}
            aria-label={getItemLabel?.(item) ?? item.name}
            aria-level={depth + 1}
            aria-posinset={position}
            aria-setsize={count}
            aria-selected={selectable ? selected : undefined}
            data-joined-start={(selected && selectedAt(i - 1)) || undefined}
            data-joined-end={(selected && selectedAt(i + 1)) || undefined}
            aria-expanded={expands ? open.has(id) : undefined}
            data-in-selection={
              (hasSelectedAncestor?.(item) ?? selectedAncestor) || undefined
            }
            data-hidden={item.hidden || undefined}
            data-drop={drop?.id === id ? drop.placement : undefined}
            className={cn("layer-tree-row", extra?.className)}
            style={
              {
                ...extra?.style,
                "--layer-depth": depth,
                top: windowed ? tops[i] : undefined,
              } as React.CSSProperties
            }
            onKeyDown={(e) => keyboard(e, i)}
            onFocus={(event) => {
              focusedRow.current = event.currentTarget;
              focusedPosition.current = { id, index: i };
              setActive(id);
            }}
            onClick={(e) => {
              if (!ownsRowClick(e)) return;
              focus(id);
              pick(id, e.shiftKey, e.ctrlKey || e.metaKey, "pointer");
            }}
            onDoubleClick={(e) => {
              if (canRename(row) && ownsRowClick(e)) setEditing(id);
            }}
            onContextMenu={(e) => onItemContextMenu?.(item, e)}
            onMouseEnter={(e) => {
              onItemHover?.(item);
              applyToggleDrag(item, e.currentTarget, e.clientX);
            }}
            onMouseMove={(e) =>
              applyToggleDrag(item, e.currentTarget, e.clientX)
            }
            onMouseLeave={() => onItemLeave?.(item)}
            draggable={
              (onMove !== undefined || onItemsChange !== undefined) &&
              selectable &&
              !item.fixed &&
              !locked &&
              !edit &&
              !toggling
            }
            onDragStart={(e) => {
              if (toggleDrag.current) {
                e.preventDefault();
                return;
              }
              if (e.target !== e.currentTarget || e.defaultPrevented) return;
              const ids = moveIds(id);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", item.name);
              onItemDragStart?.(e, ids);
              dragSource.current = id;
              setDragging(ids);
              if (!selectedSet.has(id) && !onItemSelect) pick(id, false, false);
            }}
            onDragEnd={(e) => {
              if (e.target === e.currentTarget) endDrag();
            }}
            onDragOver={(e) => {
              if (!dragging.length) return;
              const p = placement(e, item);
              if (
                drop?.id === id &&
                drop.placement === p &&
                (resolvesMoves || !canMove)
              ) {
                e.preventDefault();
                return;
              }
              if (!dropAllowed(id, p, e.altKey)) {
                setDrop(null);
                return;
              }
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDrop({ index, id, placement: p });
            }}
            onDrop={(e) => {
              if (!dragging.length) return;
              e.preventDefault();
              const move = {
                ids: dragging,
                targetId: id,
                placement: placement(e, item),
              };
              const duplicate = onMove !== undefined && e.altKey;
              if (dropAllowed(id, move.placement, duplicate))
                commitMove({ ...move, duplicate });
              endDrag();
            }}
          >
            <span className="layer-tree-disclosure">
              {expands && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={getActionLabel(
                    open.has(id) ? "collapse" : "expand",
                    item,
                  )}
                  onClick={(event) => {
                    focus(id);
                    toggle(id, event.altKey);
                  }}
                >
                  <ChevronRightIcon aria-hidden />
                </button>
              )}
            </span>
            {renderIcon && (
              <span className="layer-tree-icon" aria-hidden>
                {renderIcon(item)}
              </span>
            )}
            {edit ? (
              <NameEditor
                item={item}
                label={getActionLabel("rename", item)}
                preventScroll={windowed}
                step={(direction) => renameSibling?.(item, direction) ?? null}
                finish={(value, restore, nextId) => {
                  setEditing(nextId);
                  if (value && value !== item.name) patch(id, { name: value });
                  if (restore) focus(id);
                }}
              />
            ) : (
              <span className="layer-tree-label" title={item.name}>
                {renderLabel?.(item) ?? <bdi>{item.name}</bdi>}
              </span>
            )}
            {!edit && (
              <span className="layer-tree-actions" data-layer-actions="">
                {renderActions?.(item, {
                  tabIndex: tab,
                  canRename: canRename(row),
                  rename: () => {
                    if (canRename(row)) setEditing(id);
                  },
                  canMove: (direction) =>
                    relativeIntent(item, direction) !== null,
                  move: (direction) => moveRelative(item, direction),
                })}
                {!item.fixed && item.hideable !== false && toggles("hidden")}
                {!item.fixed && item.lockable !== false && toggles("locked")}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NameEditor({
  item,
  label,
  preventScroll,
  step,
  finish,
}: {
  item: LayerRecord;
  label: string;
  preventScroll: boolean;
  step: (direction: 1 | -1) => string | null;
  finish: (name: string | null, restore: boolean, next: string | null) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const finished = React.useRef(false);
  const field = React.useRef<HTMLInputElement>(null);
  React.useLayoutEffect(() => {
    field.current?.focus({ preventScroll });
  }, []);
  function done(save: boolean, restore: boolean, next: string | null = null) {
    if (!finished.current) {
      finished.current = true;
      finish(save && draft !== null ? draft.trim() : null, restore, next);
    }
  }
  return (
    <Input
      ref={field}
      aria-label={label}
      dir="auto"
      size="sm"
      value={draft ?? item.name}
      onFocus={(e) => e.target.select()}
      onChange={(e) =>
        setDraft(e.target.value === item.name ? null : e.target.value)
      }
      onBlur={() => done(true, false)}
      onKeyDown={(e) => {
        if (e.defaultPrevented || isComposingKey(e)) return;
        if (e.key === "Enter" || e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          done(e.key === "Enter", true);
        } else if (e.key === "Tab") {
          const next = step(e.shiftKey ? -1 : 1);
          if (next === null) return;
          e.preventDefault();
          e.stopPropagation();
          done(true, false, next);
        }
      }}
    />
  );
}
