import { useSyncExternalStore } from "react";

export const APP_SETUP_STEP_KEYS = ["project", "install", "start"] as const;

/** Index of the step a container status message belongs to. Unknown text maps to the first step so raw status never reaches the UI. */
export function appSetupStep(message: string | undefined): number {
  const text = (message ?? "").toLowerCase();
  if (/install|dependenc|packages?|npm|pnpm|yarn|bun/.test(text)) return 1;
  if (/dev server|listening|port/.test(text)) return 2;
  return 0;
}

let current: number | null = null;
const listeners = new Set<() => void>();

// Steps never move back: a late or reordered message must not un-tick a finished step.
export function setAppSetupProgress(message: string | null | undefined): void {
  const next =
    message === null ? null : Math.max(current ?? 0, appSetupStep(message));
  if (current === next) return;
  current = next;
  listeners.forEach((l) => l());
}

export function useAppSetupProgress(): number | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
