import type {
  InboxPage,
  InboxSplitId,
  InboxThreadItem,
  InboxThreadsResult,
} from "./inbox-threads.js";
import { isInboxSplitId } from "./inbox-threads.js";
import type { InboxThreadDetailResult } from "./thread-detail.js";

const DATABASE_NAME = "mail-local-cache";
const DATABASE_VERSION = 2;
const STORE_NAME = "records";
const CLEAR_MARKER_STORE = "scope-clear-markers";
const CLEAR_MARKER_PREFIX = "mail-2-cache-clear:";
const CLEAR_EVENT_PREFIX = "mail-2-cache-clear-event:";
const CLEAR_CHANNEL_NAME = "mail-2-cache-clear-events";
const CACHE_VERSION = 1;

export const MAIL_SEARCH_CACHE_MAX_AGE_MS = 60 * 60 * 1000;
export const MAIL_SEARCH_CACHE_MAX_ITEMS = 200;
export const MAIL_SEARCH_CACHE_MAX_SPLITS_PER_ACCOUNT = 6;
export const MAIL_SEARCH_CACHE_MAX_ACCOUNTS = 3;
export const MAIL_THREAD_CACHE_MAX_AGE_MS = 60 * 60 * 1000;
export const MAIL_THREAD_CACHE_MAX_MESSAGES = 50;
export const MAIL_THREAD_CACHE_MAX_BYTES = 128_000;
export const MAIL_THREAD_CACHE_MAX_PER_ACCOUNT = 3;
export const MAIL_CACHE_MAX_BYTES = 1_000_000;
export const SAMPLE_MAIL_ACCOUNT_KEY = "sample";

export interface MailCacheEpoch {
  scopeGeneration: number;
  accountGeneration: number;
}

export type MailCacheClearPhase = "clearing" | "cleared";

export interface MailCacheClearNotice {
  scopeKey: string;
  accountKey?: string;
  phase: MailCacheClearPhase;
  origin: string;
}

export type MailCacheClearListener = (notice: MailCacheClearNotice) => void;
const clearListeners = new Set<MailCacheClearListener>();
let clearChannel: BroadcastChannel | null = null;
let clearStorageListener: ((event: StorageEvent) => void) | null = null;
let clearEventSequence = 0;
const clearOrigin = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const clearsInFlight = new Map<string, Promise<void>>();
const clearingAnnounced = new Set<string>();

function announceClearing(
  markerKey: string,
  scopeKey: string,
  accountKey?: string,
) {
  if (clearingAnnounced.has(markerKey)) return;
  clearingAnnounced.add(markerKey);
  broadcastMailCacheClearNotice("clearing", scopeKey, accountKey);
}

function isMailCacheClearNotice(value: unknown): value is MailCacheClearNotice {
  return Boolean(
    value &&
    typeof value === "object" &&
    typeof (value as { scopeKey?: unknown }).scopeKey === "string" &&
    ((value as { accountKey?: unknown }).accountKey === undefined ||
      typeof (value as { accountKey?: unknown }).accountKey === "string") &&
    ((value as { phase?: unknown }).phase === "clearing" ||
      (value as { phase?: unknown }).phase === "cleared") &&
    typeof (value as { origin?: unknown }).origin === "string",
  );
}

function deliverMailCacheClearNotice(notice: MailCacheClearNotice) {
  for (const listener of clearListeners) listener(notice);
}

function deliverRemoteMailCacheClearNotice(notice: MailCacheClearNotice) {
  if (notice.origin === clearOrigin) return;
  deliverMailCacheClearNotice(notice);
}

function broadcastMailCacheClearNotice(
  phase: MailCacheClearPhase,
  scopeKey: string,
  accountKey?: string,
) {
  const notice: MailCacheClearNotice = {
    scopeKey,
    ...(accountKey !== undefined ? { accountKey } : {}),
    phase,
    origin: clearOrigin,
  };
  deliverMailCacheClearNotice(notice);
  clearChannel?.postMessage(notice);

  try {
    const eventKey = `${CLEAR_EVENT_PREFIX}${Date.now()}:${++clearEventSequence}`;
    window.localStorage.setItem(eventKey, JSON.stringify(notice));
    window.localStorage.removeItem(eventKey);
  } catch {
    // BroadcastChannel and IndexedDB remain available when localStorage is blocked.
  }
}

