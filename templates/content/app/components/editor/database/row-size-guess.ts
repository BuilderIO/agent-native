import { useEffect, type RefObject } from "react";

export const ROW_SIZE_GUESS = "--database-row-size-guess";
const TABLE = "[data-database-scroll-surface]";

const pending = new WeakMap<HTMLElement, number[]>();
const guessed = new WeakSet<HTMLElement>();
let observer: ResizeObserver | undefined;
let rowsCanSkip: boolean | undefined;

function tableOf(cell: Element) {
  const row = cell.parentElement;
  return row?.closest<HTMLElement>(TABLE) ?? row?.parentElement ?? null;
}

function writeGuess(table: HTMLElement, heights: number[]) {
  pending.delete(table);
  guessed.add(table);
  const size = Math.round(
    heights.reduce((sum, height) => sum + height, 0) / heights.length,
  );
  table.style.setProperty(ROW_SIZE_GUESS, `${size}px`);
}

function measure(entries: ResizeObserverEntry[], watching: ResizeObserver) {
  for (const entry of entries) {
    const height = entry.borderBoxSize.reduce(
      (sum, size) => sum + size.blockSize,
      0,
    );
    if (!height) continue;
    watching.unobserve(entry.target);
    const table = tableOf(entry.target);
    if (!table || guessed.has(table)) continue;
    let heights = pending.get(table);
    if (!heights) {
      const batch: number[] = [];
      heights = batch;
      pending.set(table, batch);
      requestAnimationFrame(() => writeGuess(table, batch));
    }
    heights.push(height);
  }
}

function canSkipRows() {
  rowsCanSkip ??=
    typeof ResizeObserver !== "undefined" &&
    typeof CSS !== "undefined" &&
    CSS.supports("content-visibility", "auto");
  return rowsCanSkip;
}

export function useRowSizeGuess(rowRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const cell = rowRef.current?.firstElementChild;
    if (!cell || !canSkipRows()) return;
    const table = tableOf(cell);
    if (table && guessed.has(table)) return;
    observer ??= new ResizeObserver(measure);
    const current = observer;
    current.observe(cell);
    return () => current.unobserve(cell);
  }, [rowRef]);
}
