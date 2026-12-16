import { useSyncExternalStore } from "react";

export const APP_SETUP_STEP_KEYS = ["project", "install", "start"] as const;

/** Index of the step a container status message belongs to. Unknown text maps to the first step so raw status never reaches the UI. */
export function appSetupStep(message: string | undefined): number {
  const text = (message ?? "").toLowerCase();
  if (/dev server|start|serv|launch|run|boot|port/.test(text)) return 2;
  if (/install|dependenc|packages?|npm|pnpm|yarn|bun/.test(text)) return 1;
  return 0;
}

let current: { message: string | undefined } | null = null;
const listeners = new Set<() => void>();

export function setAppSetupProgress(
  next: { message: string | undefined } | null,
): void {
  if (current === next || (current && next && current.message === next.message))
    return;
  current = next;
  listeners.forEach((l) => l());
}

export function useAppSetupProgress(): { message: string | undefined } | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
