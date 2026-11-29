/**
 * Finger-tracking drag primitive for mobile WebViews (iOS WKWebView, Android
 * WebView, mobile Safari/Chrome). Framework-agnostic; `useDragGesture` wraps it
 * for React.
 *
 * Contract that keeps drags at display refresh rate:
 * - No framework state is touched while the finger moves. Position is written
 *   straight to `target.style.transform` (translate3d) once per animation frame.
 * - Touch input uses a non-passive `touchmove` that calls `preventDefault()`
 *   only after the gesture locks onto its own axis, so the perpendicular native
 *   scroll (and its momentum) is never blocked.
 * - Touches that start inside the left edge zone are ignored so the iOS
 *   edge-swipe-back navigation keeps working.
 */

export type DragAxis = "x" | "y";

export type DragLockState = "idle" | "tracking" | "locked" | "rejected";

export const DRAG_SLOP_PX = 10;
export const DRAG_AXIS_BIAS = 1.25;
export const DRAG_EDGE_GUARD_PX = 24;
export const DRAG_VELOCITY_WINDOW_MS = 80;
export const DRAG_FLICK_VELOCITY = 0.45;
export const DRAG_FLICK_MIN_DISTANCE_PX = 16;
export const DRAG_HYSTERESIS_PX = 8;
export const DRAG_RUBBER_BAND_COEFFICIENT = 0.55;
export const DRAG_GHOST_CLICK_MS = 250;
export const DRAG_SETTLE_MS = 320;
export const DRAG_SETTLE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Decides which axis a pending touch belongs to. Returns `"pending"` until the
 * finger leaves the slop radius, then `"locked"` when movement on `axis`
 * dominates by `bias`, otherwise `"rejected"` (the browser keeps the scroll).
 */
export function resolveDragAxisLock(
  dx: number,
  dy: number,
  axis: DragAxis,
  slop: number = DRAG_SLOP_PX,
  bias: number = DRAG_AXIS_BIAS,
): "pending" | "locked" | "rejected" {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.hypot(ax, ay) < slop) return "pending";
  const main = axis === "x" ? ax : ay;
  const cross = axis === "x" ? ay : ax;
  return main > cross * bias ? "locked" : "rejected";
}

/**
 * iOS UIScrollView rubber band: `(1 - 1 / (x * c / d + 1)) * d`. Approaches
 * `dimension` asymptotically, so the element never escapes the viewport.
 */
export function rubberBand(
  overshoot: number,
  dimension: number,
  coefficient: number = DRAG_RUBBER_BAND_COEFFICIENT,
): number {
  if (overshoot === 0 || dimension <= 0) return 0;
  const abs = Math.abs(overshoot);
  const damped = (1 - 1 / ((abs * coefficient) / dimension + 1)) * dimension;
  return Math.sign(overshoot) * damped;
}

/** Clamps `value` to `[min, max]`, rubber-banding whatever lies outside. */
export function rubberBandClamp(
  value: number,
  min: number,
  max: number,
  dimension: number,
  coefficient: number = DRAG_RUBBER_BAND_COEFFICIENT,
): number {
  if (value < min) return min + rubberBand(value - min, dimension, coefficient);
  if (value > max) return max + rubberBand(value - max, dimension, coefficient);
  return value;
}

export interface VelocityTracker {
  add(position: number, timeMs: number): void;
  /** Velocity in px/ms over the trailing window; 0 when the finger stopped. */
  velocity(nowMs: number): number;
  reset(): void;
}

/**
 * Rolling-window velocity. Only samples from the last `windowMs` count, so a
 * finger that pauses before lifting releases with ~0 velocity instead of the
 * stale speed of an earlier flick.
 */
export function createVelocityTracker(
  windowMs: number = DRAG_VELOCITY_WINDOW_MS,
): VelocityTracker {
  let samples: Array<{ p: number; t: number }> = [];
  const prune = (now: number) => {
    const cutoff = now - windowMs;
    const keepFrom = samples.findIndex((s) => s.t >= cutoff);
    samples = samples.slice(keepFrom === -1 ? -1 : keepFrom);
  };
  return {
    add(position, timeMs) {
      samples.push({ p: position, t: timeMs });
      prune(timeMs);
    },
    velocity(nowMs) {
      const last = samples.at(-1);
      if (!last || nowMs - last.t > windowMs) return 0;
      const first = samples.find((s) => s.t >= nowMs - windowMs) ?? last;
      const dt = last.t - first.t;
      if (dt <= 0) return 0;
      return (last.p - first.p) / dt;
    },
    reset() {
      samples = [];
    },
  };
}

export type DragSide = -1 | 0 | 1;

export interface ThresholdCrossing {
  /** Feeds the current offset; returns the side newly armed/disarmed, or `null` when unchanged. */
  update(offset: number): DragSide | null;
  readonly armed: DragSide;
  reset(): void;
}

