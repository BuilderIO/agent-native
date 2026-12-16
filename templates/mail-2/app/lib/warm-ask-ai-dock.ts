import { isNativeMobileApp } from "./native-mobile-app";

type AskAiDockLoader = () => Promise<unknown>;

let warm: Promise<void> | null = null;

function scheduleWarm(load: AskAiDockLoader): void {
  const idle = () => void warmAskAiDock(load);
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(idle, { timeout: 2_000 });
    return;
  }
  window.setTimeout(idle, 1_000);
}

export function warmAskAiDock(load: AskAiDockLoader): Promise<void> {
  warm ??= load().then(
    () => undefined,
    (error) => {
      warm = null;
      console.warn("[mail-2] unable to warm the Ask AI dock", error);
    },
  );
  return warm;
}

// The dock is speculative until the user opens it. Warming its large chat
// graph during the first paint competes with an opened conversation for the
// main thread and bandwidth, so wait for load and then idle time.
export function installAskAiDockWarmup(load: AskAiDockLoader): void {
  // The native shell supplies its own chat. Explicit web dock opens still lazy-load it.
  if (isNativeMobileApp()) return;
  const start = () => scheduleWarm(load);
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  window.addEventListener("online", () => void warmAskAiDock(load));
}
