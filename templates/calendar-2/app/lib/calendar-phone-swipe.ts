import {
  createThresholdCrossing,
  createVelocityTracker,
  DRAG_EDGE_GUARD_PX,
  resolveDragAxisLock,
  resolveDragRelease,
  writeDragTransform,
} from "@agent-native/core/client/drag-gesture";
import {
  createSpringAnimation,
  type SpringAnimationHandle,
} from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";

const COMMIT_PX = 60;
const FLICK_VELOCITY = 0.38;
const FLICK_DISTANCE_PX = 24;

export function attachCalendarPhoneSwipe(
  viewport: HTMLElement,
  track: HTMLElement,
  preparePreview: () => boolean,
  navigate: (direction: -1 | 1) => Promise<boolean>,
) {
  let touch: {
    id: number;
    x: number;
    y: number;
    width: number;
    axis: ReturnType<typeof resolveDragAxisLock>;
    origin: number;
    hasPreview: boolean;
  } | null = null;
  let animation: SpringAnimationHandle | null = null;
  let paintFrame: number | null = null;
  let navigationFrame: number | null = null;
  let navigationPending = false;
  let generation = 0;
  let offset = 0;
  let clickDeadline = 0;
  const velocity = createVelocityTracker();
  const threshold = createThresholdCrossing(COMMIT_PX);

  const stopAnimation = () => {
    animation?.cancel();
    animation = null;
    if (navigationFrame !== null) cancelAnimationFrame(navigationFrame);
    navigationFrame = null;
  };
  const clearPaint = () => {
    if (paintFrame !== null) cancelAnimationFrame(paintFrame);
    paintFrame = null;
    track.style.removeProperty("transform");
    track.style.removeProperty("will-change");
  };
  const reset = () => {
    touch = null;
    stopAnimation();
    navigationPending = false;
    generation += 1;
    offset = 0;
    clearPaint();
  };
  const settle = (destination: number, width: number, speed: number) => {
    if (paintFrame !== null) cancelAnimationFrame(paintFrame);
    paintFrame = null;
    animation = createSpringAnimation({
      from: offset,
      to: destination,
      velocityPxPerMs: speed,
      stiffness: 530,
      damping: 45,
      onFrame: (position) => {
        offset = Math.max(-width, Math.min(width, position));
        writeDragTransform(track, "x", offset);
      },
      onComplete: () => {
        track.style.removeProperty("will-change");
        if (destination === 0) {
          clearPaint();
          return;
        }
        const committedGeneration = generation;
        navigationPending = true;
        navigationFrame = requestAnimationFrame(() => {
          navigationFrame = null;
          const direction = destination < 0 ? 1 : -1;
          void navigate(direction).then(
            (accepted) => {
              if (committedGeneration !== generation || accepted) return;
              navigationPending = false;
              track.style.willChange = "transform";
              settle(0, width, 0);
            },
            (error: unknown) => {
              if (committedGeneration !== generation) return;
              navigationPending = false;
              track.style.willChange = "transform";
              settle(0, width, 0);
              console.error(error);
            },
          );
        });
      },
    });
  };
  const end = (cancelled: boolean, time: number) => {
    const current = touch;
    touch = null;
    if (current?.axis !== "locked") return;
    clickDeadline = performance.now() + 500;
    const speed = cancelled ? 0 : velocity.velocity(time);
    const side = cancelled
      ? 0
      : resolveDragRelease({
          offset,
          velocity: speed,
          threshold: COMMIT_PX,
          flickVelocity: FLICK_VELOCITY,
          flickMinDistance: FLICK_DISTANCE_PX,
        });
    if (!current.hasPreview) {
      reset();
      if (side !== 0) {
        const committedGeneration = generation;
        navigationPending = true;
        void navigate(side < 0 ? 1 : -1)
          .catch(console.error)
          .finally(() => {
            if (committedGeneration === generation) navigationPending = false;
          });
      }
      return;
    }
    settle(side * current.width, current.width, speed);
  };
  const start = (event: TouchEvent) => {
    if (event.touches.length !== 1) {
      end(true, event.timeStamp);
      return;
    }
    if (navigationPending) return;
    const point = event.touches.item(0);
    const width = viewport.getBoundingClientRect().width || window.innerWidth;
    if (!point || point.clientX < DRAG_EDGE_GUARD_PX || width <= 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [contenteditable]")
    )
      return;
    touch = {
      id: point.identifier,
      x: point.clientX,
      y: point.clientY,
      width,
      axis: "pending",
      origin: 0,
      hasPreview: false,
    };
    clickDeadline = 0;
    velocity.reset();
    velocity.add(0, event.timeStamp);
    threshold.reset();
  };
  const move = (event: TouchEvent) => {
    const current = touch;
    const point = event.touches.item(0);
    if (!current || !point || point.identifier !== current.id) return;
    const delta = point.clientX - current.x;
    if (current.axis === "pending") {
      current.axis = event.cancelable
        ? resolveDragAxisLock(delta, point.clientY - current.y, "x")
        : "rejected";
      if (current.axis === "locked") {
        const scroller =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>(".calendar-grid-scroll")
            : null;
        const scrollsRight =
          scroller !== null &&
          scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1;
        const scrollsLeft = scroller !== null && scroller.scrollLeft > 1;
        if (scroller !== null && (delta < 0 ? scrollsRight : scrollsLeft)) {
          touch = null;
          return;
        }
        stopAnimation();
        current.origin = offset;
        current.hasPreview = preparePreview();
        track.style.willChange = "transform";
      }
    }
    if (current.axis !== "locked" || !event.cancelable) return;
    event.preventDefault();
    velocity.add(delta, event.timeStamp);
    offset = Math.max(
      -current.width,
      Math.min(current.width, current.origin + delta),
    );
    const armed = threshold.update(offset);
    if (armed !== null) triggerHapticImpact(armed === 0 ? "light" : "medium");
    if (current.hasPreview && paintFrame === null) {
      paintFrame = requestAnimationFrame(() => {
        paintFrame = null;
        writeDragTransform(track, "x", offset);
      });
    }
  };
  const finish = (event: TouchEvent) => {
    if (event.touches.length === 0) {
      end(event.type === "touchcancel", event.timeStamp);
    }
  };
  const click = (event: MouseEvent) => {
    if (event.detail === 0 || performance.now() >= clickDeadline) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  viewport.addEventListener("touchstart", start, { passive: true });
  viewport.addEventListener("touchmove", move, { passive: false });
  viewport.addEventListener("touchend", finish);
  viewport.addEventListener("touchcancel", finish);
  viewport.addEventListener("click", click, true);
  window.addEventListener("resize", reset);
  window.addEventListener("blur", reset);
  const visibility = () => {
    if (document.visibilityState === "hidden") reset();
  };
  document.addEventListener("visibilitychange", visibility);
  return {
    reset,
    destroy() {
      reset();
      viewport.removeEventListener("touchstart", start);
      viewport.removeEventListener("touchmove", move);
      viewport.removeEventListener("touchend", finish);
      viewport.removeEventListener("touchcancel", finish);
      viewport.removeEventListener("click", click, true);
      window.removeEventListener("resize", reset);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", visibility);
    },
  };
}