export function subscribeToMailCacheClears(
  listener: MailCacheClearListener,
): () => void {
  clearListeners.add(listener);
  if (typeof window !== "undefined") {
    if (!clearStorageListener) {
      clearStorageListener = (event) => {
        if (!event.key?.startsWith(CLEAR_EVENT_PREFIX) || !event.newValue) {
          return;
        }
        try {
          const notice: unknown = JSON.parse(event.newValue);
          if (isMailCacheClearNotice(notice)) {
            deliverRemoteMailCacheClearNotice(notice);
          }
        } catch {
          // Invalid cross-tab notifications do not affect cache state.
        }
      };
      window.addEventListener("storage", clearStorageListener);
    }
    if (typeof BroadcastChannel !== "undefined" && !clearChannel) {
      clearChannel = new BroadcastChannel(CLEAR_CHANNEL_NAME);
      clearChannel.addEventListener(
        "message",
        (event: MessageEvent<unknown>) => {
          if (isMailCacheClearNotice(event.data)) {
            deliverRemoteMailCacheClearNotice(event.data);
          }
        },
      );
    }
  }

  return () => {
    clearListeners.delete(listener);
    if (clearListeners.size > 0 || typeof window === "undefined") return;
    if (clearStorageListener) {
      window.removeEventListener("storage", clearStorageListener);
      clearStorageListener = null;
    }
    clearChannel?.close();
    clearChannel = null;
  };
}

export function sameMailCacheEpoch(
  left: MailCacheEpoch,
  right: MailCacheEpoch,
) {
  return (
    left.scopeGeneration === right.scopeGeneration &&
    left.accountGeneration === right.accountGeneration
  );
}

export function serializedMailCacheBytes(value: unknown): number {
  const serialized = JSON.stringify(value);
  return serialized === undefined
    ? Number.POSITIVE_INFINITY
    : new TextEncoder().encode(serialized).byteLength;
}

export type MailSearchSnapshot = Pick<
  InboxThreadsResult,
  "activeSplitId" | "items" | "splits" | "source"
> & { page: InboxPage };

export type MailSearchCacheRecord = {
  kind: "inbox";
  key: string;
  version: typeof CACHE_VERSION;
  scopeKey: string;
  accountKey: string;
  splitId: InboxSplitId;
  savedAt: number;
  result: MailSearchSnapshot;
};

export type MailThreadDetailCacheRecord = {
  kind: "thread-detail";
  key: string;
  version: typeof CACHE_VERSION;
  scopeKey: string;
  accountKey: string;
  threadId: string;
  savedAt: number;
  result: InboxThreadDetailResult;
};

type MailCacheRecord = MailSearchCacheRecord | MailThreadDetailCacheRecord;

