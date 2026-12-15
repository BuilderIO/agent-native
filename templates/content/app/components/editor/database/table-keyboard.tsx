import { useT } from "@agent-native/core/client/i18n";
import {
  dataGridKeyIntent,
  dataGridRevealCell,
  dataGridStep,
  dataGridTabbableBeyond,
  type DataGridKeyIntent,
} from "@agent-native/toolkit/data-grid";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import {
  addCellEditText,
  endCellEditIntent,
  startCellEditIntent,
} from "./cell-edit-intent";

export type DatabaseKeyboardCell =
  | {
      kind: "text";
      value: string;
      multiline: boolean;
      save: (text: string) => boolean;
    }
  | {
      kind: "popover";
      documentId: string;
      propertyId: string;
      acceptsText: boolean;
    }
  | { kind: "toggle"; checked: boolean; toggle: () => void }
  | { kind: "read" };

type Active = { rowKey: string; columnId: string };

type Movement = Extract<DataGridKeyIntent, { kind: "move" | "edge" | "tab" }>;

const ROW = "[data-database-row-key]";
const CELL = ":scope > [data-table-column]";
const NEW_ROW = "[data-database-new-row]";
const CONTROL =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const DOWN = { kind: "move", direction: "down" } as const;

function sameCell(a: Active | null, b: Active | null) {
  return !!a && !!b && a.rowKey === b.rowKey && a.columnId === b.columnId;
}

function isTextEntry(element: HTMLElement) {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement ||
    element.isContentEditable
  );
}

function keyInput(event: KeyboardEvent) {
  return {
    key: event.key,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    isComposing: event.nativeEvent.isComposing,
  };
}

function itemAt<T>(list: readonly T[], index: number): T | undefined {
  const position = index < 0 ? list.length + index : index;
  return list.find((_, candidate) => candidate === position);
}

function cellsOf(row: Element) {
  return Array.from(row.querySelectorAll<HTMLElement>(CELL));
}

function columnOf(cell: HTMLElement) {
  return cell.dataset.tableColumn ?? "";
}

function openShortcut() {
  return typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform)
    ? "⌘ Enter"
    : "Ctrl Enter";
}

export function DatabaseTableKeyboard({
  enabled,
  children,
  columnName,
  resolveCell,
  onOpen,
}: {
  enabled: boolean;
  children: ReactNode;
  columnName: (columnId: string) => string;
  resolveCell: (rowId: string, columnId: string) => DatabaseKeyboardCell;
  onOpen: (rowId: string) => void;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <TableKeyboard
      columnName={columnName}
      resolveCell={resolveCell}
      onOpen={onOpen}
    >
      {children}
    </TableKeyboard>
  );
}

