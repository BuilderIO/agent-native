export const FLUID_AXIS_LOCK_PX = 10;
export const FLUID_AXIS_RATIO = 1.15;
export const FLUID_FLICK_VELOCITY = 0.35;
export const FLUID_VELOCITY_STALE_MS = 80;
export const FLUID_EDGE_ZONE_PX = 28;

export type GestureAxisState = "pending" | "horizontal" | "vertical";

export interface VelocitySample {
  x: number;
  y: number;
  dx: number;
  dy: number;
  velocityX: number;
}

export function resolveAxisLock(
  dx: number,
  dy: number,
  slop = FLUID_AXIS_LOCK_PX,
  ratio = FLUID_AXIS_RATIO,
): GestureAxisState {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return "pending";
  return Math.abs(dx) > Math.abs(dy) * ratio ? "horizontal" : "vertical";
}

export function rubberBandDamp(excess: number, dimension: number): number {
  const c = Math.max(1, dimension);
  const abs = Math.abs(excess);
  return Math.sign(excess) * (abs / (1 + abs / c));
}

export function rubberBandRange(
  value: number,
  min: number,
  max: number,
  dimension: number,
): number {
  if (value < min) {
    return min + rubberBandDamp(value - min, dimension);
  }
  if (value > max) {
    return max + rubberBandDamp(value - max, dimension);
  }
  return value;
}

export function shouldCommitVelocitySwipe(
  distance: number,
  velocity: number,
  thresholdPx: number,
  minFlickDistancePx = 24,
  flickVelocity = FLUID_FLICK_VELOCITY,
): boolean {
  if (distance === 0) return false;
  const reversing =
    velocity !== 0 &&
    Math.sign(velocity) !== Math.sign(distance) &&
    Math.abs(velocity) >= flickVelocity;
  if (reversing) return false;
  if (Math.abs(distance) >= thresholdPx) return true;
  return (
    Math.abs(distance) >= minFlickDistancePx &&
    Math.sign(velocity) === Math.sign(distance) &&
    Math.abs(velocity) >= flickVelocity
  );
}

export function createVelocityTracker() {
  let startX = 0;
  let startY = 0;
  let lastDx = 0;
  let lastTime = 0;
  let velocityX = 0;
  let axis: GestureAxisState = "pending";
  let active = false;

  return {
    begin(x: number, y: number, now: number, initialOffset = 0) {
      startX = x - initialOffset;
      startY = y;
      lastDx = initialOffset;
      lastTime = now;
      velocityX = 0;
      axis = initialOffset !== 0 ? "horizontal" : "pending";
      active = true;
    },
    move(x: number, y: number, now: number): VelocitySample | null {
      if (!active || axis === "vertical") return null;
      const dx = x - startX;
      const dy = y - startY;
      if (axis === "pending") {
        axis = resolveAxisLock(dx, dy);
        if (axis !== "horizontal") return null;
      }
      const rawDt = now - lastTime;
      if (rawDt >= 1) {
        const instant = (dx - lastDx) / rawDt;
        velocityX =
          velocityX === 0 || Math.sign(instant) !== Math.sign(velocityX)
            ? instant
            : instant * 0.65 + velocityX * 0.35;
        lastDx = dx;
        lastTime = now;
      } else if (dx !== lastDx) {
        const instant = (dx - lastDx) / 8;
        velocityX =
          velocityX === 0 || Math.sign(instant) !== Math.sign(velocityX)
            ? instant
            : instant * 0.65 + velocityX * 0.35;
        lastDx = dx;
      }
      return { x, y, dx, dy, velocityX };
    },
    axis(): GestureAxisState {
      return axis;
    },
    end(now: number): { dx: number; velocityX: number } | null {
      if (!active) return null;
      const dx = lastDx;
      const stale = now - lastTime > FLUID_VELOCITY_STALE_MS;
      const vel = stale ? 0 : velocityX;
      active = false;
      axis = "pending";
      return { dx, velocityX: vel };
    },
    cancel() {
      active = false;
      axis = "pending";
      velocityX = 0;
    },
  };
}