export interface MailSearchCacheStorage {
  captureScopeEpoch(
    scopeKey: string,
    accountKey: string,
  ): Promise<MailCacheEpoch>;
  readInbox(
    scopeKey: string,
    accountKey: string,
    splitId: InboxSplitId,
    expectedEpoch?: MailCacheEpoch,
    isCurrent?: () => boolean,
  ): Promise<MailSearchCacheRecord | null>;
  writeUnfilteredInbox(
    scopeKey: string,
    accountKey: string,
    result: InboxThreadsResult,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  readThreadDetail(
    scopeKey: string,
    accountKey: string,
    threadId: string,
    expectedEpoch?: MailCacheEpoch,
    isCurrent?: () => boolean,
  ): Promise<MailThreadDetailCacheRecord | null>;
  writeOpenedThreadDetail(
    scopeKey: string,
    accountKey: string,
    result: InboxThreadDetailResult,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  requiresScopeClear(scopeKey: string, accountKey?: string): Promise<boolean>;
  markScopeForClear(scopeKey: string, accountKey?: string): Promise<void>;
  clearScope(scopeKey: string, accountKey?: string): Promise<void>;
}

export function createMailSearchCacheScope(
  userId: string | null | undefined,
  orgId: string | null | undefined,
): string | null {
  const scopedUserId = userId?.trim();
  const scopedOrgId = orgId?.trim();
  if (!scopedUserId || !scopedOrgId) return null;
  return JSON.stringify([scopedUserId, scopedOrgId]);
}

export function createMailSearchAccountKey(
  source: InboxThreadsResult["source"],
  accountEmail?: string | null,
): string | null {
  if (source === "sample") return SAMPLE_MAIL_ACCOUNT_KEY;
  const normalizedEmail = accountEmail?.trim().toLocaleLowerCase();
  return normalizedEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ? normalizedEmail
    : null;
}

function inboxKey(scopeKey: string, accountKey: string, splitId: InboxSplitId) {
  return JSON.stringify(["inbox", scopeKey, accountKey, splitId]);
}

function threadKey(scopeKey: string, accountKey: string, threadId: string) {
  return JSON.stringify(["thread-detail", scopeKey, accountKey, threadId]);
}

function isSplitId(value: unknown): value is InboxSplitId {
  return isInboxSplitId(value);
}

function isCachedPage(value: unknown): value is InboxPage {
  return (
    Boolean(value && typeof value === "object") &&
    (value as { nextCursor?: unknown }).nextCursor === null &&
    (value as { hasMore?: unknown }).hasMore === false
  );
}

function isAccountKey(value: unknown): value is string {
  return (
    value === SAMPLE_MAIL_ACCOUNT_KEY ||
    (typeof value === "string" &&
      value === value.toLocaleLowerCase() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
  );
}

function isInboxItem(
  value: unknown,
  source: "sample" | "gmail",
): value is InboxThreadItem {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    (source !== "sample" || row.id.startsWith("sample-")) &&
    typeof row.threadId === "string" &&
    (source !== "sample" || row.threadId.startsWith("sample-")) &&
    typeof row.from === "string" &&
    typeof row.fromEmail === "string" &&
    typeof row.subject === "string" &&
    typeof row.snippet === "string" &&
    typeof row.date === "string" &&
    typeof row.participantCount === "number" &&
    typeof row.messageCount === "number" &&
    Array.isArray(row.labels) &&
    row.labels.every((label) => typeof label === "string") &&
    (row.toEmails === undefined ||
      (Array.isArray(row.toEmails) &&
        row.toEmails.every((email) => typeof email === "string"))) &&
    (row.ccEmails === undefined ||
      (Array.isArray(row.ccEmails) &&
        row.ccEmails.every((email) => typeof email === "string")))
  );
}

function isInboxSnapshot(value: unknown): value is MailSearchSnapshot {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<MailSearchSnapshot>;
  return (
    (result.source === "sample" || result.source === "gmail") &&
    isSplitId(result.activeSplitId) &&
    isCachedPage(result.page) &&
    Array.isArray(result.items) &&
    result.items.length <= MAIL_SEARCH_CACHE_MAX_ITEMS &&
    result.items.every((item) => isInboxItem(item, result.source!)) &&
    Array.isArray(result.splits) &&
    result.splits.length <= MAIL_SEARCH_CACHE_MAX_SPLITS_PER_ACCOUNT &&
    result.splits.every(
      (split) =>
        Boolean(split && typeof split === "object") &&
        isSplitId((split as { id?: unknown }).id),
    )
  );
}

function isThreadDetail(value: unknown): value is InboxThreadDetailResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<InboxThreadDetailResult>;
  if (
    typeof result.threadId !== "string" ||
    !result.threadId ||
    result.threadId.length > 256 ||
    !Array.isArray(result.messages) ||
    result.messages.length === 0 ||
    result.messages.length > MAIL_THREAD_CACHE_MAX_MESSAGES
  ) {
    return false;
  }

  return result.messages.every((message) => {
    if (!message || typeof message !== "object") return false;
    const row = message as unknown as Record<string, unknown>;
    return (
      typeof row.id === "string" &&
      typeof row.from === "string" &&
      typeof row.fromEmail === "string" &&
      typeof row.to === "string" &&
      typeof row.date === "string" &&
      typeof row.bodyText === "string"
    );
  });
}

function isFresh(record: MailCacheRecord, now: number) {
  const maxAge =
    record.kind === "thread-detail"
      ? MAIL_THREAD_CACHE_MAX_AGE_MS
      : MAIL_SEARCH_CACHE_MAX_AGE_MS;
  return record.savedAt <= now && now - record.savedAt <= maxAge;
}

function isMailCacheRecord(value: unknown): value is MailCacheRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<MailCacheRecord>;
  const accountKey = record.accountKey;
  if (
    record.version !== CACHE_VERSION ||
    typeof record.key !== "string" ||
    typeof record.scopeKey !== "string" ||
    !isAccountKey(accountKey) ||
    !Number.isFinite(record.savedAt)
  ) {
    return false;
  }

  if (record.kind === "inbox") {
    return (
      isSplitId(record.splitId) &&
      isInboxSnapshot(record.result) &&
      (record.result.source === "sample"
        ? record.accountKey === SAMPLE_MAIL_ACCOUNT_KEY
        : record.accountKey !== SAMPLE_MAIL_ACCOUNT_KEY) &&
      record.result.activeSplitId === record.splitId &&
      record.key === inboxKey(record.scopeKey, accountKey, record.splitId) &&
      serializedMailCacheBytes(record.result) <= MAIL_CACHE_MAX_BYTES
    );
  }

  if (record.kind === "thread-detail") {
    return (
      typeof record.threadId === "string" &&
      isThreadDetail(record.result) &&
      record.result.threadId === record.threadId &&
      record.key === threadKey(record.scopeKey, accountKey, record.threadId) &&
      serializedMailCacheBytes(record.result) <= MAIL_THREAD_CACHE_MAX_BYTES
    );
  }

  return false;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
      if (!request.result.objectStoreNames.contains(CLEAR_MARKER_STORE)) {
        request.result.createObjectStore(CLEAR_MARKER_STORE, {
          keyPath: "scopeKey",
        });
      }
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(request.error ?? new Error("Unable to open local mail cache."));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new Error("Local mail cache upgrade is blocked."));
    };
  });
}

