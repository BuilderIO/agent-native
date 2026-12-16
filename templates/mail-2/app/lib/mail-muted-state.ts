import { useEffect, useSyncExternalStore } from "react";

import { useActionQuery } from "./mail-action-hooks";

const STORAGE_PREFIX = "mail-2:has-used-mute:";

function accountKey(accountEmail: string | null | undefined): string {
  return `${STORAGE_PREFIX}${(accountEmail ?? "").trim().toLowerCase()}`;
}

function browserStorage(): Storage | undefined {
  return (globalThis as { localStorage?: Storage }).localStorage;
}

function readStored(storageKey: string): boolean {
  try {
    return browserStorage()?.getItem(storageKey) === "1";
  } catch {
    return false;
  }
}

const usedByAccount = new Map<string, boolean>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(accountEmail: string | null | undefined): boolean {
  const storageKey = accountKey(accountEmail);
  const cached = usedByAccount.get(storageKey);
  if (cached !== undefined) return cached;
  const stored = readStored(storageKey);
  usedByAccount.set(storageKey, stored);
  return stored;
}

export function hasUsedMute(accountEmail: string | null | undefined): boolean {
  return snapshot(accountEmail);
}

export function markHasUsedMute(accountEmail: string | null | undefined): void {
  const storageKey = accountKey(accountEmail);
  if (snapshot(accountEmail)) return;
  usedByAccount.set(storageKey, true);
  try {
    browserStorage()?.setItem(storageKey, "1");
  } catch {
    // A blocked storage write still reveals the row for this session.
  }
  for (const listener of listeners) listener();
}

/** Test-only reset so a spec starts from a fresh account. */
export function resetHasUsedMuteForTest(
  accountEmail: string | null | undefined,
  value = false,
): void {
  const storageKey = accountKey(accountEmail);
  usedByAccount.set(storageKey, value);
  try {
    if (value) browserStorage()?.setItem(storageKey, "1");
    else browserStorage()?.removeItem(storageKey);
  } catch {}
  for (const listener of listeners) listener();
}

export function useHasUsedMute(
  accountEmail: string | null | undefined,
): boolean {
  return useSyncExternalStore(
    subscribe,
    () => snapshot(accountEmail),
    () => snapshot(accountEmail),
  );
}

export function useSyncHasUsedMuteFromServer(
  accountEmail: string | null | undefined,
): boolean {
  const used = useHasUsedMute(accountEmail);
  const query = useActionQuery<{ hasUsedMute?: boolean }>(
    "get-mail-muted-state",
    undefined,
    { enabled: !used },
  );
  const serverUsed = query.data?.hasUsedMute === true;
  useEffect(() => {
    if (serverUsed) markHasUsedMute(accountEmail);
  }, [serverUsed, accountEmail]);
  return used;
}
