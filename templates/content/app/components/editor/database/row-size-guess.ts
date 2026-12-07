import { useEffect, type RefObject } from "react";

export const ROW_SIZE_GUESS = "--database-row-size-guess";
export const ROWS_TO_SETTLE = 12;
const TABLE = "[data-database-scroll-surface]";

type Guess = {
  layout: string;
  heights: number[];
  settled: boolean;
  queued: boolean;
};

const guesses = new WeakMap<HTMLElement, Guess>();
let observer: ResizeObserver | undefined;
let rowsCanSkip: boolean | undefined;

function tableOf(cell: Element) {
  const row = cell.parentElement;
  return row?.closest<HTMLElement>(TABLE) ?? row?.parentElement ?? null;
}

function guessFor(table: HTMLElement, layout: string) {
  let guess = guesses.get(table);
  if (guess?.layout !== layout) {
    guess = { layout, heights: [], settled: false, queued: false };
    guesses.set(table, guess);
  }
  return guess;
}

function writeGuess(table: HTMLElement, guess: Guess) {
  guess.queued = false;
  if (guesses.get(table) !== guess) return;
  const size = Math.round(
    guess.heights.reduce((sum, height) => sum + height, 0) /
      guess.heights.length,
  );
  table.style.setProperty(ROW_SIZE_GUESS, `${size}px`);
  guess.settled = guess.heights.length >= ROWS_TO_SETTLE;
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
    const guess = table && guesses.get(table);
    if (!table || !guess || guess.settled) continue;
    guess.heights.push(height);
    if (!guess.queued) {
      guess.queued = true;
      requestAnimationFrame(() => writeGuess(table, guess));
    }
  }
}

function canSkipRows() {
  rowsCanSkip ??=
    typeof ResizeObserver !== "undefined" &&
    typeof CSS !== "undefined" &&
    CSS.supports("content-visibility", "auto");
  return rowsCanSkip;
}

export function useRowSizeGuess(
  rowRef: RefObject<HTMLElement | null>,
  layout: string,
) {
  useEffect(() => {
    const cell = rowRef.current?.firstElementChild;
    if (!cell || !canSkipRows()) return;
    const table = tableOf(cell);
    if (!table || guessFor(table, layout).settled) return;
    observer ??= new ResizeObserver(measure);
    const current = observer;
    current.observe(cell);
    return () => current.unobserve(cell);
  }, [rowRef, layout]);
}