function clearMarkerKey(scopeKey: string, accountKey?: string) {
  return accountKey ? JSON.stringify([scopeKey, accountKey]) : scopeKey;
}

function localClearMarkerKey(scopeKey: string, accountKey?: string) {
  return `${CLEAR_MARKER_PREFIX}${encodeURIComponent(clearMarkerKey(scopeKey, accountKey))}`;
}

function storedGeneration(value: unknown): number {
  if (!value || typeof value !== "object") return 0;
  const generation = (value as { generation?: unknown }).generation;
  return Number.isSafeInteger(generation) && (generation as number) >= 0
    ? (generation as number)
    : 0;
}

function markerGeneration(value: unknown): number | null {
  if (value === undefined) return 0;
  if (!value || typeof value !== "object") return null;
  const marker = value as { generation?: unknown; clearing?: unknown };
  if (
    !Number.isSafeInteger(marker.generation) ||
    (marker.generation as number) < 0 ||
    marker.clearing !== false
  ) {
    return null;
  }
  return marker.generation as number;
}

function isClearingMarker(value: unknown) {
  return value !== undefined && markerGeneration(value) === null;
}

export function readMailClearMarker(
  key: string,
): "absent" | "present" | "unreadable" {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? "absent" : value === "1" ? "present" : "unreadable";
  } catch {
    return "unreadable";
  }
}

function hasLocalClearMarker(scopeKey: string, accountKey?: string) {
  return (
    readMailClearMarker(localClearMarkerKey(scopeKey, accountKey)) !== "absent"
  );
}

function requiresScopeClear(
  scopeKey: string,
  accountKey?: string,
): Promise<boolean> {
  const markerStates = () => [
    readMailClearMarker(localClearMarkerKey(scopeKey)),
    ...(accountKey
      ? [readMailClearMarker(localClearMarkerKey(scopeKey, accountKey))]
      : []),
  ];
  const initial = markerStates();
  if (initial.includes("unreadable"))
    return Promise.reject(
      new Error("Could not read local cache clearing state."),
    );
  if (initial.includes("present")) {
    return Promise.resolve(true);
  }
  return openDatabase().then(
    (database) =>
      new Promise<boolean>((resolve, reject) => {
        const transaction = database.transaction(
          CLEAR_MARKER_STORE,
          "readonly",
        );
        const store = transaction.objectStore(CLEAR_MARKER_STORE);
        const keys = accountKey
          ? [scopeKey, clearMarkerKey(scopeKey, accountKey)]
          : [scopeKey];
        let remaining = keys.length;
        let found = false;
        for (const key of keys) {
          const request = store.get(key);
          request.onsuccess = () => {
            found ||= isClearingMarker(request.result);
            remaining -= 1;
            if (remaining === 0) {
              const current = markerStates();
              if (current.includes("unreadable"))
                reject(new Error("Could not read local cache clearing state."));
              else resolve(found || current.includes("present"));
            }
          };
          request.onerror = () => {
            database.close();
            reject(
              request.error ?? new Error("Could not read local clear state."),
            );
          };
        }
        transaction.oncomplete = () => database.close();
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ?? new Error("Could not read local clear state."),
          );
        };
      }),
  );
}

function markScopeForClear(
  scopeKey: string,
  accountKey?: string,
): Promise<void> {
  const markerKey = clearMarkerKey(scopeKey, accountKey);
  try {
    window.localStorage.setItem(localClearMarkerKey(scopeKey, accountKey), "1");
  } catch {
    // The IndexedDB epoch is authoritative when localStorage is unavailable.
  }
  return openDatabase().then(
    (database) =>
      new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          CLEAR_MARKER_STORE,
          "readwrite",
        );
        const markerStore = transaction.objectStore(CLEAR_MARKER_STORE);
        const request = markerStore.get(markerKey);
        let requestError: DOMException | null = null;
        request.onsuccess = () => {
          const generation = storedGeneration(request.result);
          markerStore.put({
            scopeKey: markerKey,
            generation: generation + 1,
            clearing: true,
          });
        };
        request.onerror = () => {
          requestError = request.error;
          transaction.abort();
        };
        transaction.oncomplete = () => {
          database.close();
          announceClearing(markerKey, scopeKey, accountKey);
          resolve();
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ??
              requestError ??
              new Error("Could not persist local clear state."),
          );
        };
        transaction.onabort = () => {
          database.close();
          reject(
            transaction.error ??
              requestError ??
              request.error ??
              new Error("Could not persist local clear state."),
          );
        };
      }),
    (error: unknown) => Promise.reject(error),
  );
}

