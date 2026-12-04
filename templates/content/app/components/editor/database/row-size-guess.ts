import { useEffect, type RefObject } from "react";

export const ROW_SIZE_GUESS = "--database-row-size-guess";
const RECENT_ROWS = 48;
const MIN_CHANGE = 0.05;

type Guess = { heights: number[]; next: number; frame: number | null };

const guesses = new WeakMap<HTMLElement, Guess>();
let observer: ResizeObserver | undefined;
let rowsCanSkip: boolean | undefined;

function writeGuess(container: HTMLElement, guess: Guess) {
  guess.frame = null;
  const size = Math.round(
    guess.heights.reduce((sum, height) => sum + height, 0) /
      guess.heights.length,
  );
  const current = parseFloat(container.style.getPropertyValue(ROW_SIZE_GUESS));
  if (Math.abs(size - current) < current * MIN_CHANGE) return;
  container.style.setProperty(ROW_SIZE_GUESS, `${size}px`);
}

function measure(entries: ResizeObserverEntry[]) {
  for (const entry of entries) {
    const container = entry.target.parentElement?.parentElement;
    const height = entry.borderBoxSize.reduce(
      (sum, size) => sum + size.blockSize,
      0,
    );
    if (!container || !height) continue;
    let guess = guesses.get(container);
    if (!guess) {
      guess = { heights: [], next: 0, frame: null };
      guesses.set(container, guess);
    }
    guess.heights[guess.next] = height;
    guess.next = (guess.next + 1) % RECENT_ROWS;
    if (guess.frame === null) {
      const pending = guess;
      pending.frame = requestAnimationFrame(() =>
        writeGuess(container, pending),
      );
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

export function useRowSizeGuess(rowRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const cell = rowRef.current?.firstElementChild;
    if (!cell || !canSkipRows()) return;
    observer ??= new ResizeObserver(measure);
    const current = observer;
    current.observe(cell);
    return () => current.unobserve(cell);
  }, [rowRef]);
}
