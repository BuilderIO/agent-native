import {
  FLUID_EDGE_ZONE_PX,
  prefersReducedMotion,
  rubberBandDamp,
  shouldCommitVelocitySwipe,
} from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { useEffect, useRef, type RefObject } from "react";

import {
  bindTouchGesture,
  createAxisGesture,
  swipeCommits,
} from "./touch-gesture";

export type RowSwipeAction = "done" | "remind";
export const ROW_SWIPE_COMMIT_PX = 96;
export const ROW_SWIPE_AXIS_LOCK = { slopPx: 8, ratio: 1.25 };
const ROW_SWIPE_FLICK_VELOCITY = 0.45;
const ROW_SWIPE_RUBBER_BAND_START_PX = 160;
const ROW_SWIPE_RUBBER_BAND_DIMENSION = 110;
const SETTLE_MS = 180;
const SLIDE_OUT_MS = 180;
const CLICK_SUPPRESS_MS = 250;

function dampedSwipeOffset(dx: number, maxWidth: number) {
  const abs = Math.abs(dx);
  const damped =
    abs <= ROW_SWIPE_RUBBER_BAND_START_PX
      ? abs
      : ROW_SWIPE_RUBBER_BAND_START_PX +
        rubberBandDamp(
          abs - ROW_SWIPE_RUBBER_BAND_START_PX,
          ROW_SWIPE_RUBBER_BAND_DIMENSION,
        );
  const clamped = maxWidth > 0 ? Math.min(maxWidth, damped) : damped;
  return (Math.sign(dx) * Math.round(clamped * 10)) / 10;
}

function foregroundOf(row: HTMLElement) {
  return row.querySelector<HTMLElement>(":scope > .mail-row-hit");
}

function revealOf(row: HTMLElement) {
  return row.querySelector<HTMLElement>(":scope > .mail-row-swipe-reveal");
}

export function clearRowSwipe(target: HTMLElement) {
  target.removeAttribute("data-swipe");
  target.removeAttribute("data-swipe-armed");
  target.removeAttribute("data-swipe-dragging");
  target.removeAttribute("data-swipe-settling");
  target.removeAttribute("data-swipe-committing");
  foregroundOf(target)?.style.removeProperty("transform");
  revealOf(target)?.style.removeProperty("--mail-swipe-progress");
  target.style.removeProperty("pointer-events");
}