function clearScope(scopeKey: string, accountKey?: string): Promise<void> {
  const markerKey = clearMarkerKey(scopeKey, accountKey);
  const inFlight = clearsInFlight.get(markerKey);
  if (inFlight) return inFlight;
  announceClearing(markerKey, scopeKey, accountKey);
  const clear = runScopeClear(scopeKey, markerKey, accountKey).then(() => {
    clearingAnnounced.delete(markerKey);
    broadcastMailCacheClearNotice("cleared", scopeKey, accountKey);
  });
  const tracked = clear.finally(() => {
    clearingAnnounced.delete(markerKey);
    if (clearsInFlight.get(markerKey) === tracked) {
      clearsInFlight.delete(markerKey);
    }
  });
  clearsInFlight.set(markerKey, tracked);
  return tracked;
}

function runScopeClear(
  scopeKey: string,
  markerKey: string,
  accountKey?: string,
): Promise<void> {
  return openDatabase().then(
    (database) =>
      new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          [STORE_NAME, CLEAR_MARKER_STORE],
          "readwrite",
        );
        const store = transaction.objectStore(STORE_NAME);
        const markerStore = transaction.objectStore(CLEAR_MARKER_STORE);
        const stateRequest = markerStore.get(markerKey);
        let nextGeneration = 0;
        stateRequest.onsuccess = () => {
          const previous = stateRequest.result as
            | { generation?: unknown; clearing?: unknown }
            | undefined;
          const previousGeneration = storedGeneration(previous);
          const alreadyClearing = previous?.clearing === true;
          nextGeneration = previousGeneration + (alreadyClearing ? 0 : 1);
          markerStore.put({
            scopeKey: markerKey,
            generation: nextGeneration,
            clearing: true,
          });
          const request = store.openCursor();
          request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) {
              markerStore.put({
                scopeKey: markerKey,
                generation: nextGeneration,
                clearing: false,
              });
              return;
            }
            const value = cursor.value as {
              scopeKey?: unknown;
              accountKey?: unknown;
              key?: unknown;
            };
            if (
              value.scopeKey === scopeKey &&
              (!accountKey || value.accountKey === accountKey) &&
              typeof value.key === "string"
            ) {
              cursor.delete();
            }
            cursor.continue();
          };
          request.onerror = () => transaction.abort();
        };
        stateRequest.onerror = () => transaction.abort();
        transaction.oncomplete = () => {
          database.close();
          try {
            window.localStorage.removeItem(
              localClearMarkerKey(scopeKey, accountKey),
            );
            resolve();
          } catch {
            if (hasLocalClearMarker(scopeKey, accountKey)) {
              reject(new Error("Could not confirm local cache clearing."));
            } else {
              resolve();
            }
          }
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ?? new Error("Could not clear local cache."),
          );
        };
        transaction.onabort = () => {
          database.close();
          reject(
            transaction.error ?? new Error("Could not clear local cache."),
          );
        };
      }),
  );
}

function deleteStaleOrOtherScopes(
  store: IDBObjectStore,
  values: unknown[],
  scopeKey: string,
  now: number,
) {
  const retained: MailCacheRecord[] = [];
  for (const value of values) {
    if (!isMailCacheRecord(value)) {
      const key = (value as { key?: unknown } | null)?.key;
      if (typeof key === "string") store.delete(key);
      continue;
    }

    if (value.scopeKey !== scopeKey || !isFresh(value, now)) {
      store.delete(value.key);
      continue;
    }

    retained.push(value);
  }

  return retained;
}

function uniqueNewestByKey(records: MailCacheRecord[]) {
  const newestFirst = [...records].sort(
    (left, right) => right.savedAt - left.savedAt,
  );
  const unique = new Map<string, MailCacheRecord>();
  for (const record of newestFirst) {
    if (!unique.has(record.key)) unique.set(record.key, record);
  }
  return [...unique.values()];
}

function pruneCacheLimits(
  store: IDBObjectStore,
  values: MailCacheRecord[],
  preferredAccount: string,
  preferredKey?: string,
) {
  const records = uniqueNewestByKey(values);
  const accountActivity = new Map<string, number>();
  for (const record of records) {
    accountActivity.set(
      record.accountKey,
      Math.max(accountActivity.get(record.accountKey) ?? 0, record.savedAt),
    );
  }
  const accounts = [...accountActivity.entries()]
    .sort(
      (left, right) =>
        right[1] - left[1] ||
        Number(right[0] === preferredAccount) -
          Number(left[0] === preferredAccount),
    )
    .map(([account]) => account);
  const keptAccounts = new Set(
    accounts.slice(0, MAIL_SEARCH_CACHE_MAX_ACCOUNTS),
  );

  const inboxByAccount = new Map<string, MailSearchCacheRecord[]>();
  const threadsByAccount = new Map<string, MailThreadDetailCacheRecord[]>();
  for (const record of records) {
    if (!keptAccounts.has(record.accountKey)) continue;
    if (record.kind === "inbox") {
      const accountRecords = inboxByAccount.get(record.accountKey) ?? [];
      accountRecords.push(record);
      inboxByAccount.set(record.accountKey, accountRecords);
    } else {
      const accountRecords = threadsByAccount.get(record.accountKey) ?? [];
      accountRecords.push(record);
      threadsByAccount.set(record.accountKey, accountRecords);
    }
  }

  const keptKeys = new Set<string>();
  for (const accountRecords of inboxByAccount.values()) {
    for (const record of accountRecords
      .sort(
        (left, right) =>
          right.savedAt - left.savedAt ||
          Number(right.key === preferredKey) -
            Number(left.key === preferredKey),
      )
      .slice(0, MAIL_SEARCH_CACHE_MAX_SPLITS_PER_ACCOUNT)) {
      keptKeys.add(record.key);
    }
  }
  for (const accountRecords of threadsByAccount.values()) {
    for (const record of accountRecords
      .sort(
        (left, right) =>
          right.savedAt - left.savedAt ||
          Number(right.key === preferredKey) -
            Number(left.key === preferredKey),
      )
      .slice(0, MAIL_THREAD_CACHE_MAX_PER_ACCOUNT)) {
      keptKeys.add(record.key);
    }
  }

  for (const record of records) {
    if (!keptKeys.has(record.key)) store.delete(record.key);
  }

  return records.filter((record) => keptKeys.has(record.key));
}

