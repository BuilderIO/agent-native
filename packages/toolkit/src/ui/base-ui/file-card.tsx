import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import { cn } from "../../utils.js";
import { Card, type CardProps } from "./card.js";
import { partClassName } from "./part-class.js";
import { Skeleton } from "./skeleton.js";

interface FileCardGridContext {
  selectedIds: ReadonlySet<string>;
  activeId: string | null;
  onItemFocus: (id: string) => void;
  onItemClick: (event: MouseEvent, id: string) => void;
  onItemOpen: (id: string) => void;
  onItemContextMenu: (id: string) => void;
}

const GridContext = createContext<FileCardGridContext | null>(null);

const ITEM = "[data-file-card-id]";

function itemsOf(grid: HTMLElement): HTMLElement[] {
  return Array.from(grid.querySelectorAll<HTMLElement>(ITEM)).filter(
    (item) => item.closest("[data-file-card-grid]") === grid,
  );
}

function idOf(item: Element): string {
  return (item as HTMLElement).dataset.fileCardId ?? "";
}

function neighbourInColumn(
  items: HTMLElement[],
  from: HTMLElement,
  direction: 1 | -1,
): HTMLElement | null {
  const origin = from.getBoundingClientRect();
  const originX = origin.left + origin.width / 2;
  let rowTop: number | null = null;
  let best: HTMLElement | null = null;
  let bestDistance = Infinity;
  const candidates = items
    .map((item) => ({ item, rect: item.getBoundingClientRect() }))
    .filter(({ rect }) =>
      direction === 1 ? rect.top > origin.top + 1 : rect.top < origin.top - 1,
    )
    .sort((a, b) => direction * (a.rect.top - b.rect.top));
  for (const { item, rect } of candidates) {
    if (rowTop === null) rowTop = rect.top;
    if (Math.abs(rect.top - rowTop) > 1) break;
    const distance = Math.abs(rect.left + rect.width / 2 - originX);
    if (distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}

export interface FileCardGridProps extends Omit<
  ComponentProps<"ul">,
  "role" | "onSelect"
> {
  /** Ids of the selected cards. */
  selectedIds: ReadonlySet<string>;
  onSelectedIdsChange: (ids: Set<string>) => void;
  /** Called on double click and Enter. */
  onOpen: (id: string) => void;
}

/**
 * A selectable grid of file cards. A click selects, Cmd/Ctrl-click toggles,
 * Shift-click selects a range, a double click or Enter opens, Space toggles,
 * the arrow keys move focus (one tab stop), Cmd/Ctrl+A selects all, and
 * Escape or a click on empty space clears.
 *
 * @import import { FileCardGrid, FileCard, FileCardMedia, FileCardFooter } from "@agent-native/toolkit/ui/base-ui/file-card";
 */
export function FileCardGrid({
  selectedIds,
  onSelectedIdsChange,
  onOpen,
  className,
  onKeyDown,
  onClick,
  children,
  ...rest
}: FileCardGridProps) {
  const gridRef = useRef<HTMLUListElement>(null);
  const anchorRef = useRef<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const items = itemsOf(grid);
    const first = items.at(0);
    if (first && !items.some((item) => idOf(item) === activeId)) {
      setActiveId(idOf(first));
    }
  });

  const orderedIds = useCallback(
    () => (gridRef.current ? itemsOf(gridRef.current).map(idOf) : []),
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

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(event);
    const grid = gridRef.current;
    const target = event.target as HTMLElement;
    if (event.defaultPrevented || !grid || !grid.contains(target)) return;
    const item = target.closest<HTMLElement>(ITEM);
    if (!item || item.closest("[data-file-card-grid]") !== grid) return;
    const id = idOf(item);
    const items = itemsOf(grid);
    const index = items.indexOf(item);
    const move = (next: HTMLElement | null | undefined) => {
      if (!next) return;
      event.preventDefault();
      setActiveId(idOf(next));
      next.focus();
    };
    switch (event.key) {
      case "ArrowRight":
        move(items[index + (grid.dir === "rtl" ? -1 : 1)]);
        break;
      case "ArrowLeft":
        move(items[index + (grid.dir === "rtl" ? 1 : -1)]);
        break;
      case "ArrowDown":
        move(neighbourInColumn(items, item, 1));
        break;
      case "ArrowUp":
        move(neighbourInColumn(items, item, -1));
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

  const context = useMemo<FileCardGridContext>(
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
    <GridContext.Provider value={context}>
      <ul
        {...rest}
        ref={gridRef}
        role="listbox"
        aria-multiselectable
        data-file-card-grid=""
        className={cn("file-card-grid", className)}
        onKeyDown={handleKeyDown}
        onClick={(event) => {
          onClick?.(event);
          if (event.target === event.currentTarget && selectedIds.size > 0) {
            onSelectedIdsChange(new Set());
          }
        }}
      >
        {children}
      </ul>
    </GridContext.Provider>
  );
}

export interface FileCardProps extends Omit<CardProps, "role"> {
  /** Identifies the card to its grid's selection and open handlers. */
  fileId: string;
}

/**
 * One file in a FileCardGrid: media that runs to the card's edges above a
 * footer. Selection and opening come from the grid.
 */
export function FileCard({
  fileId,
  className,
  onClick,
  onDoubleClick,
  onFocus,
  onContextMenu,
  render,
  ...props
}: FileCardProps) {
  const grid = useContext(GridContext);
  if (!grid) throw new Error("FileCard must be rendered inside a FileCardGrid");
  const selected = grid.selectedIds.has(fileId);
  return (
    <Card
      render={render ?? <li />}
      role="option"
      aria-selected={selected}
      tabIndex={grid.activeId === fileId ? 0 : -1}
      data-file-card-id={fileId}
      data-selected={selected ? "" : undefined}
      {...props}
      className={partClassName("file-card", className) as string}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) grid.onItemClick(event, fileId);
      }}
      onDoubleClick={(event) => {
        onDoubleClick?.(event);
        if (!event.defaultPrevented) grid.onItemOpen(fileId);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (event.target === event.currentTarget) grid.onItemFocus(fileId);
      }}
      onContextMenu={(event) => {
        onContextMenu?.(event);
        grid.onItemContextMenu(fileId);
      }}
    />
  );
}

