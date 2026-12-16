import { useEffect, useRef } from "react";

const ENTRY_KEY = "mailModalEntry";
let activeModalEntries = 0;
let recoveryTimer: number | null = null;
let retainedRecoveries = 0;
const modalActivityListeners = new Set<() => void>();

function emitModalActivity() {
  for (const listener of modalActivityListeners) listener();
}

export function subscribeModalHistoryActivity(
  listener: () => void,
): () => void {
  modalActivityListeners.add(listener);
  return () => {
    modalActivityListeners.delete(listener);
  };
}

export function getActiveModalHistoryEntryCount(): number {
  return activeModalEntries;
}

// True while any modal is open or while the entry a closed modal pushed is
// still current. The route's URL writes must not run until the recovery pop
// removes that entry, or they land on the modal entry and Back then restores
// the un-normalized URL underneath it.
export function isModalHistoryEntryCurrent(): boolean {
  return (
    activeModalEntries > 0 ||
    Boolean(typeof window !== "undefined" && window.history.state?.[ENTRY_KEY])
  );
}

export function retainClosedModalHistoryEntry(): void {
  retainedRecoveries += 1;
}

function scheduleClosedModalHistoryRecovery() {
  if (retainedRecoveries > 0) {
    retainedRecoveries -= 1;
    return;
  }
  if (recoveryTimer !== null) return;
  recoveryTimer = window.setTimeout(() => {
    recoveryTimer = null;
    if (activeModalEntries > 0 || !window.history.state?.[ENTRY_KEY]) return;
    window.addEventListener("popstate", scheduleClosedModalHistoryRecovery, {
      once: true,
    });
    window.history.back();
  }, 0);
}

export function useModalHistoryEntry(
  open: boolean,
  close: () => void,
  restore?: () => void,
) {
  const openRef = useRef(open);
  const closeRef = useRef(close);
  const restoreRef = useRef(restore);
  const entryTokenRef = useRef<string | null>(null);
  openRef.current = open;
  closeRef.current = close;
  restoreRef.current = restore;

  useEffect(() => {
    const onPop = () => {
      if (
        entryTokenRef.current &&
        window.history.state?.[ENTRY_KEY] === entryTokenRef.current
      ) {
        if (!openRef.current) restoreRef.current?.();
      } else if (openRef.current) closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!open) {
      const navigation = window.performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming | undefined;
      if (navigation?.type === "reload") scheduleClosedModalHistoryRecovery();
      return;
    }
    activeModalEntries += 1;
    emitModalActivity();
    if (window.history.state?.[ENTRY_KEY] !== entryTokenRef.current) {
      const token = Math.random().toString(36).slice(2);
      entryTokenRef.current = token;
      window.history.pushState(
        { ...window.history.state, [ENTRY_KEY]: token },
        "",
      );
    }
    return () => {
      activeModalEntries -= 1;
      emitModalActivity();
      scheduleClosedModalHistoryRecovery();
    };
  }, [open]);
}