function withCacheTransaction<T>(
  work: (
    store: IDBObjectStore,
    complete: (value: T) => void,
    transaction: IDBTransaction,
  ) => void,
  stores: string | string[] = STORE_NAME,
  mode: IDBTransactionMode = "readwrite",
): Promise<T> {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        let result!: T;
        let completed = false;
        let settled = false;
        const finish = (value: T) => {
          result = value;
          completed = true;
        };
        let transaction: IDBTransaction;
        try {
          transaction = database.transaction(stores, mode);
          const firstStore = Array.isArray(stores) ? stores[0] : stores;
          if (firstStore === undefined) {
            throw new Error("No object store requested.");
          }
          work(transaction.objectStore(firstStore), finish, transaction);
        } catch (error) {
          database.close();
          reject(error);
          return;
        }
        transaction.oncomplete = () => {
          database.close();
          if (settled) return;
          settled = true;
          if (!completed) {
            reject(new Error("Local mail cache transaction did not complete."));
          } else {
            resolve(result);
          }
        };
        transaction.onerror = () => {
          database.close();
          if (settled) return;
          settled = true;
          reject(transaction.error ?? new Error("Local mail cache failed."));
        };
        transaction.onabort = () => {
          database.close();
          if (settled) return;
          settled = true;
          reject(transaction.error ?? new Error("Local mail cache aborted."));
        };
      }),
    (error: unknown) => Promise.reject(error),
  );
}

function withScopedCacheRead<T>(
  scopeKey: string,
  accountKey: string,
  expectedEpoch: MailCacheEpoch,
  isCurrent: () => boolean,
  work: (
    store: IDBObjectStore,
    complete: (value: T) => void,
    canRead: () => boolean,
  ) => void,
): Promise<T> {
  if (
    hasLocalClearMarker(scopeKey) ||
    hasLocalClearMarker(scopeKey, accountKey) ||
    !isCurrent()
  ) {
    return Promise.reject(
      new Error("Local mail cache scope requires clearing."),
    );
  }

  return withCacheTransaction<{ blocked: boolean; value?: T }>(
    (store, complete, transaction) => {
      const canRead = () => {
        if (
          !hasLocalClearMarker(scopeKey) &&
          !hasLocalClearMarker(scopeKey, accountKey) &&
          isCurrent()
        )
          return true;
        complete({ blocked: true });
        return false;
      };
      const markerStore = transaction.objectStore(CLEAR_MARKER_STORE);
      const keys = [scopeKey, clearMarkerKey(scopeKey, accountKey)];
      const generations: Array<number | null> = [];
      let remaining = keys.length;
      for (const [index, key] of keys.entries()) {
        const request = markerStore.get(key);
        request.onsuccess = () => {
          generations[index] = markerGeneration(request.result);
          remaining -= 1;
          if (remaining !== 0) return;
          if (
            generations[0] !== expectedEpoch.scopeGeneration ||
            generations[1] !== expectedEpoch.accountGeneration ||
            hasLocalClearMarker(scopeKey) ||
            hasLocalClearMarker(scopeKey, accountKey) ||
            !isCurrent()
          ) {
            complete({ blocked: true });
            return;
          }
          work(store, (value) => complete({ blocked: false, value }), canRead);
        };
        request.onerror = () => transaction.abort();
      }
    },
    [STORE_NAME, CLEAR_MARKER_STORE],
  ).then((result) => {
    if (
      result.blocked ||
      hasLocalClearMarker(scopeKey) ||
      hasLocalClearMarker(scopeKey, accountKey) ||
      !isCurrent()
    ) {
      throw new Error("Local mail cache scope requires clearing.");
    }
    return result.value as T;
  });
}