function TableKeyboard({
  children,
  columnName,
  resolveCell,
  onOpen,
}: {
  children: ReactNode;
  columnName: (columnId: string) => string;
  resolveCell: (rowId: string, columnId: string) => DatabaseKeyboardCell;
  onOpen: (rowId: string) => void;
}) {
  const t = useT();
  const hintId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLTextAreaElement>(null);
  const activeRef = useRef<Active | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [shown, setShown] = useState(false);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [editing, setEditing] = useState<{ multiline: boolean } | null>(null);
  const [typing, setTyping] = useState(false);
  const rowIndexRef = useRef(0);
  const movingRef = useRef(false);
  const revealRef = useRef(false);
  const pointerRef = useRef(false);
  const openingRef = useRef(false);
  const innerRef = useRef<Active | null>(null);
  const popoverRef = useRef<{
    active: Active;
    lastKey: string | null;
    openedAt: number;
  } | null>(null);

  function container() {
    return containerRef.current;
  }

  function rows() {
    const root = container();
    return root ? Array.from(root.querySelectorAll<HTMLElement>(ROW)) : [];
  }

  function rowElement(rowKey: string) {
    return rows().find((row) => row.dataset.databaseRowKey === rowKey) ?? null;
  }

  function locate(cell: Active) {
    const row = rowElement(cell.rowKey);
    if (!row) return null;
    const cells = cellsOf(row);
    const columnIndex = cells.findIndex(
      (candidate) => columnOf(candidate) === cell.columnId,
    );
    const found = itemAt(cells, columnIndex);
    if (columnIndex < 0 || !found) return null;
    return {
      row,
      rowIndex: rows().indexOf(row),
      cells,
      cell: found,
      columnIndex,
    };
  }

  function rowId(cell: Active) {
    return rowElement(cell.rowKey)?.dataset.databaseRowId ?? "";
  }

  function resolve(cell: Active): DatabaseKeyboardCell {
    const id = rowId(cell);
    return id ? resolveCell(id, cell.columnId) : { kind: "read" };
  }

  function cellAt(element: Element): Active | null {
    const row = element.closest<HTMLElement>(ROW);
    const root = container();
    const rowKey = row?.dataset.databaseRowKey;
    if (!row || !rowKey || !root?.contains(row)) return null;
    const cell = cellsOf(row).find((candidate) => candidate.contains(element));
    return { rowKey, columnId: cell ? columnOf(cell) : "name" };
  }

  function insideRow(element: HTMLElement) {
    const root = container();
    return !!root && root.contains(element) && !!element.closest(ROW);
  }

  function place(next: Active) {
    movingRef.current = true;
    revealRef.current = true;
    innerRef.current = null;
    activeRef.current = next;
    const cursor = cursorRef.current;
    if (cursor) cursor.value = "";
    setActive(next);
    setEditing(null);
    setTyping(false);
    setShown(true);
  }

  function conceal() {
    setEditing(null);
    setTyping(false);
    setShown(false);
  }

  function hide() {
    innerRef.current = null;
    conceal();
  }

  useLayoutEffect(() => {
    const current = activeRef.current;
    if (!shown || !current) return;
    const found = locate(current);
    if (!found) {
      const list = rows();
      const row = itemAt(list, Math.min(rowIndexRef.current, list.length - 1));
      const cells = row ? cellsOf(row) : [];
      const rowKey = row?.dataset.databaseRowKey;
      const cell =
        cells.find((candidate) => columnOf(candidate) === current.columnId) ??
        itemAt(cells, 0);
      if (!rowKey || !cell) {
        hide();
        return;
      }
      movingRef.current = true;
      const next = { rowKey, columnId: columnOf(cell) };
      activeRef.current = next;
      setActive(next);
      return;
    }
    rowIndexRef.current = found.rowIndex;
    if (found.cell !== target) {
      movingRef.current = true;
      setTarget(found.cell);
    }
  });

  useLayoutEffect(() => {
    if (!shown || !target || !active) return;
    if (locate(active)?.cell !== target) return;
    const cursor = cursorRef.current;
    if (!cursor) return;
    if (document.activeElement !== cursor)
      cursor.focus({ preventScroll: true });
    movingRef.current = false;
    if (!revealRef.current) return;
    revealRef.current = false;
    const root = container();
    const scroller =
      root?.closest<HTMLElement>("[data-data-grid-scroll-container]") ?? null;
    dataGridRevealCell(target, {
      scroller,
      stickyTop:
        scroller?.querySelector<HTMLElement>("[data-database-table-header]") ??
        null,
    });
  }, [active, shown, target]);

  useEffect(() => {
    function recordKey(event: globalThis.KeyboardEvent) {
      const pending = popoverRef.current;
      if (!pending || event.isComposing) return;
      if (
        event.target instanceof Node &&
        containerRef.current?.contains(event.target)
      ) {
        return;
      }
      if (event.key === "Tab") {
        pending.lastKey = event.shiftKey ? "ShiftTab" : "Tab";
      } else if (event.key === "Escape") {
        pending.lastKey = "Escape";
      } else if (event.key === "Enter") {
        pending.lastKey =
          event.shiftKey || event.altKey || event.ctrlKey || event.metaKey
            ? null
            : "Enter";
      }
    }
    function forgetKey() {
      if (popoverRef.current) popoverRef.current.lastKey = null;
    }
    document.addEventListener("keydown", recordKey, true);
    document.addEventListener("pointerdown", forgetKey, true);
    return () => {
      document.removeEventListener("keydown", recordKey, true);
      document.removeEventListener("pointerdown", forgetKey, true);
    };
  }, []);

  function leave(from: Element, direction: "forward" | "backward") {
    const next = dataGridTabbableBeyond(from, direction, insideRow);
    if (!next) return false;
    hide();
    next.focus();
    return true;
  }

  function move(from: Active, intent: Movement) {
    const found = locate(from);
    if (!found) return;
    const list = rows();
    const step = dataGridStep(
      { row: found.rowIndex, column: found.columnIndex },
      intent,
      {
        rows: list.length,
        columns: (index) => {
          const row = itemAt(list, index);
          return row ? cellsOf(row).length : 0;
        },
      },
    );
    if (step === "after" || step === "before") {
      leave(found.row, step === "after" ? "forward" : "backward");
      return;
    }
    const nextRow = itemAt(list, step.row);
    if (!nextRow) return;
    if (intent.kind === "tab" && step.row !== found.rowIndex) {
      const forward = intent.direction === "next";
      const between = dataGridTabbableBeyond(
        found.row,
        forward ? "forward" : "backward",
        insideRow,
      );
      const order = between?.compareDocumentPosition(nextRow) ?? 0;
      if (
        between &&
        order &
          (forward
            ? Node.DOCUMENT_POSITION_FOLLOWING
            : Node.DOCUMENT_POSITION_PRECEDING)
      ) {
        hide();
        between.focus();
        return;
      }
    }
    const rowKey = nextRow.dataset.databaseRowKey;
    const nextCell = itemAt(cellsOf(nextRow), step.column);
    if (rowKey && nextCell) place({ rowKey, columnId: columnOf(nextCell) });
  }

  function innerControls(cell: Active) {
    const found = locate(cell);
    if (!found) return [];
    const parts: Element[] = [found.cell];
    if (cell.columnId === "name") {
      const gutter = found.row.querySelector(
        ":scope > [data-table-selection-gutter]",
      );
      const actions = found.row.lastElementChild;
      if (gutter) parts.unshift(gutter);
      if (actions && !actions.matches("[data-table-column]")) {
        parts.push(actions);
      }
    }
    return parts
      .flatMap((part) =>
        Array.from(part.querySelectorAll<HTMLElement>(CONTROL)),
      )
      .filter(
        (control) =>
          control !== cursorRef.current && control.getClientRects().length > 0,
      );
  }

  function stepIn(cell: Active) {
    const first = itemAt(innerControls(cell), 0);
    if (!first) return;
    hide();
    innerRef.current = cell;
    first.focus();
  }

  function stepOut() {
    hide();
    container()?.focus();
  }

  function jumpToNewRow(cell: Active) {
    const row = rowElement(cell.rowKey);
    const candidates = Array.from(
      container()?.querySelectorAll<HTMLElement>(NEW_ROW) ?? [],
    );
    const after = candidates.find(
      (candidate) =>
        !!row &&
        (row.compareDocumentPosition(candidate) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0,
    );
    const target = after ?? itemAt(candidates, -1);
    if (!target) return;
    hide();
    target.focus();
  }

  function openPopover(cell: Active, text: string | null) {
    const resolved = resolve(cell);
    const found = locate(cell);
    if (resolved.kind !== "popover" || !found) return;
    const trigger = found.cell.querySelector<HTMLElement>(
      "[aria-haspopup='dialog']",
    );
    if (!trigger) return;
    if (text && resolved.acceptsText) {
      startCellEditIntent(resolved.documentId, resolved.propertyId, text);
    } else {
      endCellEditIntent();
    }
    popoverRef.current = { active: cell, lastKey: null, openedAt: Date.now() };
    trigger.click();
  }

  function startEdit(cell: Active) {
    const resolved = resolve(cell);
    const cursor = cursorRef.current;
    if (resolved.kind === "text" && cursor) {
      cursor.value = resolved.value;
      cursor.setSelectionRange(cursor.value.length, cursor.value.length);
      setEditing({ multiline: resolved.multiline });
    } else if (resolved.kind === "popover") {
      openPopover(cell, null);
    } else if (resolved.kind === "toggle") {
      resolved.toggle();
    } else if (cell.columnId === "name") {
      openRow(cell);
    }
  }

  function openRow(cell: Active) {
    openingRef.current = true;
    onOpen(rowId(cell));
  }

  function commit(cell: Active, then: Movement | null) {
    const cursor = cursorRef.current;
    const resolved = resolve(cell);
    const text = cursor?.value ?? "";
    if (
      resolved.kind === "text" &&
      text !== resolved.value &&
      !resolved.save(text)
    ) {
      return;
    }
    if (cursor) cursor.value = "";
    setEditing(null);
    setTyping(false);
    if (then) move(cell, then);
    else place(cell);
  }

  function onCursorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const cell = activeRef.current;
    if (!cell || event.nativeEvent.isComposing || event.key === "Process") {
      return;
    }
    if (editing) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.currentTarget.value = "";
        setEditing(null);
        setTyping(false);
      } else if (event.key === "Enter" && !event.altKey) {
        if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
          if (!editing.multiline) event.preventDefault();
          return;
        }
        event.preventDefault();
        commit(cell, event.ctrlKey || event.metaKey ? null : DOWN);
      } else if (event.key === "Tab") {
        event.preventDefault();
        commit(cell, {
          kind: "tab",
          direction: event.shiftKey ? "previous" : "next",
        });
      }
      return;
    }
    const intent = dataGridKeyIntent(keyInput(event));
    if (!intent) return;
    if (intent.kind === "type") {
      const kind = resolve(cell).kind;
      if ((kind === "read" || kind === "toggle") && event.key !== "Dead") {
        event.preventDefault();
      }
      return;
    }
    event.preventDefault();
    switch (intent.kind) {
      case "move":
      case "edge":
      case "tab":
        move(cell, intent);
        return;
      case "edit":
        startEdit(cell);
        return;
      case "open":
        openRow(cell);
        return;
      case "new-row":
        jumpToNewRow(cell);
        return;
      case "inner":
        stepIn(cell);
        return;
      case "step-out":
        stepOut();
        return;
    }
  }

  function takeTyped(cell: Active, cursor: HTMLTextAreaElement) {
    const text = cursor.value;
    const resolved = resolve(cell);
    if (resolved.kind === "text") {
      setEditing({ multiline: resolved.multiline });
      return;
    }
    cursor.value = "";
    setTyping(false);
    if (resolved.kind === "popover") openPopover(cell, text);
  }

  function onCursorInput(event: FormEvent<HTMLTextAreaElement>) {
    const cell = activeRef.current;
    const cursor = event.currentTarget;
    if (!cell || editing || !cursor.value) return;
    const pending = popoverRef.current;
    if (pending && Date.now() - pending.openedAt < 1_000) {
      addCellEditText(cursor.value);
      cursor.value = "";
      return;
    }
    popoverRef.current = null;
    const composing = (event.nativeEvent as InputEvent).isComposing;
    if (composing) {
      const resolved = resolve(cell);
      if (resolved.kind === "popover" && resolved.acceptsText) setTyping(true);
      if (resolved.kind !== "text") return;
    }
    takeTyped(cell, cursor);
  }

  function onCursorCompositionEnd() {
    const cell = activeRef.current;
    const cursor = cursorRef.current;
    if (!cell || !cursor || editing || !cursor.value) return;
    takeTyped(cell, cursor);
  }

  function onCursorFocus() {
    openingRef.current = false;
  }

  function onCursorBlur() {
    if (movingRef.current || openingRef.current || !document.hasFocus()) {
      return;
    }
    const cell = activeRef.current;
    const cursor = cursorRef.current;
    if (editing && cell && cursor) {
      const resolved = resolve(cell);
      if (resolved.kind === "text" && cursor.value !== resolved.value) {
        resolved.save(cursor.value);
      }
    }
    conceal();
  }

  function afterPopover(cell: Active, lastKey: string | null) {
    if (lastKey === "Enter") move(cell, DOWN);
    else if (lastKey === "Tab") move(cell, { kind: "tab", direction: "next" });
    else if (lastKey === "ShiftTab") {
      move(cell, { kind: "tab", direction: "previous" });
    } else place(cell);
  }

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    const root = container();
    const element: EventTarget = event.target;
    if (
      !root ||
      !(element instanceof HTMLElement) ||
      !root.contains(element) ||
      element === cursorRef.current ||
      element === root
    ) {
      return;
    }
    const cell = cellAt(element);
    if (!cell) return;
    const pending = popoverRef.current;
    if (pending) {
      popoverRef.current = null;
      endCellEditIntent();
      if (sameCell(pending.active, cell)) {
        afterPopover(cell, pending.lastKey);
        return;
      }
    }
    if (pointerRef.current || isTextEntry(element)) {
      activeRef.current = cell;
      setActive(cell);
      return;
    }
    if (sameCell(innerRef.current, cell)) return;
    const related = event.relatedTarget;
    const fromInside = related instanceof Node && root.contains(related);
    const remembered = activeRef.current;
    if (!fromInside && remembered && locate(remembered)) {
      place(remembered);
      return;
    }
    const row = rowElement(cell.rowKey);
    const cells = row ? cellsOf(row) : [];
    const backward =
      related instanceof Node &&
      !!row &&
      (row.compareDocumentPosition(related) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
        0;
    const edge = backward ? itemAt(cells, -1) : itemAt(cells, 0);
    if (!edge) return;
    place({ rowKey: cell.rowKey, columnId: columnOf(edge) });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const root = container();
    const element = event.target;
    if (!root || !(element instanceof HTMLElement) || !root.contains(element)) {
      return;
    }
    if (element === cursorRef.current) return;
    const intent = dataGridKeyIntent(keyInput(event));
    if (element === root) {
      if (intent?.kind === "tab") {
        event.preventDefault();
        const next = dataGridTabbableBeyond(
          root,
          intent.direction === "next" ? "forward" : "backward",
        );
        next?.focus();
      } else if (
        intent &&
        (intent.kind === "move" ||
          intent.kind === "edge" ||
          intent.kind === "edit")
      ) {
        event.preventDefault();
        const remembered = activeRef.current;
        if (remembered && locate(remembered)) {
          place(remembered);
          return;
        }
        const first = itemAt(rows(), 0);
        const firstCell = first ? itemAt(cellsOf(first), 0) : undefined;
        const rowKey = first?.dataset.databaseRowKey;
        if (rowKey && firstCell) {
          place({ rowKey, columnId: columnOf(firstCell) });
        }
      }
      return;
    }
    if (isTextEntry(element)) return;
    const cell = cellAt(element);
    if (!cell || !intent) return;
    if (sameCell(innerRef.current, cell)) {
      if (intent.kind === "step-out") {
        event.preventDefault();
        place(cell);
        return;
      }
      const sideways =
        intent.kind === "tab" ||
        (intent.kind === "move" &&
          (intent.direction === "left" || intent.direction === "right"));
      if (!sideways) return;
      event.preventDefault();
      const controls = innerControls(cell);
      const index = controls.indexOf(element);
      const back =
        (intent.kind === "tab" && intent.direction === "previous") ||
        (intent.kind === "move" && intent.direction === "left");
      itemAt(
        controls,
        (index + (back ? -1 : 1) + controls.length) % controls.length,
      )?.focus();
      return;
    }
    switch (intent.kind) {
      case "move":
      case "edge":
      case "tab":
        event.preventDefault();
        move(cell, intent);
        return;
      case "step-out":
        event.preventDefault();
        place(cell);
        return;
      case "open":
        event.preventDefault();
        onOpen(rowId(cell));
        return;
      case "new-row":
        event.preventDefault();
        jumpToNewRow(cell);
        return;
      case "inner":
        event.preventDefault();
        stepIn(cell);
        return;
      case "edit":
      case "type":
        return;
    }
  }

  function onPointerDownCapture() {
    pointerRef.current = true;
    openingRef.current = false;
    popoverRef.current = null;
    innerRef.current = null;
    const end = () => {
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      setTimeout(() => {
        pointerRef.current = false;
      });
    };
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
  }

  const resolved = shown && active ? resolve(active) : null;
  const editable = !!resolved && resolved.kind !== "read";
  const visible = !!editing || typing;
  const valueText =
    resolved?.kind === "toggle"
      ? t(resolved.checked ? "database.checked" : "database.unchecked")
      : (target?.textContent.trim() ?? "");

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      role="group"
      data-database-keyboard-rows=""
      aria-label={t("database.keyboardSteppedOut")}
      className="outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-database-blue)]"
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onPointerDownCapture={onPointerDownCapture}
    >
      {children}
      <span id={hintId} className="sr-only">
        {editable
          ? t("database.keyboardCellHint", { open: openShortcut() })
          : t("database.keyboardCellReadOnlyHint", { open: openShortcut() })}
      </span>
      {shown && active && target
        ? createPortal(
            <textarea
              ref={cursorRef}
              rows={1}
              autoComplete="off"
              spellCheck={!!editing}
              data-database-cell-cursor=""
              aria-label={t("database.keyboardCellLabel", {
                column: columnName(active.columnId),
                value: valueText || t("database.keyboardCellEmpty"),
              })}
              aria-describedby={hintId}
              aria-multiline={editing?.multiline ?? false}
              className={cn(
                "absolute inset-0 z-[5] m-0 block size-full resize-none overflow-hidden rounded-none border-0 p-0 text-sm leading-5 outline-none ring-2 ring-inset ring-[var(--color-database-blue)]",
                visible
                  ? "overflow-auto whitespace-pre-wrap bg-background px-3 py-1.5 text-foreground caret-foreground"
                  : "pointer-events-none bg-transparent text-transparent caret-transparent",
              )}
              onKeyDown={onCursorKeyDown}
              onInput={onCursorInput}
              onCompositionEnd={onCursorCompositionEnd}
              onFocus={onCursorFocus}
              onBlur={onCursorBlur}
            />,
            target,
          )
        : null}
    </div>
  );
}