function createSlot(className: string) {
  return function Slot({ render, ...props }: useRender.ComponentProps<"div">) {
    return useRender({
      defaultTagName: "div",
      render,
      props: mergeProps<"div">({ className }, props),
    });
  };
}

/** The thumbnail area. Images and video fill it; other content centers on the sunken surface. */
export const FileCardMedia = createSlot("file-card-media");
/** The row under the media: text and trailing content. */
export const FileCardFooter = createSlot("file-card-footer");
/** Stacks the title over the subtitle. */
export const FileCardText = createSlot("file-card-text");
/** The file's name, one line that truncates. */
export const FileCardTitle = createSlot("file-card-title");
/** A muted line under the title, such as when the file was last edited. */
export const FileCardSubtitle = createSlot("file-card-subtitle");
/** Content at the end of the footer, such as presence avatars. */
export const FileCardTrailing = createSlot("file-card-trailing");

/** A loading card with the geometry of FileCard, so nothing shifts when files arrive. */
export function FileCardSkeleton() {
  return (
    <li
      className="card file-card file-card-skeleton"
      data-variant="surface"
      aria-hidden
    >
      <div className="file-card-media">
        <Skeleton />
      </div>
      <div className="file-card-footer">
        <div className="file-card-text">
          <div className="file-card-title">
            <Skeleton />
          </div>
          <div className="file-card-subtitle">
            <Skeleton />
          </div>
        </div>
      </div>
    </li>
  );
}