function withScopedCacheWrite<T>(
  scopeKey: string,
  accountKey: string,
  expectedEpoch: MailCacheEpoch,
  isCurrent: () => boolean,
  work: (
    store: IDBObjectStore,
    complete: (value: T) => void,
    canWrite: () => boolean,
  ) => void,
): Promise<T> {
  if (
    hasLocalClearMarker(scopeKey) ||
    hasLocalClearMarker(scopeKey, accountKey) ||
    !isCurrent()
  ) {
    return Promise.reject(
      new Error("Local mail cache scope requires clearing."),
    );
  }

  return withCacheTransaction<{ blocked: boolean; value?: T }>(
    (store, complete, transaction) => {
      const markerStore = transaction.objectStore(CLEAR_MARKER_STORE);
      const keys = [scopeKey, clearMarkerKey(scopeKey, accountKey)];
      const generations: Array<number | null> = [];
      let remaining = keys.length;
      let blocked = false;
      const canWrite = () => {
        if (
          !blocked &&
          !hasLocalClearMarker(scopeKey) &&
          !hasLocalClearMarker(scopeKey, accountKey) &&
          isCurrent()
        ) {
          return true;
        }
        complete({ blocked: true });
        return false;
      };
      for (const [index, key] of keys.entries()) {
        const request = markerStore.get(key);
        request.onsuccess = () => {
          generations[index] = markerGeneration(request.result);
          remaining -= 1;
          if (remaining !== 0) return;
          blocked ||= generations[0] === null || generations[1] === null;
          blocked ||= generations[0] !== expectedEpoch.scopeGeneration;
          blocked ||= generations[1] !== expectedEpoch.accountGeneration;
          if (blocked) {
            complete({ blocked: true });
            return;
          }
          if (!canWrite()) {
            return;
          }
          work(store, (value) => complete({ blocked: false, value }), canWrite);
        };
        request.onerror = () => transaction.abort();
      }
    },
    [STORE_NAME, CLEAR_MARKER_STORE],
  ).then((result) => {
    if (result.blocked) {
      throw new Error("Local mail cache scope requires clearing.");
    }
    return result.value as T;
  });
}