export function useRowSwipeActions(
  listRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onCommit: (threadId: string, action: RowSwipeAction) => boolean,
) {
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  useEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    const gesture = createAxisGesture("x", ROW_SWIPE_AXIS_LOCK);
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const offsets = new WeakMap<HTMLElement, number>();
    let row: HTMLElement | null = null;
    let width = 0;
    let cachedListWidth = 0;
    let swipeDirection: RowSwipeAction | null = null;
    let swipeArmed = false;
    let suppressed: HTMLElement | null = null;
    let suppressUntil = 0;
    let frame = 0;
    let pending: { target: HTMLElement; x: number } | null = null;

    const resizeObserver =
      typeof ResizeObserver === "function"
        ? new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry) cachedListWidth = entry.contentRect.width;
          })
        : null;
    resizeObserver?.observe(list);

    const write = (target: HTMLElement, x: number) => {
      offsets.set(target, x);
      const foreground = foregroundOf(target);
      if (foreground) foreground.style.transform = `translate3d(${x}px, 0, 0)`;
      const progress = Math.min(1, Math.abs(x) / ROW_SWIPE_COMMIT_PX);
      revealOf(target)?.style.setProperty(
        "--mail-swipe-progress",
        progress.toFixed(3),
      );
    };
    const flush = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      const next = pending;
      pending = null;
      if (next) write(next.target, next.x);
    };
    const schedule = (target: HTMLElement, x: number) => {
      pending = { target, x };
      if (!frame) frame = requestAnimationFrame(flush);
    };

    const clear = (target: HTMLElement) => {
      clearTimeout(timers.get(target));
      timers.delete(target);
      if (pending?.target === target) pending = null;
      if (target === row) {
        swipeDirection = null;
        swipeArmed = false;
      }
      offsets.delete(target);
      clearRowSwipe(target);
    };
    const track = (target: HTMLElement, x: number) => {
      if (x !== 0) {
        const nextDirection: RowSwipeAction = x < 0 ? "done" : "remind";
        if (nextDirection !== swipeDirection) {
          swipeDirection = nextDirection;
          target.dataset.swipe = nextDirection;
        }
      }
      const nextArmed = Math.abs(x) >= ROW_SWIPE_COMMIT_PX;
      if (nextArmed !== swipeArmed) {
        swipeArmed = nextArmed;
        if (nextArmed) {
          target.dataset.swipeArmed = "true";
          triggerHapticImpact("medium");
        } else {
          target.removeAttribute("data-swipe-armed");
          triggerHapticImpact("light");
        }
      }
    };
    const settle = (target: HTMLElement, x = 0) => {
      swipeDirection = null;
      swipeArmed = false;
      if (pending?.target === target) pending = null;
      target.removeAttribute("data-swipe-dragging");
      target.dataset.swipeSettling = "true";
      if (x === 0) target.removeAttribute("data-swipe-armed");
      void foregroundOf(target)?.offsetWidth;
      write(target, x);
      timers.set(
        target,
        setTimeout(() => clear(target), SETTLE_MS),
      );
    };
    const commitDone = (
      target: HTMLElement,
      threadId: string,
      width: number,
    ) => {
      target.dataset.swipeCommitting = "true";
      target.removeAttribute("data-swipe-dragging");
      target.dataset.swipeSettling = "true";
      void foregroundOf(target)?.offsetWidth;
      write(target, -width);

      timers.set(
        target,
        setTimeout(
          () => {
            timers.delete(target);
            if (!target.isConnected) return;
            target.style.pointerEvents = "none";
            if (!commitRef.current(threadId, "done")) clear(target);
          },
          prefersReducedMotion() ? 0 : SLIDE_OUT_MS,
        ),
      );
    };
    const cancel = () => {
      gesture.cancel();
      flush();
      if (row?.hasAttribute("data-swipe")) settle(row);
      else row?.removeAttribute("data-swipe-dragging");
      row = null;
      swipeDirection = null;
      swipeArmed = false;
    };
    const unbind = bindTouchGesture(list, {
      begin(target, x, y, time) {
        suppressed = null;
        if (x <= FLUID_EDGE_ZONE_PX && list.closest("[data-inbox-edge-swipe]"))
          return false;
        const candidate = target.closest<HTMLElement>(".mail-row-shell");
        if (
          !candidate ||
          !list.contains(candidate) ||
          target.closest(".mail-row-select-glyph, .mail-row-actions, input, a")
        )
          return false;
        if (candidate.hasAttribute("data-swipe-committing")) return false;
        const settlingOffset = candidate.hasAttribute("data-swipe-settling")
          ? (offsets.get(candidate) ?? 0)
          : 0;
        clearTimeout(timers.get(candidate));
        timers.delete(candidate);
        candidate.removeAttribute("data-swipe-settling");
        row = candidate;
        swipeDirection = null;
        swipeArmed = false;
        width =
          cachedListWidth > 0
            ? cachedListWidth
            : row.getBoundingClientRect().width;
        gesture.begin(x, y, time, settlingOffset);
        return true;
      },
      move(x, y, time) {
        if (!row) return false;
        const sample = gesture.move(x, y, time);
        if (!sample) return false;
        if (!row.hasAttribute("data-swipe-dragging")) {
          row.dataset.swipeDragging = "true";
        }
        suppressed = row;
        suppressUntil = Date.now() + CLICK_SUPPRESS_MS;
        const offset = dampedSwipeOffset(sample.dx, width);
        track(row, offset);
        schedule(row, offset);
        return true;
      },
      end(time) {
        const target = row;
        if (suppressed) suppressUntil = Date.now() + CLICK_SUPPRESS_MS;
        row = null;
        const sample = gesture.end(time);
        flush();
        if (!target) return;
        if (!sample) {
          target.removeAttribute("data-swipe-dragging");
          return;
        }
        const threadId = target.dataset.mailThreadId;
        const committed =
          Boolean(threadId) &&
          (swipeCommits(sample, ROW_SWIPE_COMMIT_PX) ||
            shouldCommitVelocitySwipe(
              sample.dx,
              sample.velocity,
              ROW_SWIPE_COMMIT_PX,
              48,
              ROW_SWIPE_FLICK_VELOCITY,
            ));
        if (!threadId || !committed) {
          settle(target);
          return;
        }
        const action: RowSwipeAction = sample.dx < 0 ? "done" : "remind";
        if (!swipeArmed) {
          target.dataset.swipeArmed = "true";
          triggerHapticImpact("medium");
        }
        if (action === "done") {
          triggerHapticImpact("light");
          commitDone(target, threadId, width);
          return;
        }
        commitRef.current(threadId, action);
        settle(target);
      },
      cancel,
    });
    const onClick = (event: MouseEvent) => {
      if (!suppressed || Date.now() > suppressUntil) return;
      if (
        event.target instanceof Element &&
        event.target.closest(".mail-row-shell") === suppressed
      ) {
        suppressed = null;
        event.preventDefault();
        event.stopPropagation();
      }
    };
    list.addEventListener("click", onClick, true);
    return () => {
      resizeObserver?.disconnect();
      unbind();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      pending = null;
      list.removeEventListener("click", onClick, true);
      for (const target of timers.keys()) clear(target);
    };
  }, [listRef, enabled]);
}
