// Account management preferences for the account switcher. The durable copy is
// the user's server setting (`get-mail-account-preferences` /
// `update-mail-account-preferences`); this module keeps a synchronous
// localStorage cache so the switcher paints without waiting on a round trip.
// A corrupt cache is a typed error, never a silent default.
import { useSyncExternalStore } from "react";

import type { MailAccountPreferences } from "../../../shared/mail-account-preferences";

export type AccountColor = {
  // Stable key for the localized, accessible colour name.
  id: string;
  name: string;
  value: string;
};

// Account colour palette. Each connected account is assigned one of these colours. `id` resolves
// the name from the locale catalog so the accessible label is never default English.
export const ACCOUNT_COLORS: readonly AccountColor[] = [
  { id: "blue", name: "Blue", value: "#2f6fed" },
  { id: "green", name: "Green", value: "#1f9d55" },
  { id: "purple", name: "Purple", value: "#7a5af8" },
  { id: "orange", name: "Orange", value: "#d97706" },
  { id: "pink", name: "Pink", value: "#db2777" },
  { id: "teal", name: "Teal", value: "#0d9488" },
  { id: "red", name: "Red", value: "#dc2626" },
  { id: "slate", name: "Slate", value: "#475569" },
];

const ORDER_KEY = "mail-2.account-order";
const COLOR_PREFIX = "mail-2.account-color:";

let scopeKey: string | null = null;

export function setAccountPreferencesScope(scope: string | null): void {
  scopeKey = typeof scope === "string" && scope.trim() ? scope.trim() : null;
}

function orderKey(): string {
  return scopeKey ? `${ORDER_KEY}:${scopeKey}` : ORDER_KEY;
}

function colorPrefix(): string {
  return scopeKey ? `${COLOR_PREFIX}${scopeKey}:` : COLOR_PREFIX;
}

export type AccountPreferences = MailAccountPreferences;

export class AccountPreferencesStorageError extends Error {
  constructor(
    readonly reason:
      | "invalid-json"
      | "invalid-shape"
      | "unavailable"
      | "write-failed",
    options?: { cause?: unknown },
  ) {
    super(
      reason === "invalid-json"
        ? "Account preferences storage contains invalid JSON."
        : reason === "invalid-shape"
          ? "Account preferences storage has an unexpected shape."
          : reason === "unavailable"
            ? "Account preferences require a browser store."
            : "Account preferences could not be written to the browser store.",
      options,
    );
    this.name = "AccountPreferencesStorageError";
  }
}

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch (cause) {
    throw new AccountPreferencesStorageError("unavailable", { cause });
  }
}

// A device-local cache write (optimistic or server-backed) bumps the epoch.
// A server read only applies when no write landed after that read began, so a
// delayed GET cannot roll a newer edit back.
let writeEpoch = 0;
let readSequence = 0;
let latestAppliedReadSequence = 0;

function markLocalWrite(): void {
  writeEpoch += 1;
}

export type AccountPreferencesRead = {
  writeEpoch: number;
  sequence: number;
};

export function beginAccountPreferencesRead(): AccountPreferencesRead {
  readSequence += 1;
  return { writeEpoch, sequence: readSequence };
}

function parseOrder(raw: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AccountPreferencesStorageError("invalid-json");
  }
  if (
    !Array.isArray(parsed) ||
    !parsed.every((item) => typeof item === "string")
  ) {
    throw new AccountPreferencesStorageError("invalid-shape");
  }
  return parsed;
}

function colorKeys(store: Storage): string[] {
  const keys: string[] = [];
  const prefix = colorPrefix();
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index);
    if (key && key.startsWith(prefix)) keys.push(key);
  }
  return keys;
}

export function accountInitial(email: string): string {
  const trimmed = email.trim();
  const [first] = Array.from(trimmed);
  return first ? first.toLocaleUpperCase() : "?";
}

