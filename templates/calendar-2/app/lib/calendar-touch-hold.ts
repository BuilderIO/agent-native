import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";

import { CALENDAR_TOUCH_SLOP } from "./calendar-touch-paging";

export const CALENDAR_TOUCH_HOLD_MS = 500;

export type CalendarTouchHoldMove = "pending" | "armed" | "scroll";

interface Hold {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  lastY: number;
  armed: boolean;
  timer: ReturnType<typeof setTimeout> | null;
  onArm: (x: number, y: number) => void;
  onAbort: () => void;
}

export interface CalendarTouchHold {
  start(
    pointer: {
      pointerId: number;
      clientX: number;
      clientY: number;
      timeStamp: number;
    },
    handlers: { onArm: (x: number, y: number) => void; onAbort: () => void },
  ): void;
  move(pointer: {
    pointerId: number;
    clientX: number;
    clientY: number;
    timeStamp: number;
  }): CalendarTouchHoldMove;
  end(pointerId?: number): void;
  attach(surface: HTMLElement): () => void;
}

export function createCalendarTouchHold(
  holdMs = CALENDAR_TOUCH_HOLD_MS,
): CalendarTouchHold {
  let hold: Hold | null = null;
  const clearTimer = (current: Hold) => {
    if (current.timer !== null) clearTimeout(current.timer);
    current.timer = null;
  };
  const arm = (current: Hold) => {
    if (hold !== current || current.armed) return;
    clearTimer(current);
    current.armed = true;
    triggerHapticImpact("medium");
    current.onArm(current.lastX, current.lastY);
  };
  const abort = () => {
    const current = hold;
    if (!current) return;
    hold = null;
    clearTimer(current);
    current.onAbort();
  };
  return {
    start({ pointerId, clientX: x, clientY: y, timeStamp }, handlers) {
      if (hold) clearTimer(hold);
      const current: Hold = {
        pointerId,
        startX: x,
        startY: y,
        startTime: timeStamp,
        lastX: x,
        lastY: y,
        armed: false,
        timer: null,
        ...handlers,
      };
      hold = current;
      current.timer = setTimeout(() => arm(current), holdMs);
    },
    move({ pointerId, clientX: x, clientY: y, timeStamp }) {
      const current = hold;
      if (!current || current.pointerId !== pointerId) return "scroll";
      if (!current.armed) {
        if (timeStamp - current.startTime >= holdMs) arm(current);
        else if (
          Math.hypot(x - current.startX, y - current.startY) >=
          CALENDAR_TOUCH_SLOP
        ) {
          abort();
          return "scroll";
        }
      }
      current.lastX = x;
      current.lastY = y;
      return current.armed ? "armed" : "pending";
    },
    end(pointerId) {
      if (!hold || (pointerId !== undefined && hold.pointerId !== pointerId))
        return;
      clearTimer(hold);
      hold = null;
    },
    attach(surface) {
      let target: EventTarget | null = null;
      const onTouchMove = (event: Event) => {
        if (!hold?.armed) return;
        if (event.cancelable) event.preventDefault();
        event.stopPropagation();
      };
      const release = () => {
        target?.removeEventListener("touchmove", onTouchMove);
        target = null;
      };
      const onTouchStart = (event: TouchEvent) => {
        if (event.touches.length > 1) {
          abort();
          return;
        }
        release();
        target = event.target;
        target?.addEventListener("touchmove", onTouchMove, { passive: false });
      };
      const onTouchEnd = (event: TouchEvent) => {
        if (event.touches.length === 0) release();
      };
      const onContextMenu = (event: Event) => {
        if (!hold) return;
        event.preventDefault();
        event.stopPropagation();
        arm(hold);
      };
      surface.addEventListener("touchstart", onTouchStart, {
        capture: true,
        passive: true,
      });
      surface.addEventListener("touchmove", onTouchMove, {
        capture: true,
        passive: false,
      });
      surface.addEventListener("touchend", onTouchEnd, { capture: true });
      surface.addEventListener("touchcancel", onTouchEnd, { capture: true });
      surface.addEventListener("contextmenu", onContextMenu, { capture: true });
      return () => {
        if (hold) clearTimer(hold);
        hold = null;
        release();
        surface.removeEventListener("touchstart", onTouchStart, {
          capture: true,
        });
        surface.removeEventListener("touchmove", onTouchMove, {
          capture: true,
        });
        surface.removeEventListener("touchend", onTouchEnd, { capture: true });
        surface.removeEventListener("touchcancel", onTouchEnd, {
          capture: true,
        });
        surface.removeEventListener("contextmenu", onContextMenu, {
          capture: true,
        });
      };
    },
  };
}

export function touchChipInteraction(
  offsetY: number,
  height: number,
  canResizeStart: boolean,
  canResizeEnd: boolean,
): "move" | "resize" | "resizeNorth" {
  const band = Math.min(CALENDAR_TOUCH_SLOP, height / 4);
  if (canResizeEnd && offsetY >= height - band) return "resize";
  if (canResizeStart && offsetY <= band) return "resizeNorth";
  return "move";
}