export const mailSearchCache: MailSearchCacheStorage = {
  async captureScopeEpoch(scopeKey, accountKey) {
    if (!scopeKey || !isAccountKey(accountKey)) {
      throw new Error("Cache scope and account are required.");
    }
    if (await requiresScopeClear(scopeKey, accountKey)) {
      throw new Error("Local mail cache scope requires clearing.");
    }
    return withCacheTransaction<MailCacheEpoch>(
      (_store, complete, transaction) => {
        const markerStore = transaction.objectStore(CLEAR_MARKER_STORE);
        const requests = [
          markerStore.get(scopeKey),
          markerStore.get(clearMarkerKey(scopeKey, accountKey)),
        ];
        const values: Array<number | null> = [];
        let remaining = requests.length;
        for (const [index, request] of requests.entries()) {
          request.onsuccess = () => {
            values[index] = markerGeneration(request.result);
            remaining -= 1;
            if (remaining !== 0) return;
            const scopeGeneration = values[0];
            const accountGeneration = values[1];
            if (
              scopeGeneration == null ||
              accountGeneration == null ||
              hasLocalClearMarker(scopeKey) ||
              hasLocalClearMarker(scopeKey, accountKey)
            ) {
              transaction.abort();
              return;
            }
            complete({ scopeGeneration, accountGeneration });
          };
          request.onerror = () => transaction.abort();
        }
      },
      [CLEAR_MARKER_STORE],
    );
  },
  async readInbox(
    scopeKey,
    accountKey,
    splitId,
    expectedEpoch,
    isCurrent = () => true,
  ) {
    if (!scopeKey || !isAccountKey(accountKey)) {
      return Promise.reject(new Error("Cache scope and account are required."));
    }
    const requestedKey = inboxKey(scopeKey, accountKey, splitId);
    const epoch =
      expectedEpoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    return withScopedCacheRead(
      scopeKey,
      accountKey,
      epoch,
      isCurrent,
      (store, complete, canRead) => {
        const request = store.getAll();
        request.onsuccess = () => {
          if (!canRead()) return;
          const live = deleteStaleOrOtherScopes(
            store,
            request.result,
            scopeKey,
            Date.now(),
          );
          const retained = pruneCacheLimits(
            store,
            live,
            accountKey,
            requestedKey,
          );
          complete(
            (retained.find(
              (record) =>
                record.kind === "inbox" && record.key === requestedKey,
            ) as MailSearchCacheRecord | undefined) ?? null,
          );
        };
        request.onerror = () => store.transaction.abort();
      },
    );
  },

  async writeUnfilteredInbox(
    scopeKey,
    accountKey,
    result,
    isCurrent = () => true,
    expectedEpoch,
  ) {
    if (!scopeKey || !isAccountKey(accountKey)) {
      return Promise.reject(new Error("Cache scope and account are required."));
    }
    if (
      result.source === "sample"
        ? accountKey !== SAMPLE_MAIL_ACCOUNT_KEY
        : accountKey === SAMPLE_MAIL_ACCOUNT_KEY ||
          result.connection.status !== "connected" ||
          result.connection.accountEmail.trim().toLocaleLowerCase() !==
            accountKey
    ) {
      return Promise.reject(
        new Error("Inbox account does not match cache scope."),
      );
    }
    const snapshot: MailSearchSnapshot = {
      source: result.source,
      activeSplitId: result.activeSplitId,
      splits: result.splits,
      items: result.items,
      page: { nextCursor: null, hasMore: false },
    };
    if (
      !isInboxSnapshot(snapshot) ||
      serializedMailCacheBytes(snapshot) > MAIL_CACHE_MAX_BYTES
    ) {
      return Promise.reject(
        new Error("Inbox metadata exceeds the local cache bound."),
      );
    }

    const key = inboxKey(scopeKey, accountKey, result.activeSplitId);
    const record: MailSearchCacheRecord = {
      kind: "inbox",
      key,
      version: CACHE_VERSION,
      scopeKey,
      accountKey,
      splitId: result.activeSplitId,
      savedAt: Date.now(),
      result: snapshot,
    };

    const epoch =
      expectedEpoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    return withScopedCacheWrite(
      scopeKey,
      accountKey,
      epoch,
      isCurrent,
      (store, complete, canWrite) => {
        const request = store.getAll();
        request.onsuccess = () => {
          if (!canWrite()) return;
          const live = deleteStaleOrOtherScopes(
            store,
            request.result,
            scopeKey,
            Date.now(),
          );
          store.put(record);
          pruneCacheLimits(
            store,
            [...live.filter((previous) => previous.key !== key), record],
            accountKey,
            key,
          );
          complete(undefined);
        };
        request.onerror = () => store.transaction.abort();
      },
    );
  },

  async readThreadDetail(
    scopeKey,
    accountKey,
    threadId,
    expectedEpoch,
    isCurrent = () => true,
  ) {
    if (!scopeKey || !isAccountKey(accountKey) || !threadId) {
      return Promise.reject(
        new Error("Cache scope, account, and thread are required."),
      );
    }
    const requestedKey = threadKey(scopeKey, accountKey, threadId);
    const epoch =
      expectedEpoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    return withScopedCacheRead(
      scopeKey,
      accountKey,
      epoch,
      isCurrent,
      (store, complete, canRead) => {
        const request = store.getAll();
        request.onsuccess = () => {
          if (!canRead()) return;
          const live = deleteStaleOrOtherScopes(
            store,
            request.result,
            scopeKey,
            Date.now(),
          );
          const retained = pruneCacheLimits(
            store,
            live,
            accountKey,
            requestedKey,
          );
          complete(
            (retained.find(
              (record) =>
                record.kind === "thread-detail" && record.key === requestedKey,
            ) as MailThreadDetailCacheRecord | undefined) ?? null,
          );
        };
        request.onerror = () => store.transaction.abort();
      },
    );
  },

  async writeOpenedThreadDetail(
    scopeKey,
    accountKey,
    result,
    isCurrent = () => true,
    expectedEpoch,
  ) {
    if (!scopeKey || !isAccountKey(accountKey)) {
      return Promise.reject(new Error("Cache scope and account are required."));
    }
    if (
      !isThreadDetail(result) ||
      serializedMailCacheBytes(result) > MAIL_THREAD_CACHE_MAX_BYTES
    ) {
      return Promise.reject(
        new Error("Opened thread exceeds the local cache bound."),
      );
    }
    const key = threadKey(scopeKey, accountKey, result.threadId);
    const record: MailThreadDetailCacheRecord = {
      kind: "thread-detail",
      key,
      version: CACHE_VERSION,
      scopeKey,
      accountKey,
      threadId: result.threadId,
      savedAt: Date.now(),
      result,
    };

    const epoch =
      expectedEpoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    return withScopedCacheWrite(
      scopeKey,
      accountKey,
      epoch,
      isCurrent,
      (store, complete, canWrite) => {
        const request = store.getAll();
        request.onsuccess = () => {
          if (!canWrite()) return;
          const live = deleteStaleOrOtherScopes(
            store,
            request.result,
            scopeKey,
            Date.now(),
          );
          store.put(record);
          pruneCacheLimits(
            store,
            [...live.filter((previous) => previous.key !== key), record],
            accountKey,
            key,
          );
          complete(undefined);
        };
        request.onerror = () => store.transaction.abort();
      },
    );
  },

  requiresScopeClear,
  markScopeForClear,
  clearScope,
};
