import { useEffect, useSyncExternalStore } from "react";

export const INBOX_FIRST_PAINT_FALLBACK_MS = 1500;

let done = false;
let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function armFallback(): void {
  if (done || fallbackTimer !== null || typeof window === "undefined") return;
  fallbackTimer = setTimeout(
    openInboxFirstPaint,
    INBOX_FIRST_PAINT_FALLBACK_MS,
  );
}

export function openInboxFirstPaint(): void {
  if (done) return;
  done = true;
  if (fallbackTimer !== null) clearTimeout(fallbackTimer);
  fallbackTimer = null;
  for (const listener of [...listeners]) listener();
}

export function isInboxFirstPaintDone(): boolean {
  return done;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  armFallback();
  return () => {
    listeners.delete(listener);
  };
}

export function useInboxFirstPaintDone(): boolean {
  return useSyncExternalStore(subscribe, isInboxFirstPaintDone, () => false);
}

export function useOpenInboxFirstPaintWhen(condition: boolean): void {
  useEffect(() => {
    if (condition) openInboxFirstPaint();
  }, [condition]);
}

export function useDeferredReadOpen(immediate = false): boolean {
  const firstPaintDone = useInboxFirstPaintDone();
  return immediate || firstPaintDone;
}

export function resetInboxFirstPaintForTests(): void {
  if (fallbackTimer !== null) clearTimeout(fallbackTimer);
  fallbackTimer = null;
  done = false;
  listeners.clear();
}
