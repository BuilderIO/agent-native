const INTENT_EVENTS = [
  "pointerdown",
  "keydown",
  "wheel",
  "touchstart",
] as const;
const QUIET_MS = 2500;
const MAX_WAIT_MS = 9000;
const IDLE_TIMEOUT_MS = 3000;
const FALLBACK_MS = 1500;

export function scheduleWarmAfterInteraction(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }
  let settled = false;
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let maxTimer: ReturnType<typeof setTimeout> | undefined;
  let idleCancel: (() => void) | undefined;
  const run = () => {
    if (settled) return;
    settled = true;
    for (const name of INTENT_EVENTS)
      document.removeEventListener(name, onIntent, true);
    clearTimeout(quietTimer);
    clearTimeout(maxTimer);
    if (typeof requestIdleCallback === "function") {
      const idleId = requestIdleCallback(callback, {
        timeout: IDLE_TIMEOUT_MS,
      });
      idleCancel = () => cancelIdleCallback(idleId);
      return;
    }
    const fallbackId = setTimeout(callback, FALLBACK_MS);
    idleCancel = () => clearTimeout(fallbackId);
  };
  const onIntent = () => {
    if (settled) return;
    clearTimeout(quietTimer);
    quietTimer = setTimeout(run, QUIET_MS);
  };
  for (const name of INTENT_EVENTS)
    document.addEventListener(name, onIntent, true);
  maxTimer = setTimeout(run, MAX_WAIT_MS);
  return () => {
    settled = true;
    for (const name of INTENT_EVENTS)
      document.removeEventListener(name, onIntent, true);
    clearTimeout(quietTimer);
    clearTimeout(maxTimer);
    idleCancel?.();
  };
}