function accountHash(email: string): number {
  let hash = 0;
  const normalized = email.trim().toLocaleLowerCase();
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function defaultAccountColor(email: string): AccountColor {
  return ACCOUNT_COLORS[accountHash(email) % ACCOUNT_COLORS.length]!;
}

export function readAccountOrder(): string[] {
  const store = storage();
  if (!store) return [];
  let raw: string | null;
  try {
    raw = store.getItem(orderKey());
  } catch (cause) {
    throw new AccountPreferencesStorageError("unavailable", { cause });
  }
  return raw === null ? [] : parseOrder(raw);
}

export function readAccountColors(): Record<string, string> {
  const store = storage();
  if (!store) return {};
  try {
    const colors: Record<string, string> = {};
    const prefix = colorPrefix();
    for (const key of colorKeys(store)) {
      const value = store.getItem(key);
      if (value !== null) colors[key.slice(prefix.length)] = value;
    }
    return colors;
  } catch (cause) {
    throw new AccountPreferencesStorageError("unavailable", { cause });
  }
}

export function writeAccountOrder(order: readonly string[]): void {
  const store = storage();
  if (!store) throw new AccountPreferencesStorageError("unavailable");
  try {
    store.setItem(orderKey(), JSON.stringify([...order]));
  } catch (cause) {
    throw new AccountPreferencesStorageError("write-failed", { cause });
  }
  markLocalWrite();
  notifyAccountPreferences();
}

export function readAccountColor(email: string): string | undefined {
  const colors = readAccountColors();
  const exact = colors[email];
  if (exact !== undefined) return exact;
  const key = email.trim().toLowerCase();
  for (const [saved, value] of Object.entries(colors)) {
    if (saved.trim().toLowerCase() === key) return value;
  }
  return undefined;
}

export function writeAccountColor(email: string, value: string): void {
  const store = storage();
  if (!store) throw new AccountPreferencesStorageError("unavailable");
  try {
    const normalized = email.trim().toLowerCase();
    const prefix = colorPrefix();
    for (const key of colorKeys(store)) {
      const saved = key.slice(prefix.length);
      if (saved !== email && saved.trim().toLowerCase() === normalized)
        store.removeItem(key);
    }
    store.setItem(`${prefix}${email}`, value);
  } catch (cause) {
    throw new AccountPreferencesStorageError("write-failed", { cause });
  }
  markLocalWrite();
  notifyAccountPreferences();
}

export function accountColorFor(
  email: string,
  colors: Record<string, string> = readAccountColors(),
): string {
  const exact = colors[email];
  if (exact !== undefined) return exact;
  const key = email.trim().toLowerCase();
  for (const [saved, value] of Object.entries(colors)) {
    if (saved.trim().toLowerCase() === key) return value;
  }
  return defaultAccountColor(email).value;
}

// Apply the server's durable copy to the local cache. A cache write failure is
// again.
export function applyAccountPreferences(preferences: AccountPreferences): void {
  markLocalWrite();
  writeAccountPreferencesCache(preferences);
}

function writeAccountPreferencesCache(preferences: AccountPreferences): void {
  const order = Array.isArray(preferences.accountOrder)
    ? preferences.accountOrder.filter((email) => typeof email === "string")
    : [];
  const colors =
    preferences.accountColors && typeof preferences.accountColors === "object"
      ? Object.fromEntries(
          Object.entries(preferences.accountColors).filter(
            ([email, value]) =>
              typeof email === "string" && typeof value === "string",
          ),
        )
      : {};
  try {
    const store = storage();
    if (store) {
      store.setItem(orderKey(), JSON.stringify(order));
      const stale = colorKeys(store);
      const prefix = colorPrefix();
      const next = new Set<string>();
      for (const [email, value] of Object.entries(colors)) {
        const key = `${prefix}${email}`;
        store.setItem(key, value);
        next.add(key);
      }
      for (const key of stale) if (!next.has(key)) store.removeItem(key);
    }
  } catch (error) {
    console.warn("Account preferences cache write failed", error);
  }
  notifyAccountPreferences();
}

// Apply the authoritative copy from the server read only when nothing was
// written locally after that read started. Returns whether it applied.
export function applyAccountPreferencesFromRead(
  preferences: AccountPreferences,
  read: AccountPreferencesRead,
): boolean {
  if (read.writeEpoch !== writeEpoch) return false;
  if (read.sequence <= latestAppliedReadSequence) return false;
  latestAppliedReadSequence = read.sequence;
  writeAccountPreferencesCache(preferences);
  return true;
}

let revision = 0;
const listeners = new Set<() => void>();

function notifyAccountPreferences() {
  revision += 1;
  for (const listener of listeners) listener();
}

export function subscribeAccountPreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAccountPreferencesRevision(): number {
  return revision;
}

export type AccountPreferencesCacheError =
  AccountPreferencesStorageError["reason"];

// A surface reads through here, never through the throwing helpers, so a
// corrupt optional cache cannot take the workspace down. The bad order entry is
// dropped so the server hydration can repopulate it, and the reason is surfaced
// to the caller to show a recoverable notice.
function recoverOrderRead(): {
  order: string[];
  error: AccountPreferencesCacheError | null;
} {
  try {
    return { order: readAccountOrder(), error: null };
  } catch (error) {
    if (!(error instanceof AccountPreferencesStorageError)) throw error;
    if (error.reason === "invalid-json" || error.reason === "invalid-shape") {
      try {
        storage()?.removeItem(orderKey());
      } catch {}
    }
    return { order: [], error: error.reason };
  }
}

function recoverColorsRead(): {
  colors: Record<string, string>;
  error: AccountPreferencesCacheError | null;
} {
  try {
    return { colors: readAccountColors(), error: null };
  } catch (error) {
    if (!(error instanceof AccountPreferencesStorageError)) throw error;
    return { colors: {}, error: error.reason };
  }
}

// Subscribe a surface to the cache so a server hydration or a local write
// repaints the account list, the switcher and the avatars.
export function useAccountPreferences(): AccountPreferences & {
  cacheError: AccountPreferencesCacheError | null;
} {
  useSyncExternalStore(
    subscribeAccountPreferences,
    getAccountPreferencesRevision,
    getAccountPreferencesRevision,
  );
  const order = recoverOrderRead();
  const colors = recoverColorsRead();
  return {
    accountOrder: order.order,
    accountColors: colors.colors,
    cacheError: order.error ?? colors.error,
  };
}

// The recoverable, non-throwing snapshot used by the write path.
export function readAccountPreferences(): AccountPreferences {
  return {
    accountOrder: recoverOrderRead().order,
    accountColors: recoverColorsRead().colors,
  };
}

// Move one entry in an order list. Out-of-range moves return a copy of the
// input unchanged so a stale index cannot corrupt the stored order.
export function moveAccountOrder(
  order: readonly string[],
  from: number,
  to: number,
): string[] {
  const next = [...order];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

// Order connected accounts by the stored order. Accounts the order has not seen
// keep their incoming relative position after the known ones. The extractor
// lets each surface name its own account-address field.
export function orderAccounts<T>(
  accounts: readonly T[],
  getEmail: (account: T) => string,
  order: readonly string[] = readAccountOrder(),
): T[] {
  if (!order.length || accounts.length < 2) return [...accounts];
  const position = new Map<string, number>();
  order.forEach((email, index) => {
    const key = email.trim().toLowerCase();
    if (!position.has(key)) position.set(key, index);
  });
  return accounts
    .map((account, index) => ({ account, index }))
    .sort((left, right) => {
      const leftPosition = position.get(
        getEmail(left.account).trim().toLowerCase(),
      );
      const rightPosition = position.get(
        getEmail(right.account).trim().toLowerCase(),
      );
      if (leftPosition === undefined && rightPosition === undefined) {
        return left.index - right.index;
      }
      if (leftPosition === undefined) return 1;
      if (rightPosition === undefined) return -1;
      return leftPosition - rightPosition;
    })
    .map(({ account }) => account);
}
