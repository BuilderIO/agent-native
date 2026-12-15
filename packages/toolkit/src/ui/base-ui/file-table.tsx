import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import {
  Table,
  TableRow,
  type TableProps,
  type TableRowProps,
} from "./table.js";

interface FileTableContext {
  selectedIds: ReadonlySet<string>;
  activeId: string | null;
  onItemFocus: (id: string) => void;
  onItemClick: (event: MouseEvent, id: string) => void;
  onItemOpen: (id: string) => void;
  onItemContextMenu: (id: string) => void;
}

const TableContext = createContext<FileTableContext | null>(null);

const ITEM = "[data-file-table-id]";

function itemsOf(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(ITEM));
}

function idOf(item: Element): string {
  return (item as HTMLElement).dataset.fileTableId ?? "";
}

export interface FileTableProps extends Omit<TableProps, "onSelect"> {
  /** Ids of the selected rows. */
  selectedIds: ReadonlySet<string>;
  onSelectedIdsChange: (ids: Set<string>) => void;
  /** Called on double click and Enter. */
  onOpen: (id: string) => void;
}

/**
 * A selectable table of files, with the selection model of FileCardGrid: a
 * click selects, Cmd/Ctrl-click toggles, Shift-click selects a range, a double
 * click or Enter opens, Space toggles, Up and Down move focus (one tab stop),
 * Cmd/Ctrl+A selects all, and Escape or a click on empty space clears.
 *
 * @import import { FileTable, FileTableRow } from "@agent-native/toolkit/ui/base-ui/file-table";
 */
export function FileTable({
  selectedIds,
  onSelectedIdsChange,
  onOpen,
  onKeyDown,
  onClick,
  ...rest
}: FileTableProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = itemsOf(root);
    const first = items.at(0);
    if (first && !items.some((item) => idOf(item) === activeId)) {
      setActiveId(idOf(first));
    }
  });

  const orderedIds = useCallback(
    () => (rootRef.current ? itemsOf(rootRef.current).map(idOf) : []),
    [],
  );

  const onItemClick = useCallback(
    (event: MouseEvent, id: string) => {
      const toggle = event.metaKey || event.ctrlKey;
      if (event.shiftKey && anchorRef.current) {
        const ids = orderedIds();
        const from = ids.indexOf(anchorRef.current);
        const to = ids.indexOf(id);
        if (from !== -1 && to !== -1) {
          const range = ids.slice(Math.min(from, to), Math.max(from, to) + 1);
          onSelectedIdsChange(
            new Set(toggle ? [...selectedIds, ...range] : range),
          );
          return;
        }
      }
      anchorRef.current = id;
      if (toggle) {
        const next = new Set(selectedIds);
        if (!next.delete(id)) next.add(id);
        onSelectedIdsChange(next);
      } else {
        onSelectedIdsChange(new Set([id]));
      }
    },
    [onSelectedIdsChange, orderedIds, selectedIds],
  );

  const onItemContextMenu = useCallback(
    (id: string) => {
      if (selectedIds.has(id)) return;
      anchorRef.current = id;
      onSelectedIdsChange(new Set([id]));
    },
    [onSelectedIdsChange, selectedIds],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const root = rootRef.current;
    const target = event.target as HTMLElement;
    if (event.defaultPrevented || !root || !root.contains(target)) return;
    const item = target.closest<HTMLElement>(ITEM);
    if (!item) return;
    const id = idOf(item);
    const items = itemsOf(root);
    const index = items.indexOf(item);
    const move = (next: HTMLElement | undefined) => {
      if (!next) return;
      event.preventDefault();
      setActiveId(idOf(next));
      next.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        move(items[index + 1]);
        break;
      case "ArrowUp":
        move(items[index - 1]);
        break;
      case "Home":
        move(items[0]);
        break;
      case "End":
        move(items[items.length - 1]);
        break;
      case "Enter":
        event.preventDefault();
        onOpen(id);
        break;
      case " ": {
        event.preventDefault();
        anchorRef.current = id;
        const next = new Set(selectedIds);
        if (!next.delete(id)) next.add(id);
        onSelectedIdsChange(next);
        break;
      }
      case "Escape":
        if (selectedIds.size > 0) {
          event.preventDefault();
          onSelectedIdsChange(new Set());
        }
        break;
      case "a":
      case "A":
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          onSelectedIdsChange(new Set(items.map(idOf)));
        }
        break;
    }
  };

  const context = useMemo<FileTableContext>(
    () => ({
      selectedIds,
      activeId,
      onItemFocus: setActiveId,
      onItemClick,
      onItemOpen: onOpen,
      onItemContextMenu,
    }),
    [activeId, onItemClick, onItemContextMenu, onOpen, selectedIds],
  );

  return (
    <TableContext.Provider value={context}>
      <Table
        dividers="none"
        {...rest}
        render={<div ref={rootRef} />}
        onKeyDown={handleKeyDown}
        onClick={(event) => {
          onClick?.(event);
          if (
            !(event.target as HTMLElement).closest(ITEM) &&
            selectedIds.size > 0
          ) {
            onSelectedIdsChange(new Set());
          }
        }}
      />
    </TableContext.Provider>
  );
}

export interface FileTableRowProps extends TableRowProps {
  /** Identifies the row to its table's selection and open handlers. */
  fileId: string;
}

/**
 * One file in a FileTable. Selection and opening come from the table.
 */
export function FileTableRow({
  fileId,
  onClick,
  onDoubleClick,
  onFocus,
  onContextMenu,
  ...props
}: FileTableRowProps) {
  const table = useContext(TableContext);
  if (!table) {
    throw new Error("FileTableRow must be rendered inside a FileTable");
  }
  const selected = table.selectedIds.has(fileId);
  return (
    <TableRow
      align="center"
      aria-selected={selected}
      tabIndex={table.activeId === fileId ? 0 : -1}
      data-file-table-id={fileId}
      data-selected={selected ? "" : undefined}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) table.onItemClick(event, fileId);
      }}
      onDoubleClick={(event) => {
        onDoubleClick?.(event);
        if (!event.defaultPrevented) table.onItemOpen(fileId);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (event.target === event.currentTarget) table.onItemFocus(fileId);
      }}
      onContextMenu={(event) => {
        onContextMenu?.(event);
        table.onItemContextMenu(fileId);
      }}
    />
  );
}