/**
 * Arms at `|offset| >= threshold` and disarms only below
 * `threshold - hysteresis`, so a finger resting on the boundary fires one
 * haptic per real crossing instead of chattering every frame.
 */
export function createThresholdCrossing(
  threshold: number,
  hysteresis: number = DRAG_HYSTERESIS_PX,
): ThresholdCrossing {
  let armed: DragSide = 0;
  return {
    update(offset) {
      const abs = Math.abs(offset);
      const side: DragSide = offset < 0 ? -1 : 1;
      let next: DragSide = armed;
      if (armed !== 0 && side !== armed) {
        next = abs >= threshold ? side : 0;
      } else if (armed === 0 && abs >= threshold) {
        next = side;
      } else if (armed !== 0 && abs < threshold - hysteresis) {
        next = 0;
      }
      if (next === armed) return null;
      armed = next;
      return armed;
    },
    get armed() {
      return armed;
    },
    reset() {
      armed = 0;
    },
  };
}

export interface DragReleaseDecisionInput {
  offset: number;
  velocity: number;
  threshold: number;
  flickVelocity?: number | undefined;
  flickMinDistance?: number | undefined;
}

/**
 * Release decision: a fast flick commits below the distance threshold, and a
 * fast flick back toward the origin cancels even past it.
 */
export function resolveDragRelease({
  offset,
  velocity,
  threshold,
  flickVelocity = DRAG_FLICK_VELOCITY,
  flickMinDistance = DRAG_FLICK_MIN_DISTANCE_PX,
}: DragReleaseDecisionInput): DragSide {
  const side: DragSide = offset < 0 ? -1 : offset > 0 ? 1 : 0;
  if (side === 0) return 0;
  const flicking = Math.abs(velocity) >= flickVelocity;
  if (flicking && Math.sign(velocity) !== side) return 0;
  if (Math.abs(offset) >= threshold) return side;
  if (flicking && Math.abs(offset) >= flickMinDistance) return side;
  return 0;
}

export interface DragMoveDetail {
  /** Raw finger delta on the gesture axis since lock. */
  delta: number;
  /** Delta after bounds + rubber band; this is what `target` is translated by. */
  offset: number;
  /** px/ms on the gesture axis. */
  velocity: number;
  armed: DragSide;
}

export interface DragEndDetail extends DragMoveDetail {
  /** Side to commit to, or 0 to snap back. Always 0 when `cancelled`. */
  commit: DragSide;
  cancelled: boolean;
}

export interface DragGestureOptions {
  axis?: DragAxis | undefined;
  /** Element whose transform tracks the finger. Omit to drive visuals from `onMove`. */
  target?: (HTMLElement | (() => HTMLElement | null)) | undefined;
  /** Distance that arms a commit; also the haptic threshold. */
  threshold?: number | undefined;
  /** Allowed offset range before rubber banding, e.g. `{ min: -Infinity, max: 0 }` for left-only. */
  bounds?: { min?: number | undefined; max?: number | undefined } | undefined;
  /** Rubber band reference length; defaults to the element's size on the axis. */
  rubberBandDimension?: number | undefined;
  slop?: number | undefined;
  axisBias?: number | undefined;
  /** Ignore touches starting this close to the left edge (iOS back swipe). 0 disables. */
  edgeGuardPx?: number | undefined;
  flickVelocity?: number | undefined;
  hysteresisPx?: number | undefined;
  /** Also track mouse/pen through pointer events. Touch always uses touch events. */
  allowMouse?: boolean | undefined;
  /** Touches starting inside a match are left alone. */
  ignoreSelector?: string | undefined;
  enabled?: boolean | undefined;
  /** Return false to refuse a gesture before it locks. */
  canStart?:
    | ((event: {
        clientX: number;
        clientY: number;
        target: EventTarget | null;
      }) => boolean)
    | undefined;
  onLock?: (() => void) | undefined;
  /** Called at most once per animation frame while locked. */
  onMove?: ((detail: DragMoveDetail) => void) | undefined;
  /** Fires once per threshold crossing — wire haptics here. */
  onThresholdChange?: ((armed: DragSide) => void) | undefined;
  onEnd?: ((detail: DragEndDetail) => void) | undefined;
}

export interface SettleOptions {
  durationMs?: number;
  easing?: string;
}

export interface DragGestureController {
  readonly state: DragLockState;
  /** Animates `target` to `offset` on the axis, then clears `will-change`. */
  settle(offset: number, options?: SettleOptions): Promise<void>;
  update(options: Partial<DragGestureOptions>): void;
  destroy(): void;
}

