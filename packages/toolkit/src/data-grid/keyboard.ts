export type DataGridKeyInput = {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing?: boolean;
};

export type DataGridMoveDirection = "up" | "down" | "left" | "right";

export type DataGridKeyIntent =
  | { kind: "move"; direction: DataGridMoveDirection }
  | { kind: "edge"; edge: "row-start" | "row-end" }
  | { kind: "tab"; direction: "next" | "previous" }
  | { kind: "edit" }
  | { kind: "type" }
  | { kind: "open" }
  | { kind: "new-row" }
  | { kind: "inner" }
  | { kind: "step-out" };

const MOVE_KEYS = new Map<string, DataGridMoveDirection>([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
]);

export function dataGridKeyIntent(
  event: DataGridKeyInput,
): DataGridKeyIntent | null {
  if (event.isComposing || event.key === "Process" || event.key === "Dead") {
    return { kind: "type" };
  }
  if (event.key === "Enter") {
    if (event.altKey) return null;
    if (event.ctrlKey || event.metaKey) return { kind: "open" };
    if (event.shiftKey) return { kind: "new-row" };
    return { kind: "edit" };
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  const direction = MOVE_KEYS.get(event.key);
  if (direction) return { kind: "move", direction };
  switch (event.key) {
    case "Home":
      return { kind: "edge", edge: "row-start" };
    case "End":
      return { kind: "edge", edge: "row-end" };
    case "Tab":
      return { kind: "tab", direction: event.shiftKey ? "previous" : "next" };
    case " ":
      return { kind: "edit" };
    case "F2":
      return { kind: "inner" };
    case "Escape":
      return { kind: "step-out" };
  }
  return [...event.key].length === 1 ? { kind: "type" } : null;
}

export type DataGridPosition = { row: number; column: number };

export type DataGridStep = DataGridPosition | "before" | "after";

export function dataGridStep(
  position: DataGridPosition,
  intent: Extract<DataGridKeyIntent, { kind: "move" | "edge" | "tab" }>,
  shape: { rows: number; columns: (row: number) => number },
): DataGridStep {
  const last = Math.max(0, shape.rows - 1);
  const row = Math.min(Math.max(0, position.row), last);
  const lastColumn = (index: number) => Math.max(0, shape.columns(index) - 1);
  const column = Math.min(Math.max(0, position.column), lastColumn(row));
  if (intent.kind === "edge") {
    return { row, column: intent.edge === "row-start" ? 0 : lastColumn(row) };
  }
  if (intent.kind === "tab") {
    if (intent.direction === "next") {
      if (column < lastColumn(row)) return { row, column: column + 1 };
      return row < last ? { row: row + 1, column: 0 } : "after";
    }
    if (column > 0) return { row, column: column - 1 };
    return row > 0 ? { row: row - 1, column: lastColumn(row - 1) } : "before";
  }
  switch (intent.direction) {
    case "up":
      return row > 0
        ? { row: row - 1, column: Math.min(column, lastColumn(row - 1)) }
        : { row, column };
    case "down":
      return row < last
        ? { row: row + 1, column: Math.min(column, lastColumn(row + 1)) }
        : { row, column };
    case "left":
      return { row, column: Math.max(0, column - 1) };
    case "right":
      return { row, column: Math.min(lastColumn(row), column + 1) };
  }
}

export function dataGridPrefixFirst<T>(
  items: readonly T[],
  query: string,
  label: (item: T) => string,
): T[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [...items];
  const starts: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    (label(item).trim().toLocaleLowerCase().startsWith(needle)
      ? starts
      : rest
    ).push(item);
  }
  return [...starts, ...rest];
}

function physicalOverlap(
  cell: HTMLElement,
  rtl: boolean,
): { left: number; right: number } | null {
  const row = cell.parentElement;
  if (!row || getComputedStyle(cell).position === "sticky") return null;
  let edge: number | null = null;
  for (const sibling of Array.from(row.children)) {
    if (sibling === cell) break;
    if (!(sibling instanceof HTMLElement)) continue;
    if (getComputedStyle(sibling).position !== "sticky") continue;
    const rect = sibling.getBoundingClientRect();
    if (rect.width === 0) continue;
    edge = rtl
      ? Math.min(edge ?? rect.left, rect.left)
      : Math.max(edge ?? rect.right, rect.right);
  }
  if (edge === null) return null;
  return rtl
    ? { left: Number.NEGATIVE_INFINITY, right: edge }
    : { left: edge, right: Number.POSITIVE_INFINITY };
}

export function dataGridRevealCell(
  cell: HTMLElement,
  {
    scroller,
    stickyTop,
  }: { scroller: HTMLElement | null; stickyTop?: HTMLElement | null },
) {
  if (typeof cell.scrollIntoView === "function") {
    cell.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  if (!scroller) return;
  const view = scroller.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  const rtl = getComputedStyle(scroller).direction === "rtl";
  if (scroller.scrollWidth > scroller.clientWidth + 1) {
    const sticky = physicalOverlap(cell, rtl);
    const left = Math.max(view.left, sticky?.left ?? view.left);
    const right = Math.min(
      view.left + scroller.clientWidth,
      sticky?.right ?? Number.POSITIVE_INFINITY,
    );
    let delta = 0;
    if (rtl) {
      if (rect.right > right) delta = rect.right - right;
      else if (rect.left < left)
        delta = Math.max(rect.left - left, rect.right - right);
    } else if (rect.left < left) {
      delta = rect.left - left;
    } else if (rect.right > right) {
      delta = Math.min(rect.right - right, rect.left - left);
    }
    if (delta !== 0) scroller.scrollLeft += delta;
  }
  if (scroller.scrollHeight > scroller.clientHeight + 1) {
    const headerBottom = stickyTop?.getBoundingClientRect().bottom ?? view.top;
    const top = Math.max(view.top, headerBottom);
    const bottom = view.top + scroller.clientHeight;
    if (rect.top < top) scroller.scrollTop += rect.top - top;
    else if (rect.bottom > bottom) {
      scroller.scrollTop += Math.min(rect.bottom - bottom, rect.top - top);
    }
  }
}

const TABBABLE =
  "a[href], area[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable='true']";

function isTabbable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element.tabIndex < 0) return false;
  if ("disabled" in element && element.disabled === true) return false;
  if (element.closest("[inert], [aria-hidden='true']")) return false;
  if (element.getClientRects().length === 0) return false;
  return getComputedStyle(element).visibility !== "hidden";
}

export function dataGridTabbableBeyond(
  from: Element,
  direction: "forward" | "backward",
  skip: (element: HTMLElement) => boolean = () => false,
): HTMLElement | null {
  const side =
    direction === "forward"
      ? Node.DOCUMENT_POSITION_FOLLOWING
      : Node.DOCUMENT_POSITION_PRECEDING;
  const beyond = Array.from(
    from.ownerDocument.querySelectorAll(TABBABLE),
  ).filter(
    (element): element is HTMLElement =>
      !from.contains(element) &&
      (from.compareDocumentPosition(element) & side) !== 0 &&
      isTabbable(element) &&
      !skip(element),
  );
  return (direction === "forward" ? beyond.at(0) : beyond.at(-1)) ?? null;
}
