import { rubberBandDamp } from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";

type Pan = {
  id: number;
  x: number;
  y: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  previous: boolean;
  next: boolean;
  width: number;
  axis: "pending" | "horizontal" | "vertical";
  offset: number;
};

export const CALENDAR_TOUCH_SLOP = 10;
const CALENDAR_TOUCH_AXIS_RATIO = 1.25;
const CALENDAR_TOUCH_EDGE_EPSILON = 4;
const CALENDAR_TOUCH_COMMIT_PX = 60;
const CALENDAR_TOUCH_FLICK_MIN_PX = 24;
const CALENDAR_TOUCH_FLICK_VELOCITY = 0.38;
const CALENDAR_TOUCH_FLICK_PROJECTION_MS = 140;
const CALENDAR_TOUCH_REVERSAL_VELOCITY = 0.35;
const CALENDAR_TOUCH_VELOCITY_STALE_MS = 90;
const CALENDAR_TOUCH_SETTLE_MS = 180;
const CALENDAR_TOUCH_ENTER_MS = 180;

export function attachCalendarTouchPaging(
  scroller: HTMLElement,
  surface: HTMLElement,
  navigate: (direction: -1 | 1) => void,
  options?: { allowHorizontalScroll?: boolean },
): () => void {
  const allowHorizontalScroll = options?.allowHorizontalScroll ?? true;
  let pan: Pan | null = null;
  let settle: ReturnType<typeof setTimeout> | null = null;
  let settlingCommit = false;
  let enterTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressClickUntil = 0;
  const clearEnter = () => {
    if (enterTimer !== null) clearTimeout(enterTimer);
    enterTimer = null;
    delete surface.dataset.touchEnter;
  };
  const reset = () => {
    if (settle !== null) clearTimeout(settle);
    settle = null;
    settlingCommit = false;
    surface.style.removeProperty("--calendar-touch-offset");
    delete surface.dataset.touchPaging;
  };
  const paint = (offset: number) => {
    surface.style.setProperty("--calendar-touch-offset", `${offset}px`);
  };
  const cancel = () => {
    pan = null;
    reset();
    clearEnter();
  };
  const atLeadingEdge = () =>
    !allowHorizontalScroll ||
    scroller.scrollLeft <= CALENDAR_TOUCH_EDGE_EPSILON;
  const atTrailingEdge = () =>
    !allowHorizontalScroll ||
    scroller.scrollLeft >=
      scroller.scrollWidth - scroller.clientWidth - CALENDAR_TOUCH_EDGE_EPSILON;
  const start = (event: TouchEvent) => {
    const resumeOffset =
      settle !== null && !settlingCommit
        ? Number.parseFloat(
            surface.style.getPropertyValue("--calendar-touch-offset"),
          ) || 0
        : 0;
    cancel();
    if (event.touches.length !== 1) return;
    const touch = event.touches.item(0);
    if (!touch) return;
    suppressClickUntil = 0;
    pan = {
      id: touch.identifier,
      x: touch.clientX - resumeOffset,
      y: touch.clientY,
      lastX: touch.clientX,
      lastTime: event.timeStamp || performance.now(),
      velocity: 0,
      previous: atLeadingEdge(),
      next: atTrailingEdge(),
      width: scroller.clientWidth,
      axis: resumeOffset !== 0 ? "horizontal" : "pending",
      offset: resumeOffset,
    };
  };
  const move = (event: TouchEvent) => {
    const current = pan;
    if (!current || event.touches.length !== 1) return;
    const touch = event.touches.item(0);
    if (!touch || touch.identifier !== current.id) return;
    const dx = touch.clientX - current.x;
    const dy = touch.clientY - current.y;
    const now = event.timeStamp || performance.now();
    const dt = now - current.lastTime;
    if (dt >= 1) {
      const instant = (touch.clientX - current.lastX) / dt;
      current.velocity =
        current.velocity === 0 ||
        Math.sign(instant) !== Math.sign(current.velocity)
          ? instant
          : instant * 0.65 + current.velocity * 0.35;
      current.lastX = touch.clientX;
      current.lastTime = now;
    }
    if (current.axis === "pending") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < CALENDAR_TOUCH_SLOP) return;
      current.axis =
        Math.abs(dx) > Math.abs(dy) * CALENDAR_TOUCH_AXIS_RATIO
          ? "horizontal"
          : "vertical";
      if (current.axis === "horizontal") {
        current.previous = current.previous || atLeadingEdge();
        current.next = current.next || atTrailingEdge();
      }
    }
    if (current.axis !== "horizontal") return;
    if (!((dx > 0 && current.previous) || (dx < 0 && current.next))) {
      current.offset = 0;
      paint(0);
      return;
    }
    if (!event.cancelable) return;
    event.preventDefault();
    suppressClickUntil = performance.now() + 500;
    const absDx = Math.abs(dx);
    const softCap = current.width * 0.85;
    const damped =
      current.width > 0 && absDx > softCap
        ? softCap +
          rubberBandDamp(absDx - softCap, Math.max(1, current.width * 0.35))
        : absDx;
    current.offset =
      Math.sign(dx) *
      (current.width > 0 ? Math.min(damped, current.width) : damped);
    surface.dataset.touchPaging = "dragging";
    paint(current.offset);
  };
  const end = (event: TouchEvent) => {
    const current = pan;
    if (!current || event.touches.length !== 0) return;
    pan = null;
    if (current.offset === 0) {
      reset();
      return;
    }
    suppressClickUntil = performance.now() + 500;
    const now = event.timeStamp || performance.now();
    const velocity =
      now - current.lastTime > CALENDAR_TOUCH_VELOCITY_STALE_MS
        ? 0
        : current.velocity;
    const reversing =
      velocity !== 0 &&
      Math.sign(velocity) === -Math.sign(current.offset) &&
      Math.abs(velocity) >= CALENDAR_TOUCH_REVERSAL_VELOCITY;
    const distanceCommit =
      !reversing && Math.abs(current.offset) > CALENDAR_TOUCH_COMMIT_PX;
    const flickCommit =
      Math.abs(current.offset) >= CALENDAR_TOUCH_FLICK_MIN_PX &&
      Math.sign(velocity) === Math.sign(current.offset) &&
      Math.abs(velocity) >= CALENDAR_TOUCH_FLICK_VELOCITY &&
      Math.abs(current.offset + velocity * CALENDAR_TOUCH_FLICK_PROJECTION_MS) >
        CALENDAR_TOUCH_COMMIT_PX;
    const commit = distanceCommit || flickCommit;
    const direction: -1 | 1 = current.offset < 0 ? 1 : -1;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    settlingCommit = commit;
    surface.dataset.touchPaging = "settling";
    paint(commit ? Math.sign(current.offset) * current.width : 0);
    settle = setTimeout(
      () => {
        reset();
        if (commit) {
          triggerHapticImpact("light");
          navigate(direction);
          if (!reducedMotion) {
            clearEnter();
            surface.dataset.touchEnter = direction > 0 ? "next" : "prev";
            enterTimer = setTimeout(clearEnter, CALENDAR_TOUCH_ENTER_MS);
          }
        }
      },
      reducedMotion ? 0 : CALENDAR_TOUCH_SETTLE_MS,
    );
  };
  const click = (event: MouseEvent) => {
    if (event.detail === 0) return;
    if (performance.now() >= suppressClickUntil) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === "Escape") cancel();
  };
  scroller.addEventListener("touchstart", start, { passive: true });
  scroller.addEventListener("touchmove", move, { passive: false });
  scroller.addEventListener("touchend", end);
  scroller.addEventListener("touchcancel", cancel);
  scroller.addEventListener("click", click, true);
  window.addEventListener("blur", cancel);
  window.addEventListener("resize", cancel);
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("keydown", key);
  return () => {
    cancel();
    scroller.removeEventListener("touchstart", start);
    scroller.removeEventListener("touchmove", move);
    scroller.removeEventListener("touchend", end);
    scroller.removeEventListener("touchcancel", cancel);
    scroller.removeEventListener("click", click, true);
    window.removeEventListener("blur", cancel);
    window.removeEventListener("resize", cancel);
    document.removeEventListener("visibilitychange", cancel);
    window.removeEventListener("keydown", key);
  };
}
