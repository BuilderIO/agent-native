import { beginTouchGesture, endTouchGesture } from "../../lib/page-activation";

export type GestureSample = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  velocity: number;
};

export type AxisLock = { slopPx: number; ratio: number };
const DEFAULT_AXIS_LOCK: AxisLock = { slopPx: 10, ratio: 1.15 };

export function lockGestureDirection(
  axis: "x" | "y",
  dx: number,
  dy: number,
  lock: AxisLock = DEFAULT_AXIS_LOCK,
) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < lock.slopPx) return "pending";
  return (
    axis === "x" ? Math.abs(dx) > Math.abs(dy) * lock.ratio : dy > Math.abs(dx)
  )
    ? "active"
    : "rejected";
}

export function createAxisGesture(
  axis: "x" | "y",
  lock: AxisLock = DEFAULT_AXIS_LOCK,
) {
  let start: { x: number; y: number } | null = null;
  let last: GestureSample | null = null;
  let time = 0;
  let direction: "pending" | "active" | "rejected" = "pending";
  return {
    begin(x: number, y: number, now: number, initialDistance = 0) {
      start = {
        x: axis === "x" ? x - initialDistance : x,
        y: axis === "y" ? y - initialDistance : y,
      };
      time = now;
      last =
        initialDistance !== 0
          ? {
              x,
              y,
              dx: axis === "x" ? initialDistance : 0,
              dy: axis === "y" ? initialDistance : 0,
              velocity: 0,
            }
          : null;
      direction = initialDistance !== 0 ? "active" : "pending";
    },
    move(x: number, y: number, now: number): GestureSample | null {
      if (!start || direction === "rejected") return null;
      const dx = x - start.x;
      const dy = y - start.y;
      if (direction === "pending") {
        direction = lockGestureDirection(axis, dx, dy, lock);
        if (direction !== "active") return null;
      }
      const distance = axis === "x" ? dx : dy;
      const previous = last ? (axis === "x" ? last.dx : last.dy) : 0;
      const prevVelocity = last?.velocity ?? 0;
      const dt = now - time;
      let velocity = prevVelocity;
      if (dt >= 1) {
        const instant = (distance - previous) / dt;
        velocity =
          prevVelocity === 0 || Math.sign(instant) !== Math.sign(prevVelocity)
            ? instant
            : instant * 0.65 + prevVelocity * 0.35;
        time = now;
      } else if (!last) {
        velocity = 0;
      }
      last = {
        x,
        y,
        dx,
        dy,
        velocity,
      };
      return last;
    },
    end(now: number) {
      const sample = last && {
        ...last,
        velocity: now - time > 80 ? 0 : last.velocity,
      };
      start = null;
      last = null;
      return sample;
    },
    cancel() {
      start = null;
      last = null;
    },
  };
}

export function swipeCommits(sample: GestureSample, threshold = 96) {
  return (
    Math.abs(sample.dx) >= threshold ||
    (Math.abs(sample.dx) >= Math.min(48, threshold) &&
      Math.sign(sample.velocity) === Math.sign(sample.dx) &&
      Math.abs(sample.velocity) >= 0.45 &&
      Math.abs(sample.dx + sample.velocity * 130) >= threshold)
  );
}

export function bindTouchGesture(
  element: HTMLElement,
  handlers: {
    begin: (
      target: Element,
      x: number,
      y: number,
      time: number,
      path: EventTarget[],
    ) => boolean;
    move: (x: number, y: number, time: number) => boolean;
    end: (time: number) => void;
    cancel: () => void;
  },
  axis: "x" | "y" = "x",
) {
  let pointer: number | null = null;
  let touching = false;
  let axisLocked = false;
  let gestureActive = false;
  let captureOwner: number | null = null;
  const markGestureStart = () => {
    if (gestureActive) return;
    gestureActive = true;
    beginTouchGesture();
  };
  const markGestureEnd = () => {
    if (!gestureActive) return;
    gestureActive = false;
    endTouchGesture();
  };
  const release = () => {
    const owner = captureOwner;
    captureOwner = null;
    if (owner !== null && element.hasPointerCapture(owner))
      element.releasePointerCapture(owner);
  };
  const cancel = () => {
    pointer = null;
    touching = false;
    axisLocked = false;
    markGestureEnd();
    handlers.cancel();
    release();
  };
  const down = (event: PointerEvent) => {
    if (axis === "y" || event.pointerType === "mouse") return;
    if (pointer !== null || event.isPrimary === false) {
      cancel();
      return;
    }
    if (
      event.target instanceof Element &&
      handlers.begin(
        event.target,
        event.clientX,
        event.clientY,
        event.timeStamp,
        event.composedPath(),
      )
    ) {
      pointer = event.pointerId;
      axisLocked = false;
      markGestureStart();
    }
  };
  const move = (event: PointerEvent) => {
    if (pointer !== event.pointerId) return;
    if (handlers.move(event.clientX, event.clientY, event.timeStamp)) {
      axisLocked = true;
      if (event.isTrusted) {
        if (!element.hasPointerCapture(event.pointerId))
          element.setPointerCapture(event.pointerId);
        captureOwner = event.pointerId;
      }
    }
  };
  const up = (event: PointerEvent) => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    axisLocked = false;
    markGestureEnd();
    handlers.end(event.timeStamp);
    release();
  };
  const pointerCancel = (event: PointerEvent) => {
    if (pointer === event.pointerId) cancel();
  };
  const lostCapture = (event: PointerEvent) => {
    if (event.target === element) pointerCancel(event);
  };
  const touchStart = (event: TouchEvent) => {
    if (event.touches.length !== 1) {
      cancel();
      return;
    }
    if (pointer !== null) return;
    const touch = event.touches[0];
    if (touch && event.target instanceof Element) {
      touching = handlers.begin(
        event.target,
        touch.clientX,
        touch.clientY,
        event.timeStamp,
        event.composedPath(),
      );
      axisLocked = false;
      if (touching) markGestureStart();
    }
  };
  const touchMove = (event: TouchEvent) => {
    if (event.touches.length !== 1) {
      if (touching || pointer !== null) cancel();
      return;
    }
    if (pointer !== null) {
      if (axisLocked && event.cancelable) event.preventDefault();
      return;
    }
    if (!touching) return;
    const touch = event.touches[0];
    if (!touch) {
      cancel();
      return;
    }
    if (handlers.move(touch.clientX, touch.clientY, event.timeStamp)) {
      axisLocked = true;
      if (event.cancelable) event.preventDefault();
    }
  };
  const touchEnd = (event: TouchEvent) => {
    if (!touching) return;
    touching = false;
    axisLocked = false;
    markGestureEnd();
    handlers.end(event.timeStamp);
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === "Escape") cancel();
  };
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", pointerCancel);
  element.addEventListener("lostpointercapture", lostCapture);
  element.addEventListener("touchstart", touchStart, { passive: true });
  element.addEventListener("touchmove", touchMove, { passive: false });
  element.addEventListener("touchend", touchEnd);
  element.addEventListener("touchcancel", cancel);
  window.addEventListener("blur", cancel);
  document.addEventListener("keydown", key);
  return () => {
    cancel();
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", pointerCancel);
    element.removeEventListener("lostpointercapture", lostCapture);
    element.removeEventListener("touchstart", touchStart);
    element.removeEventListener("touchmove", touchMove);
    element.removeEventListener("touchend", touchEnd);
    element.removeEventListener("touchcancel", cancel);
    window.removeEventListener("blur", cancel);
    document.removeEventListener("keydown", key);
  };
}
