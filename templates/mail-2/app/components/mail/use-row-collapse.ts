import { prefersReducedMotion } from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { useLayoutEffect, useRef, useState } from "react";

import { clearRowSwipe } from "./use-row-swipe-actions";

export const ROW_COLLAPSE_MS = 200;
const ROW_FADE_MS = 140;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const RELEASE_MS = ROW_COLLAPSE_MS + 20;

type Row = { threadId: string };

interface RowHold<T, P> {
  rows: T[];
  context: P;
  removed: ReadonlySet<string>;
}

export function holdRemovedRows<T extends Row>(
  previous: readonly T[],
  next: readonly T[],
): { rows: T[]; removed: Set<string> } | null {
  const nextById = new Map(next.map((row) => [row.threadId, row]));
  const removed = new Set<string>();
  const kept = new Set<string>();
  for (const { threadId } of previous) {
    if (nextById.has(threadId)) kept.add(threadId);
    else removed.add(threadId);
  }
  if (removed.size === 0) return null;
  const order = previous.filter(({ threadId }) => kept.has(threadId));
  if (order.some((row, index) => row.threadId !== next[index]?.threadId))
    return null;
  return {
    rows: previous.map((row) => nextById.get(row.threadId) ?? row),
    removed,
  };
}

export interface CollapseRow {
  id: string;
  size: number;
  heading: number;
  nextHeading: number;
}

export function collapseOffsets(
  rows: readonly CollapseRow[],
  removed: ReadonlySet<string>,
): Map<string, number> {
  const offsets = new Map<string, number>();
  let top = 0;
  let nextTop = 0;
  for (const { id, size, heading, nextHeading } of rows) {
    if (removed.has(id)) {
      offsets.set(id, nextTop - top);
    } else {
      offsets.set(id, nextTop + nextHeading - (top + heading));
      nextTop += size - heading + nextHeading;
    }
    top += size;
  }
  return offsets;
}

export interface CollapseTarget extends CollapseRow {
  move: HTMLElement[];
  fade: HTMLElement[];
}

export function animateCollapse(
  targets: readonly CollapseTarget[],
  removed: ReadonlySet<string>,
): Animation[] {
  const offsets = collapseOffsets(targets, removed);
  const animations: Animation[] = [];
  const swipe = targets.some(
    ({ id, fade }) =>
      removed.has(id) &&
      fade.some((element) => element.hasAttribute("data-swipe-committing")),
  );
  const motion = {
    duration: ROW_COLLAPSE_MS,
    easing: swipe ? "ease-in-out" : EASING,
    fill: "forwards",
  } satisfies KeyframeAnimationOptions;
  for (const { id, move, fade } of targets) {
    const offset = offsets.get(id) ?? 0;
    if (offset !== 0) {
      for (const element of move) {
        animations.push(
          element.animate({ translate: ["0 0", `0 ${offset}px`] }, motion),
        );
      }
    }
    if (!removed.has(id)) continue;
    for (const element of fade) {
      if (element.hasAttribute("data-swipe-committing")) {
        // Keep the measured slot until release. The visible bottom edge and
        // the following rows travel together, even inside a virtual window.
        animations.push(
          element.animate(
            {
              transformOrigin: ["top", "top"],
              transform: ["scaleY(1)", "scaleY(0)"],
            },
            motion,
          ),
        );
        continue;
      }
      animations.push(
        element.animate(
          { opacity: [1, 0], transform: ["none", "scale(0.98)"] },
          { duration: ROW_FADE_MS, easing: EASING, fill: "forwards" },
        ),
      );
    }
  }
  return animations;
}

function canAnimate(): boolean {
  return (
    typeof Element !== "undefined" &&
    typeof Element.prototype.animate === "function" &&
    !prefersReducedMotion()
  );
}

export function useHeldRows<T extends Row, P>(
  items: T[],
  context: P,
  scope: string,
  enabled: boolean,
) {
  const [seen, setSeen] = useState<{
    items: T[];
    context: P;
    scope: string;
    hold: RowHold<T, P> | null;
  }>({ items, context, scope, hold: null });
  let { hold } = seen;
  if (seen.items !== items || seen.scope !== scope) {
    const animates = enabled && seen.scope === scope && canAnimate();
    const left = animates ? holdRemovedRows(seen.items, items) : null;
    if (left) {
      hold = { ...left, context: seen.context };
    } else if (
      hold &&
      animates &&
      !items.some(({ threadId }) => seen.hold?.removed.has(threadId))
    ) {
      const refreshed = holdRemovedRows(hold.rows, items);
      hold = refreshed && { ...hold, rows: refreshed.rows };
    } else {
      hold = null;
    }
    setSeen({ items, context, scope, hold });
  }
  return {
    items: hold?.rows ?? items,
    context: hold ? hold.context : context,
    removed: hold?.removed ?? null,
    release: () =>
      setSeen((current) =>
        current.hold ? { ...current, hold: null } : current,
      ),
  };
}

export function useRowCollapse(
  removed: ReadonlySet<string> | null,
  release: () => void,
  targets: () => CollapseTarget[],
  settle: (targets: readonly CollapseTarget[]) => void,
) {
  const latest = useRef({ release, targets, settle });
  latest.current = { release, targets, settle };
  const finished = useRef<CollapseTarget[] | null>(null);
  useLayoutEffect(() => {
    if (!removed) {
      if (finished.current) latest.current.settle(finished.current);
      finished.current = null;
      return;
    }
    if (finished.current) latest.current.settle(finished.current);
    const rows = latest.current.targets();
    finished.current = rows;
    const animations = animateCollapse(rows, removed);
    if (animations.length === 0) {
      latest.current.release();
      return;
    }
    const timer = setTimeout(() => latest.current.release(), RELEASE_MS);
    return () => {
      clearTimeout(timer);
      for (const animation of animations) animation.cancel();
      // Undo can keep the very same row mounted during the collapse.
      for (const { id, fade } of rows) {
        if (!removed.has(id)) continue;
        for (const element of fade) {
          if (
            element.isConnected &&
            element.hasAttribute("data-swipe-committing")
          )
            clearRowSwipe(element);
        }
      }
    };
  }, [removed]);
}
