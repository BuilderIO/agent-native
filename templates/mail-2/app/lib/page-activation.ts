/**
 * Whether the person has interacted with this page (pointer or key). Load-time
 * background work must not write to Gmail before this: a page load alone, or a
 * read-only visit, never posts a provider write. Browsers without the
 * User Activation API keep the earlier behavior.
 */
export function hasPageBeenActive(): boolean {
  const activation = (
    navigator as { userActivation?: { hasBeenActive?: boolean } }
  ).userActivation;
  return activation ? activation.hasBeenActive === true : true;
}

let activeGestures = 0;
const gestureEndWaiters = new Set<() => void>();

export function beginTouchGesture(): void {
  activeGestures += 1;
}

export function endTouchGesture(): void {
  if (activeGestures === 0) return;
  activeGestures -= 1;
  if (activeGestures === 0 && gestureEndWaiters.size > 0) {
    const waiters = [...gestureEndWaiters];
    gestureEndWaiters.clear();
    setTimeout(() => {
      for (const waiter of waiters) waiter();
    }, 220);
  }
}

/** Runs `callback` once on the first pointer or key interaction. */
export function onFirstPageActivation(callback: () => void): () => void {
  let cancelled = false;
  const runWhenIdle = () => {
    if (cancelled) return;
    if (activeGestures > 0) {
      gestureEndWaiters.add(runWhenIdle);
      return;
    }
    callback();
  };
  let activationTimer: ReturnType<typeof setTimeout> | undefined;
  const handler = () => {
    if (!hasPageBeenActive()) return;
    cleanup();
    activationTimer = setTimeout(runWhenIdle, 0);
  };
  const cleanup = () => {
    window.removeEventListener("pointerdown", handler, true);
    window.removeEventListener("keydown", handler, true);
  };
  window.addEventListener("pointerdown", handler, true);
  window.addEventListener("keydown", handler, true);
  return () => {
    cancelled = true;
    clearTimeout(activationTimer);
    gestureEndWaiters.delete(runWhenIdle);
    cleanup();
  };
}
