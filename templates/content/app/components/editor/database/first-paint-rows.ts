import {
  startTransition,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import { afterNextPaint } from "./after-next-paint";

const SHORTEST_ROW_PX = 28;
const ROWS_PAST_THE_WINDOW = 4;

function subscribeToNothing() {
  return () => {};
}

function rowsThatFitTheWindow() {
  return Math.ceil(window.innerHeight / SHORTEST_ROW_PX) + ROWS_PAST_THE_WINDOW;
}

function everyRow() {
  return Number.POSITIVE_INFINITY;
}

export function useRowsAfterFirstPaint<Row>(
  rows: Row[],
  { enabled, loading }: { enabled: boolean; loading: boolean },
) {
  const firstPaintLimit = useSyncExternalStore(
    subscribeToNothing,
    rowsThatFitTheWindow,
    everyRow,
  );
  const [showEveryRow, setShowEveryRow] = useState(
    () => firstPaintLimit === Number.POSITIVE_INFINITY,
  );
  const rowsWait = enabled && !showEveryRow && rows.length > firstPaintLimit;
  if (!showEveryRow && !rowsWait && (rows.length > 0 || !loading)) {
    setShowEveryRow(true);
  }
  useEffect(() => {
    if (!rowsWait) return;
    let current = true;
    afterNextPaint(() => {
      if (current) startTransition(() => setShowEveryRow(true));
    });
    return () => {
      current = false;
    };
  }, [rowsWait]);
  return rowsWait ? rows.slice(0, firstPaintLimit) : rows;
}