const DEFAULT_IGNORE_SELECTOR =
  "input, textarea, select, [contenteditable=''], [contenteditable='true'], [data-drag-ignore]";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/** Writes the translate3d for `offset` on `axis`; the only per-frame DOM write. */
export function writeDragTransform(
  el: HTMLElement,
  axis: DragAxis,
  offset: number,
): void {
  el.style.transform =
    axis === "x"
      ? `translate3d(${offset}px, 0, 0)`
      : `translate3d(0, ${offset}px, 0)`;
}

/**
 * Swallows the synthetic click WebKit dispatches after a touch sequence, so
 * lifting a dragged row never also opens it.
 */
export function suppressGhostClick(
  durationMs: number = DRAG_GHOST_CLICK_MS,
): void {
  if (typeof window === "undefined") return;
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    cleanup();
  };
  const timer = window.setTimeout(() => cleanup(), durationMs);
  function cleanup() {
    window.clearTimeout(timer);
    window.removeEventListener("click", swallow, true);
  }
  window.addEventListener("click", swallow, true);
}

export function createDragGesture(
  element: HTMLElement,
  initialOptions: DragGestureOptions = {},
): DragGestureController {
  let options: DragGestureOptions = { ...initialOptions };
  let state: DragLockState = "idle";
  let startX = 0;
  let startY = 0;
  let lockOrigin = 0;
  let delta = 0;
  let offset = 0;
  let activeTouchId: number | null = null;
  let activePointerId: number | null = null;
  let rafId: number | null = null;
  let settleToken = 0;
  const tracker = createVelocityTracker();
  let crossing = createThresholdCrossing(
    options.threshold ?? Number.POSITIVE_INFINITY,
    options.hysteresisPx,
  );

  const axis = () => options.axis ?? "x";
  const resolveTarget = (): HTMLElement | null => {
    const t = options.target;
    return typeof t === "function" ? t() : (t ?? null);
  };

  const previousTouchAction = element.style.touchAction;
  element.style.touchAction = axis() === "x" ? "pan-y" : "pan-x";

  const computeOffset = (rawDelta: number): number => {
    const min = options.bounds?.min ?? Number.NEGATIVE_INFINITY;
    const max = options.bounds?.max ?? Number.POSITIVE_INFINITY;
    const dimension =
      options.rubberBandDimension ??
      (axis() === "x" ? element.clientWidth : element.clientHeight);
    return rubberBandClamp(rawDelta, min, max, Math.max(1, dimension));
  };

  const flush = () => {
    rafId = null;
    if (state !== "locked") return;
    const target = resolveTarget();
    if (target) writeDragTransform(target, axis(), offset);
    options.onMove?.({
      delta,
      offset,
      velocity: tracker.velocity(now()),
      armed: crossing.armed,
    });
  };

  const scheduleFlush = () => {
    if (rafId === null) rafId = requestAnimationFrame(flush);
  };

  const cancelFlush = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  };

  const begin = (
    x: number,
    y: number,
    eventTarget: EventTarget | null,
  ): boolean => {
    if (options.enabled === false || state !== "idle") return false;
    const edge = options.edgeGuardPx ?? DRAG_EDGE_GUARD_PX;
    if (edge > 0 && x < edge) return false;
    const ignore = options.ignoreSelector ?? DEFAULT_IGNORE_SELECTOR;
    if (
      eventTarget instanceof Element &&
      ignore &&
      eventTarget.closest(ignore)
    ) {
      return false;
    }
    if (
      options.canStart &&
      !options.canStart({ clientX: x, clientY: y, target: eventTarget })
    ) {
      return false;
    }
    state = "tracking";
    startX = x;
    startY = y;
    delta = 0;
    offset = 0;
    tracker.reset();
    crossing.reset();
    return true;
  };

  const lock = (main: number) => {
    state = "locked";
    lockOrigin = main;
    settleToken += 1;
    const target = resolveTarget();
    if (target) {
      target.style.transition = "none";
      target.style.willChange = "transform";
    }
    options.onLock?.();
  };

  const move = (x: number, y: number): boolean => {
    if (state === "idle" || state === "rejected") return false;
    const dx = x - startX;
    const dy = y - startY;
    if (state === "tracking") {
      const decision = resolveDragAxisLock(
        dx,
        dy,
        axis(),
        options.slop,
        options.axisBias,
      );
      if (decision === "pending") return false;
      if (decision === "rejected") {
        state = "rejected";
        return false;
      }
      lock(axis() === "x" ? x : y);
    }
    const main = axis() === "x" ? x : y;
    delta = main - lockOrigin;
    offset = computeOffset(delta);
    tracker.add(delta, now());
    const changed = crossing.update(offset);
    if (changed !== null) options.onThresholdChange?.(changed);
    scheduleFlush();
    return true;
  };

  const end = (cancelled: boolean) => {
    const wasLocked = state === "locked";
    state = "idle";
    activeTouchId = null;
    activePointerId = null;
    if (!wasLocked) return;
    cancelFlush();
    const target = resolveTarget();
    if (target) writeDragTransform(target, axis(), offset);
    const velocity = tracker.velocity(now());
    const commit = cancelled
      ? 0
      : resolveDragRelease({
          offset,
          velocity,
          threshold: options.threshold ?? Number.POSITIVE_INFINITY,
          flickVelocity: options.flickVelocity,
        });
    suppressGhostClick();
    options.onEnd?.({
      delta,
      offset,
      velocity,
      armed: crossing.armed,
      commit,
      cancelled,
    });
  };

  const findTouch = (list: TouchList): Touch | null => {
    for (let i = 0; i < list.length; i++) {
      const touch = list.item(i);
      if (touch && touch.identifier === activeTouchId) return touch;
    }
    return null;
  };

  const onTouchStart = (event: TouchEvent) => {
    if (event.touches.length > 1) {
      if (state !== "idle") end(true);
      return;
    }
    const touch = event.changedTouches.item(0);
    if (!touch) return;
    if (begin(touch.clientX, touch.clientY, event.target)) {
      activeTouchId = touch.identifier;
    }
  };

  const onTouchMove = (event: TouchEvent) => {
    if (activeTouchId === null) return;
    const touch = findTouch(event.changedTouches);
    if (!touch) return;
    if (move(touch.clientX, touch.clientY) && event.cancelable) {
      event.preventDefault();
    }
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (activeTouchId === null || !findTouch(event.changedTouches)) return;
    end(event.type === "touchcancel");
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !options.allowMouse) return;
    if (event.button !== 0) return;
    if (begin(event.clientX, event.clientY, event.target)) {
      activePointerId = event.pointerId;
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) return;
    if (move(event.clientX, event.clientY)) {
      event.preventDefault();
      if (!element.hasPointerCapture(event.pointerId)) {
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          return;
        }
      }
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) return;
    end(event.type === "pointercancel");
  };

  const touchMoveOptions: AddEventListenerOptions = { passive: false };
  element.addEventListener("touchstart", onTouchStart, { passive: true });
  element.addEventListener("touchmove", onTouchMove, touchMoveOptions);
  element.addEventListener("touchend", onTouchEnd);
  element.addEventListener("touchcancel", onTouchEnd);
  element.addEventListener("pointerdown", onPointerDown);
  element.addEventListener("pointermove", onPointerMove);
  element.addEventListener("pointerup", onPointerUp);
  element.addEventListener("pointercancel", onPointerUp);

  return {
    get state() {
      return state;
    },
    settle(to, settleOptions = {}) {
      const target = resolveTarget();
      if (!target) return Promise.resolve();
      const token = ++settleToken;
      const duration = prefersReducedMotion()
        ? 0
        : (settleOptions.durationMs ?? DRAG_SETTLE_MS);
      const clear = () => {
        if (token !== settleToken) return;
        target.style.transition = "";
        target.style.willChange = "";
      };
      if (duration <= 0) {
        target.style.transition = "none";
        writeDragTransform(target, axis(), to);
        clear();
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          target.removeEventListener("transitionend", onTransitionEnd);
          window.clearTimeout(fallback);
          clear();
          resolve();
        };
        const onTransitionEnd = (event: TransitionEvent) => {
          if (event.target === target && event.propertyName === "transform")
            finish();
        };
        const fallback = window.setTimeout(finish, duration + 50);
        target.addEventListener("transitionend", onTransitionEnd);
        target.style.willChange = "transform";
        target.style.transition = `transform ${duration}ms ${settleOptions.easing ?? DRAG_SETTLE_EASING}`;
        writeDragTransform(target, axis(), to);
      });
    },
    update(next) {
      const thresholdChanged =
        next.threshold !== undefined && next.threshold !== options.threshold;
      const hysteresisChanged =
        next.hysteresisPx !== undefined &&
        next.hysteresisPx !== options.hysteresisPx;
      options = { ...options, ...next };
      if (thresholdChanged || hysteresisChanged) {
        crossing = createThresholdCrossing(
          options.threshold ?? Number.POSITIVE_INFINITY,
          options.hysteresisPx,
        );
      }
      element.style.touchAction = axis() === "x" ? "pan-y" : "pan-x";
      if (options.enabled === false && state !== "idle") end(true);
    },
    destroy() {
      if (state !== "idle") end(true);
      cancelFlush();
      element.style.touchAction = previousTouchAction;
      element.removeEventListener("touchstart", onTouchStart);
      element.removeEventListener("touchmove", onTouchMove, touchMoveOptions);
      element.removeEventListener("touchend", onTouchEnd);
      element.removeEventListener("touchcancel", onTouchEnd);
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
    },
  };
}