export function readTranslateX(element: HTMLElement | null): number {
  if (!element || typeof window === "undefined") return 0;
  const inline = element.style.transform;
  const inlineMatch =
    /translate3d\(\s*(-?\d+(?:\.\d+)?)px/.exec(inline) ??
    /translateX\(\s*(-?\d+(?:\.\d+)?)px/.exec(inline);
  if (inlineMatch?.[1]) {
    const parsed = Number.parseFloat(inlineMatch[1]);
    if (Number.isFinite(parsed)) return parsed;
  }
  const computed = window.getComputedStyle(element).transform;
  if (!computed || computed === "none") return 0;
  const matrixMatch =
    /matrix\([^,]+,[^,]+,[^,]+,[^,]+,\s*(-?\d+(?:\.\d+)?)/.exec(computed);
  if (matrixMatch?.[1]) {
    const parsed = Number.parseFloat(matrixMatch[1]);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const matrix3dMatch = /matrix3d\((?:[^,]+,){12}\s*(-?\d+(?:\.\d+)?)/.exec(
    computed,
  );
  if (matrix3dMatch?.[1]) {
    const parsed = Number.parseFloat(matrix3dMatch[1]);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface SpringAnimationHandle {
  cancel: () => number;
  currentValue: () => number;
}

export function createSpringAnimation(options: {
  from: number;
  to: number;
  velocityPxPerMs?: number;
  stiffness?: number;
  damping?: number;
  onFrame: (value: number) => void;
  onComplete?: () => void;
}): SpringAnimationHandle {
  const {
    from,
    to,
    velocityPxPerMs = 0,
    stiffness = 340,
    damping = 34,
    onFrame,
    onComplete,
  } = options;

  let pos = from;
  let vel = velocityPxPerMs * 1000;
  let rafId = 0;
  let lastTime = 0;
  let finished = false;

  if (
    prefersReducedMotion() ||
    (Math.abs(to - from) < 0.5 && Math.abs(vel) < 10)
  ) {
    pos = to;
    finished = true;
    onFrame(to);
    onComplete?.();
    return {
      cancel: () => pos,
      currentValue: () => pos,
    };
  }

  const step = (now: number) => {
    if (finished) return;
    if (lastTime === 0) {
      lastTime = now;
      rafId = window.requestAnimationFrame(step);
      return;
    }
    const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const force = (to - pos) * stiffness;
    const accel = force - vel * damping;
    vel += accel * dt;
    pos += vel * dt;

    if (Math.abs(to - pos) < 0.5 && Math.abs(vel) < 12) {
      pos = to;
      finished = true;
      onFrame(to);
      onComplete?.();
      return;
    }

    onFrame(pos);
    rafId = window.requestAnimationFrame(step);
  };

  onFrame(pos);
  rafId = window.requestAnimationFrame(step);

  return {
    cancel: () => {
      if (!finished) {
        finished = true;
        window.cancelAnimationFrame(rafId);
      }
      return pos;
    },
    currentValue: () => pos,
  };
}

export function trySetPointerCapture(
  element: HTMLElement,
  pointerId: number,
): boolean {
  const fn = (element as { setPointerCapture?: (id: number) => void })
    .setPointerCapture;
  if (typeof fn !== "function") return false;
  try {
    fn.call(element, pointerId);
    return true;
  } catch (error) {
    console.debug("setPointerCapture skipped", error);
    return false;
  }
}

export function tryReleasePointerCapture(
  element: HTMLElement,
  pointerId: number,
): void {
  const hasFn = (element as { hasPointerCapture?: (id: number) => boolean })
    .hasPointerCapture;
  const releaseFn = (
    element as { releasePointerCapture?: (id: number) => void }
  ).releasePointerCapture;
  if (
    typeof hasFn === "function" &&
    typeof releaseFn === "function" &&
    hasFn.call(element, pointerId)
  ) {
    releaseFn.call(element, pointerId);
  }
}
