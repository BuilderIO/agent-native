import {
  DRAG_HYSTERESIS_PX,
  rubberBandClamp,
  suppressGhostClick,
} from "@agent-native/toolkit/hooks/drag-gesture";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { useEffect, useRef, useState, type RefObject } from "react";

import { bindTouchGesture, lockGestureDirection } from "./touch-gesture";

export const PULL_DOWN_THRESHOLD_PX = 44;
export const PULL_DOWN_MAX_PX = 96;

export type PullDownState = {
  /** Eased pull distance in px while a pull is in progress, else 0. */
  pull: number;
  armed: boolean;
};

export const IDLE_PULL_STATE: PullDownState = {
  pull: 0,
  armed: false,
};

export function lockDirection(
  dx: number,
  dy: number,
): "pending" | "pull" | "other" {
  const direction = lockGestureDirection("y", dx, dy);
  return direction === "active"
    ? "pull"
    : direction === "pending"
      ? "pending"
      : "other";
}

/** Touch-drag state machine, kept free of the DOM so it can be unit tested. */
export function createPullGesture(
  onRefresh: () => void,
  onChange: (state: PullDownState) => void,
) {
  let start: { x: number; y: number } | null = null;
  let mode: "pending" | "pull" | "other" = "pending";
  let state = IDLE_PULL_STATE;
  const set = (next: PullDownState) => {
    state = next;
    onChange(next);
  };
  return {
    begin(x: number, y: number) {
      start = { x, y };
      mode = "pending";
    },
    /** Returns true while the gesture owns the drag (the caller stops scroll). */
    move(x: number, y: number): boolean {
      if (!start || mode === "other") return false;
      const dy = y - start.y;
      if (mode === "pending") {
        mode = lockDirection(x - start.x, dy);
        if (mode !== "pull") return false;
      }
      const pull = rubberBandClamp(
        Math.max(0, dy),
        0,
        PULL_DOWN_MAX_PX,
        PULL_DOWN_MAX_PX,
      );
      const armAt = state.armed
        ? PULL_DOWN_THRESHOLD_PX - DRAG_HYSTERESIS_PX
        : PULL_DOWN_THRESHOLD_PX;
      set({
        pull,
        armed: dy >= armAt,
      });
      return true;
    },
    end(): boolean {
      const done = state;
      const wasPull = mode === "pull";
      start = null;
      mode = "pending";
      if (state !== IDLE_PULL_STATE) set(IDLE_PULL_STATE);
      if (wasPull && done.armed) onRefresh();
      return wasPull;
    },
    cancel() {
      start = null;
      mode = "pending";
      if (state !== IDLE_PULL_STATE) set(IDLE_PULL_STATE);
    },
  };
}

export function usePullDownMenu(
  listRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onRefresh: () => void,
): PullDownState {
  const [state, setState] = useState<PullDownState>(IDLE_PULL_STATE);
  const selectRef = useRef(onRefresh);
  selectRef.current = onRefresh;

  useEffect(() => {
    const list = listRef.current;
    if (!enabled || !list) return;
    let previous = IDLE_PULL_STATE;
    const gesture = createPullGesture(
      () => selectRef.current(),
      (next) => {
        if (next.pull === 0) {
          list.style.removeProperty("--mail-pull-h");
          list.style.removeProperty("--mail-pull-progress");
        } else list.style.setProperty("--mail-pull-h", `${next.pull}px`);
        list.style.setProperty(
          "--mail-pull-progress",
          String(Math.min(1, next.pull / PULL_DOWN_THRESHOLD_PX)),
        );
        const progress = Math.min(1, next.pull / PULL_DOWN_THRESHOLD_PX);
        list
          .querySelectorAll<HTMLElement>(".mail-pull-ticks i")
          .forEach((tick, index) => {
            tick.style.opacity = String(
              Math.max(0, Math.min(1, progress * 12 - index)),
            );
          });
        if (next.armed && !previous.armed) triggerHapticImpact("medium");
        if (
          next.armed !== previous.armed ||
          (next.pull === 0) !== (previous.pull === 0)
        )
          setState(next);
        previous = next;
      },
    );
    const unbind = bindTouchGesture(
      list,
      {
        begin(_target, x, y) {
          gesture.cancel();
          if (list.scrollTop > 0) return false;
          gesture.begin(x, y);
          return true;
        },
        move(x, y) {
          return gesture.move(x, y);
        },
        end() {
          if (gesture.end()) suppressGhostClick();
        },
        cancel() {
          gesture.cancel();
        },
      },
      "y",
    );
    return unbind;
  }, [listRef, enabled]);

  return state;
}
