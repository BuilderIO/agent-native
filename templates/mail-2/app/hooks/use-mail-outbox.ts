import { isSurfaceHidden } from "@agent-native/core/surface-visibility";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  setLabelFolderDelta,
  type GmailOutboxOperation,
  type GmailOutboxStatus,
  type GmailSendOperation,
} from "../../shared/gmail-outbox.js";
import type { InboxThreadsResult } from "../../shared/inbox-threads.js";
import {
  createMailSearchAccountKey,
  createMailSearchCacheScope,
  type MailCacheEpoch,
} from "../../shared/mail-search-cache.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";
import { getMailThreadUnreadState } from "../components/inbox/thread-state.js";
import { isVerifiedMailViewer } from "../components/mail/inbox-query-cache.js";
import { actionErrorCode, useActionMutation } from "../lib/mail-action-hooks";
import { withMailOperationLock } from "../lib/mail-operation-lock.js";
import {
  hasPageBeenActive,
  onFirstPageActivation,
} from "../lib/page-activation";

type GmailQueueOperation =
  | Exclude<GmailOutboxOperation, { type: "send" }>
  | { type: "send" };

export interface EnqueueGmailOutboxInput {
  accountEmail: string;
  clientMutationId: string;
  expectedConnectionId: string;
  operation: GmailQueueOperation;
}

export interface EnqueueGmailOutboxResult {
  outboxId: string;
  clientMutationId: string;
  status: GmailOutboxStatus;
  deduplicated: boolean;
  queuedAt: string;
  errorCode?: string;
  /** Set when Gmail has not confirmed the change yet; re-flush at `nextAttemptAt`. */
  retrying?: true;
  nextAttemptAt?: number | string;
}

export interface GmailOutboxStatusItem {
  clientMutationId: string;
  status: GmailOutboxStatus | "not_found";
  attemptCount: number;
  nextAttemptAt?: string | null | undefined;
  lastErrorCode?: string | null | undefined;
}

export interface GmailOutboxStatusResult {
  items: GmailOutboxStatusItem[];
}

export interface GmailOutboxStatusInput {
  accountEmail: string;
  clientMutationIds: string[];
}

export interface FlushGmailOutboxInput {
  accountEmail: string;
  clientMutationIds?: string[];
  clientSendMutationIds?: string[];
  clientSendOperations?: Array<{
    clientMutationId: string;
    operation: GmailSendOperation;
  }>;
}

export interface FlushGmailOutboxResult {
  processed: number;
  results: Array<{
    clientMutationId: string;
    status:
      | "completed"
      | "scheduled"
      | "retrying"
      | "failed"
      | "uncertain"
      | "cancelled";
    nextAttemptAt?: string | null;
    errorCode?: string;
  }>;
  blocked?: Array<{ clientMutationId: string; blockedBy: string | null }>;
}

export type MailOutboxEntryStatus =
  | "staged"
  | "submitting"
  | "queued"
  | "processing"
  | "scheduled"
  | "uncertain"
  | "completed"
  | "failed"
  | "cancelled";

export interface MailOutboxEntry {
  accountEmail: string;
  connectionId?: string;
  clientMutationId: string;
  operation: MailOutboxOperation;
  key: string;
  scopeKey: string;
  accountKey: string;
  scopeAccountKey: string;
  createdAt: number;
  status: MailOutboxEntryStatus;
}

export type MailOutboxOutcomeStatus =
  | "completed"
  | "failed"
  | "cancelled"
  | "rejected";

function isTerminalOutboxStatus(
  status: string,
): status is "completed" | "failed" | "cancelled" {
  return (
    status === "completed" || status === "failed" || status === "cancelled"
  );
}

/** Refusals that leave a change queued (not failed) until Gmail takes it. */
export type WriteHoldCode = "gmail_rate_limited" | "gmail_paused";
const WRITE_HOLD_CODES: ReadonlySet<string> = new Set<WriteHoldCode>([
  "gmail_rate_limited",
  "gmail_paused",
]);
const IN_FLIGHT_STATUSES: ReadonlySet<MailOutboxEntryStatus> = new Set([
  "staged",
  "submitting",
  "queued",
  "processing",
]);

type StatusDescriptor = {
  entry: MailOutboxEntry;
  settlement: MailOutboxOutcomeStatus | null;
  scheduled: boolean;
  pruned: boolean;
};

/**
 * A terminal result observed for an operation this hook did not originate.
 * It is persisted so the tab that owns the Undo record can settle it before
 * the shared IndexedDB row is removed.
 */
export interface MailOutboxOutcome {
  key: string;
  scopeKey: string;
  accountKey: string;
  scopeAccountKey: string;
  connectionId: string;
  clientMutationId: string;
  accountEmail: string;
  operation: MailOutboxOperation;
  createdAt: number;
  status: MailOutboxOutcomeStatus;
  recordedAt: number;
}

export interface MailOutboxStorage {
  captureScopeEpoch(
    scopeKey: string,
    accountKey: string,
  ): Promise<MailCacheEpoch>;
  list(scopeKey: string, accountKey: string): Promise<MailOutboxEntry[]>;
  put(
    entry: MailOutboxEntry,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  delete(entry: MailOutboxEntry, epoch?: MailCacheEpoch): Promise<void>;
  requiresScopeClear(scopeKey: string, accountKey?: string): Promise<boolean>;
  markScopeForClear(scopeKey: string, accountKey?: string): Promise<void>;
  clearScope(scopeKey: string, accountKey?: string): Promise<void>;
  // Optional so lightweight test storages and future implementations can
  // degrade safely; the durable IndexedDB storage below implements them.
  recordOutcome?(
    outcome: MailOutboxOutcome,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  listOutcomes?(
    scopeKey: string,
    accountKey: string,
  ): Promise<MailOutboxOutcome[]>;
  deleteOutcome?(outcome: MailOutboxOutcome): Promise<void>;
}

const OUTBOX_DATABASE_NAME = "mail-2-outbox";
const OUTBOX_DATABASE_VERSION = 5;
const OUTBOX_STORE_NAME = "pending-operations";
const OUTBOX_OUTCOME_STORE_NAME = "settled-outcomes";
const OUTBOX_SCOPE_ACCOUNT_INDEX = "scope-account";
const OUTBOX_SCOPE_INDEX = "scope";
const OUTBOX_CLEAR_MARKER_STORE = "scope-clear-markers";
const OUTBOX_CLEAR_MARKER_PREFIX = "mail-2-outbox-clear:";
const OUTBOX_SYNC_INTERVAL_MS = 25_000;
const MAX_SEND_OPERATIONS_PER_FLUSH = 20;
const STATUS_BATCH_SIZE = 100;
// The flush action accepts at most 100 scoped mutation ids. The bound caps the
// account-level server rows a single foreground flush can touch; the periodic
// sync keeps working through any remainder oldest-first.
const MAX_FLUSH_MUTATION_IDS = 100;
const BLOCKED_FLUSH_RETRY_BASE_MS = 1_000;
const BLOCKED_FLUSH_RETRY_JITTER_RATIO = 0.25;
const MAX_BLOCKED_FLUSH_RETRIES = 6;

export function computeBlockedFlushRetryDelayMs(
  attempt: number,
  random: () => number = Math.random,
): number {
  const base = BLOCKED_FLUSH_RETRY_BASE_MS * 2 ** Math.max(0, attempt);
  const clampedRandom = Math.min(1, Math.max(0, random()));
  return Math.round(
    base + base * BLOCKED_FLUSH_RETRY_JITTER_RATIO * clampedRandom,
  );
}

let outboxDatabasePromise: Promise<IDBDatabase> | null = null;

function openOutboxDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }
  if (outboxDatabasePromise) return outboxDatabasePromise;

  const opening: Promise<IDBDatabase> = openOutboxDatabaseConnection(() => {
    if (outboxDatabasePromise === opening) outboxDatabasePromise = null;
  });
  outboxDatabasePromise = opening;
  return opening;
}

export function resetOutboxDatabaseConnectionForTests() {
  const opening = outboxDatabasePromise;
  outboxDatabasePromise = null;
  opening?.then(
    (database) => database.close(),
    () => {},
  );
}

function openOutboxDatabaseConnection(
  release: () => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let abandoned = false;
    const request = indexedDB.open(
      OUTBOX_DATABASE_NAME,
      OUTBOX_DATABASE_VERSION,
    );
    request.onupgradeneeded = () => {
      const database = request.result;
      const transaction = request.transaction;
      const store = database.objectStoreNames.contains(OUTBOX_STORE_NAME)
        ? transaction?.objectStore(OUTBOX_STORE_NAME)
        : database.createObjectStore(OUTBOX_STORE_NAME, { keyPath: "key" });
      if (!store) return;

      if (!store.indexNames.contains(OUTBOX_SCOPE_ACCOUNT_INDEX)) {
        store.createIndex(OUTBOX_SCOPE_ACCOUNT_INDEX, "scopeAccountKey");
        const cursorRequest = store.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;
          const entry = cursor.value as Partial<MailOutboxEntry>;
          if (entry.scopeKey && entry.accountKey) {
            cursor.update({
              ...entry,
              scopeAccountKey: JSON.stringify([
                entry.scopeKey,
                entry.accountKey,
              ]),
            });
          }
          cursor.continue();
        };
      }
      if (!store.indexNames.contains(OUTBOX_SCOPE_INDEX)) {
        store.createIndex(OUTBOX_SCOPE_INDEX, "scopeKey");
      }
      if (!database.objectStoreNames.contains(OUTBOX_OUTCOME_STORE_NAME)) {
        const outcomes = database.createObjectStore(OUTBOX_OUTCOME_STORE_NAME, {
          keyPath: "key",
        });
        outcomes.createIndex(OUTBOX_SCOPE_ACCOUNT_INDEX, "scopeAccountKey");
        outcomes.createIndex(OUTBOX_SCOPE_INDEX, "scopeKey");
      }
      if (!database.objectStoreNames.contains(OUTBOX_CLEAR_MARKER_STORE)) {
        database.createObjectStore(OUTBOX_CLEAR_MARKER_STORE, {
          keyPath: "scopeKey",
        });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        release();
        database.close();
      };
      database.onclose = release;
      if (abandoned) database.close();
      else resolve(database);
    };
    request.onerror = () => {
      release();
      reject(request.error ?? new Error("Could not open the local outbox."));
    };
    request.onblocked = () => {
      abandoned = true;
      release();
      reject(new Error("Local outbox is blocked."));
    };
  });
}

function outboxMarkerKey(scopeKey: string, accountKey?: string) {
  return accountKey ? JSON.stringify([scopeKey, accountKey]) : scopeKey;
}

function outboxClearMarkerKey(scopeKey: string, accountKey?: string) {
  return `${OUTBOX_CLEAR_MARKER_PREFIX}${encodeURIComponent(outboxMarkerKey(scopeKey, accountKey))}`;
}

function hasLocalOutboxClearMarker(scopeKey: string, accountKey?: string) {
  try {
    return (
      window.localStorage.getItem(
        outboxClearMarkerKey(scopeKey, accountKey),
      ) === "1"
    );
  } catch {
    return false;
  }
}

function storedOutboxGeneration(value: unknown): number {
  if (!value || typeof value !== "object") return 0;
  const generation = (value as { generation?: unknown }).generation;
  return Number.isSafeInteger(generation) && (generation as number) >= 0
    ? (generation as number)
    : 0;
}

function outboxMarkerGeneration(value: unknown): number | null {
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

function readOutboxScopeEpoch(
  scopeKey: string,
  accountKey: string,
): Promise<MailCacheEpoch> {
  if (
    hasLocalOutboxClearMarker(scopeKey) ||
    hasLocalOutboxClearMarker(scopeKey, accountKey)
  ) {
    return Promise.reject(new Error("Local mail operations require clearing."));
  }
  return openOutboxDatabase().then(
    (database) =>
      new Promise<MailCacheEpoch>((resolve, reject) => {
        const transaction = database.transaction(
          OUTBOX_CLEAR_MARKER_STORE,
          "readonly",
        );
        const markers = transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE);
        const requests = [
          markers.get(scopeKey),
          markers.get(outboxMarkerKey(scopeKey, accountKey)),
        ];
        const generations: Array<number | null> = [];
        let remaining = requests.length;
        for (const [index, request] of requests.entries()) {
          request.onsuccess = () => {
            generations[index] = outboxMarkerGeneration(request.result);
            remaining -= 1;
            if (remaining !== 0) return;
            const scopeGeneration = generations[0];
            const accountGeneration = generations[1];
            if (
              scopeGeneration === null ||
              scopeGeneration === undefined ||
              accountGeneration === null ||
              accountGeneration === undefined ||
              hasLocalOutboxClearMarker(scopeKey) ||
              hasLocalOutboxClearMarker(scopeKey, accountKey)
            ) {
              transaction.abort();
              return;
            }
            resolve({ scopeGeneration, accountGeneration });
          };
          request.onerror = () => transaction.abort();
        }
        transaction.onerror = () => {
          reject(
            transaction.error ??
              new Error("Could not read outbox clear state."),
          );
        };
        transaction.onabort = () => {
          reject(
            transaction.error ??
              new Error("Could not read outbox clear state."),
          );
        };
      }),
  );
}

function outboxWriteEpochMatches(
  markers: IDBObjectStore,
  scopeKey: string,
  accountKey: string,
  expected: MailCacheEpoch,
  transaction: IDBTransaction,
  onMatch: () => void,
) {
  const requests = [
    markers.get(scopeKey),
    markers.get(outboxMarkerKey(scopeKey, accountKey)),
  ];
  const generations: Array<number | null> = [];
  let remaining = requests.length;
  for (const [index, request] of requests.entries()) {
    request.onsuccess = () => {
      generations[index] = outboxMarkerGeneration(request.result);
      remaining -= 1;
      if (remaining !== 0) return;
      if (
        generations[0] !== expected.scopeGeneration ||
        generations[1] !== expected.accountGeneration ||
        hasLocalOutboxClearMarker(scopeKey) ||
        hasLocalOutboxClearMarker(scopeKey, accountKey)
      ) {
        transaction.abort();
        return;
      }
      onMatch();
    };
    request.onerror = () => transaction.abort();
  }
}

function withOutboxStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openOutboxDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(storeName, mode);
        const request = run(transaction.objectStore(storeName));
        let value: T;
        let requestFailed = false;
        request.onsuccess = () => {
          value = request.result;
        };
        request.onerror = () => {
          requestFailed = true;
          transaction.abort();
        };
        transaction.oncomplete = () => {
          if (requestFailed) {
            reject(request.error ?? new Error("Local outbox request failed."));
          } else {
            resolve(value!);
          }
        };
        transaction.onerror = () => {
          reject(
            transaction.error ?? new Error("Local outbox transaction failed."),
          );
        };
        transaction.onabort = () => {
          reject(
            transaction.error ??
              request.error ??
              new Error("Local outbox transaction aborted."),
          );
        };
      }),
  );
}

function putOutboxEntry(
  entry: MailOutboxEntry | MailOutboxOutcome,
  isCurrent?: () => boolean,
  expectedEpoch?: MailCacheEpoch,
  storeName = OUTBOX_STORE_NAME,
): Promise<void> {
  if (
    hasLocalOutboxClearMarker(entry.scopeKey) ||
    hasLocalOutboxClearMarker(entry.scopeKey, entry.accountKey) ||
    (isCurrent && !isCurrent())
  ) {
    return Promise.reject(new Error("Local mail operations require clearing."));
  }

  const capture = expectedEpoch
    ? Promise.resolve(expectedEpoch)
    : readOutboxScopeEpoch(entry.scopeKey, entry.accountKey);
  return capture.then((epoch) =>
    openOutboxDatabase().then(
      (database) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(
            [storeName, OUTBOX_CLEAR_MARKER_STORE],
            "readwrite",
          );
          let failure: Error | null = null;

          const abortForFailure = (message: string) => {
            failure = new Error(message);
            transaction.abort();
          };
          outboxWriteEpochMatches(
            transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE),
            entry.scopeKey,
            entry.accountKey,
            epoch,
            transaction,
            () => {
              if (
                hasLocalOutboxClearMarker(entry.scopeKey) ||
                hasLocalOutboxClearMarker(entry.scopeKey, entry.accountKey) ||
                (isCurrent && !isCurrent())
              ) {
                abortForFailure("Local mail operations require clearing.");
                return;
              }
              const putRequest = transaction.objectStore(storeName).put(entry);
              putRequest.onerror = () => transaction.abort();
            },
          );
          transaction.oncomplete = () => {
            resolve();
          };
          transaction.onerror = () => {
            reject(
              failure ??
                transaction.error ??
                new Error("Local mail outbox transaction failed."),
            );
          };
          transaction.onabort = () => {
            reject(
              failure ??
                transaction.error ??
                new Error("Local mail outbox transaction was aborted."),
            );
          };
        }),
    ),
  );
}

function deleteOutboxEntry(
  entry: MailOutboxEntry,
  expectedEpoch?: MailCacheEpoch,
): Promise<void> {
  const capture = expectedEpoch
    ? Promise.resolve(expectedEpoch)
    : readOutboxScopeEpoch(entry.scopeKey, entry.accountKey);
  return capture.then((epoch) =>
    openOutboxDatabase().then(
      (database) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(
            [OUTBOX_STORE_NAME, OUTBOX_CLEAR_MARKER_STORE],
            "readwrite",
          );
          outboxWriteEpochMatches(
            transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE),
            entry.scopeKey,
            entry.accountKey,
            epoch,
            transaction,
            () => {
              transaction.objectStore(OUTBOX_STORE_NAME).delete(entry.key);
            },
          );
          transaction.oncomplete = () => {
            resolve();
          };
          transaction.onerror = () => {
            reject(
              transaction.error ??
                new Error("Local outbox transaction failed."),
            );
          };
          transaction.onabort = () => {
            reject(
              transaction.error ??
                new Error("Local outbox transaction aborted."),
            );
          };
        }),
    ),
  );
}

export const mailOutboxStorage: MailOutboxStorage = {
  async captureScopeEpoch(scopeKey, accountKey) {
    return readOutboxScopeEpoch(scopeKey, accountKey);
  },
  async list(scopeKey, accountKey) {
    const scopeAccountKey = JSON.stringify([scopeKey, accountKey]);
    const rows = await withOutboxStore(OUTBOX_STORE_NAME, "readonly", (store) =>
      store.index(OUTBOX_SCOPE_ACCOUNT_INDEX).getAll(scopeAccountKey),
    );
    return rows.sort(compareOutboxEntries);
  },
  async put(entry, isCurrent, epoch) {
    await putOutboxEntry(entry, isCurrent, epoch);
  },
  async delete(entry, epoch) {
    await deleteOutboxEntry(entry, epoch);
  },
  async recordOutcome(outcome, isCurrent, epoch) {
    await putOutboxEntry(outcome, isCurrent, epoch, OUTBOX_OUTCOME_STORE_NAME);
  },
  async listOutcomes(scopeKey, accountKey) {
    const scopeAccountKey = JSON.stringify([scopeKey, accountKey]);
    const rows = await withOutboxStore(
      OUTBOX_OUTCOME_STORE_NAME,
      "readonly",
      (store) =>
        store.index(OUTBOX_SCOPE_ACCOUNT_INDEX).getAll(scopeAccountKey),
    );
    return rows.sort(compareOutboxEntries);
  },
  async deleteOutcome(outcome) {
    await withOutboxStore(OUTBOX_OUTCOME_STORE_NAME, "readwrite", (store) =>
      store.delete(outcome.key),
    );
  },
  async requiresScopeClear(scopeKey, accountKey) {
    if (
      hasLocalOutboxClearMarker(scopeKey) ||
      (accountKey ? hasLocalOutboxClearMarker(scopeKey, accountKey) : false)
    ) {
      return true;
    }
    const database = await openOutboxDatabase();
    return new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction(
        OUTBOX_CLEAR_MARKER_STORE,
        "readonly",
      );
      const store = transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE);
      const keys = accountKey
        ? [scopeKey, outboxMarkerKey(scopeKey, accountKey)]
        : [scopeKey];
      let remaining = keys.length;
      let found = false;
      for (const key of keys) {
        const request = store.get(key);
        request.onsuccess = () => {
          found ||=
            request.result !== undefined &&
            outboxMarkerGeneration(request.result) === null;
          remaining -= 1;
          if (remaining === 0) resolve(found);
        };
        request.onerror = () =>
          reject(
            request.error ?? new Error("Could not read local clear state."),
          );
      }
      transaction.onerror = () => {
        reject(
          transaction.error ?? new Error("Could not read local clear state."),
        );
      };
    });
  },
  async markScopeForClear(scopeKey, accountKey) {
    const markerKey = outboxMarkerKey(scopeKey, accountKey);
    try {
      window.localStorage.setItem(
        outboxClearMarkerKey(scopeKey, accountKey),
        "1",
      );
    } catch {
      // The IndexedDB epoch is authoritative when localStorage is unavailable.
    }
    const database = await openOutboxDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        OUTBOX_CLEAR_MARKER_STORE,
        "readwrite",
      );
      const markers = transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE);
      const request = markers.get(markerKey);
      request.onsuccess = () => {
        markers.put({
          scopeKey: markerKey,
          generation: storedOutboxGeneration(request.result) + 1,
          clearing: true,
        });
      };
      request.onerror = () => transaction.abort();
      transaction.oncomplete = () => {
        resolve();
      };
      transaction.onerror = () => {
        reject(
          transaction.error ??
            new Error("Could not persist local clear state."),
        );
      };
      transaction.onabort = () => {
        reject(
          transaction.error ??
            request.error ??
            new Error("Could not persist local clear state."),
        );
      };
    });
  },
  async clearScope(scopeKey, accountKey) {
    const markerKey = outboxMarkerKey(scopeKey, accountKey);
    const database = await openOutboxDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        [
          OUTBOX_STORE_NAME,
          OUTBOX_OUTCOME_STORE_NAME,
          OUTBOX_CLEAR_MARKER_STORE,
        ],
        "readwrite",
      );
      const store = transaction.objectStore(OUTBOX_STORE_NAME);
      const outcomes = transaction.objectStore(OUTBOX_OUTCOME_STORE_NAME);
      const markers = transaction.objectStore(OUTBOX_CLEAR_MARKER_STORE);
      const stateRequest = markers.get(markerKey);
      stateRequest.onsuccess = () => {
        const previous = stateRequest.result as
          | { generation?: unknown; clearing?: unknown }
          | undefined;
        const generation =
          storedOutboxGeneration(previous) +
          (previous?.clearing === true ? 0 : 1);
        markers.put({ scopeKey: markerKey, generation, clearing: true });
        const clearOutcomes = () => {
          const outcomeRequest = accountKey
            ? outcomes
                .index(OUTBOX_SCOPE_ACCOUNT_INDEX)
                .openCursor(JSON.stringify([scopeKey, accountKey]))
            : outcomes.index(OUTBOX_SCOPE_INDEX).openCursor(scopeKey);
          outcomeRequest.onsuccess = () => {
            const cursor = outcomeRequest.result;
            if (!cursor) {
              markers.put({ scopeKey: markerKey, generation, clearing: false });
              return;
            }
            cursor.delete();
            cursor.continue();
          };
          outcomeRequest.onerror = () => transaction.abort();
        };
        const request = accountKey
          ? store
              .index(OUTBOX_SCOPE_ACCOUNT_INDEX)
              .openCursor(JSON.stringify([scopeKey, accountKey]))
          : store.index(OUTBOX_SCOPE_INDEX).openCursor(scopeKey);
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) {
            clearOutcomes();
            return;
          }
          cursor.delete();
          cursor.continue();
        };
        request.onerror = () => transaction.abort();
      };
      stateRequest.onerror = () => transaction.abort();
      transaction.oncomplete = () => {
        try {
          window.localStorage.removeItem(
            outboxClearMarkerKey(scopeKey, accountKey),
          );
          resolve();
        } catch {
          if (hasLocalOutboxClearMarker(scopeKey, accountKey)) {
            reject(new Error("Could not confirm local outbox clearing."));
          } else {
            resolve();
          }
        }
      };
      transaction.onerror = () => {
        reject(
          transaction.error ??
            new Error("Could not clear local mail operations."),
        );
      };
      transaction.onabort = () => {
        reject(
          transaction.error ??
            new Error("Could not clear local mail operations."),
        );
      };
    });
  },
};

export function isGmailOutboxQueryKey(
  query: {
    queryKey: QueryKey;
    state?: { data?: unknown };
  },
  options: {
    accountKey: string;
    queryKeyScope: readonly unknown[];
  },
): boolean {
  const queryKey = query.queryKey;
  if (queryKey[0] !== "action") return false;
  if (
    !options.queryKeyScope.every(
      (scopeValue, index) => queryKey[index + 3] === scopeValue,
    )
  ) {
    return false;
  }

  const actionName = queryKey[1];
  const params = queryKey[2];
  if (!params || typeof params !== "object") return false;
  const values = params as Record<string, unknown>;
  if (actionName === "list-inbox-threads") {
    const data = query.state?.data as InboxThreadsResult | undefined;
    const connectedEmail =
      data?.source === "gmail" && data.connection.status === "connected"
        ? data.connection.accountEmail
        : null;
    const account = createMailSearchAccountKey(
      "gmail",
      typeof values.accountEmail === "string"
        ? values.accountEmail
        : connectedEmail,
    );
    return values.sample !== true && account === options.accountKey;
  }
  if (actionName === "get-gmail-thread") {
    return (
      createMailSearchAccountKey(
        "gmail",
        typeof values.accountEmail === "string" ? values.accountEmail : null,
      ) === options.accountKey
    );
  }
  return false;
}

export type MailOutboxOperation =
  | Exclude<GmailOutboxOperation, { type: "send" }>
  | GmailSendOperation;

/** Whether a local operation still has to be drawn over a server list read. */
function overlaysInboxList(entry: MailOutboxEntry): boolean {
  if (entry.operation.type === "send") return false;
  if (["completed", "failed", "cancelled"].includes(entry.status)) return false;
  if (entry.status === "uncertain") return false;
  return !(entry.operation.type === "snooze" && entry.status === "scheduled");
}

export function applyOperationToThreadDetail(
  detail: InboxThreadDetailResult,
  operation: MailOutboxOperation,
): InboxThreadDetailResult {
  if (operation.type === "send") return detail;
  if (!operation.threadIds.includes(detail.threadId)) return detail;
  const updateLabels = (
    labels: readonly string[] | undefined,
    add: readonly string[],
    remove: readonly string[],
  ): string[] => {
    const next = new Set(labels ?? []);
    for (const label of remove) next.delete(label);
    for (const label of add) next.add(label);
    return [...next];
  };
  let add: string[] = [];
  let remove: string[] = [];
  if (operation.type === "archive") {
    remove = ["INBOX"];
  } else if (operation.type === "unsnooze") {
    if (operation.moveToInbox) add = ["INBOX"];
  } else if (operation.type === "snooze") {
    if (operation.markDone !== false) remove = ["INBOX"];
  } else if (operation.type === "set-unread") {
    if (operation.unread) add = ["UNREAD"];
    else remove = ["UNREAD"];
  } else if (operation.type === "set-starred") {
    if (operation.starred) add = ["STARRED"];
    else remove = ["STARRED"];
  } else if (operation.type === "move-label") {
    add = [...operation.addLabelIds];
    remove = [...operation.removeLabelIds];
  } else {
    const delta = setLabelFolderDelta(operation);
    add = delta.addLabelIds;
    remove = delta.removeLabelIds;
  }
  if (!add.length && !remove.length) return detail;
  return {
    ...detail,
    messages: detail.messages.map((message) => ({
      ...message,
      labelIds: updateLabels(message.labelIds, add, remove),
    })),
  };
}

function operationRemovesInbox(operation: MailOutboxOperation): boolean {
  return (
    operation.type === "archive" ||
    (operation.type === "set-label" &&
      operation.labelId === "INBOX" &&
      operation.change === "remove") ||
    (operation.type === "set-label" &&
      operation.moveInbox === true &&
      operation.change === "add") ||
    (operation.type === "move-label" &&
      operation.removeLabelIds.includes("INBOX") &&
      !operation.addLabelIds.includes("INBOX")) ||
    (operation.type === "snooze" && operation.markDone !== false)
  );
}

function operationRestoresInbox(operation: MailOutboxOperation): boolean {
  if (operation.type === "unsnooze") return operation.moveToInbox === true;
  if (operation.type === "move-label")
    return operation.addLabelIds.includes("INBOX");
  if (operation.type === "set-label") {
    const delta = setLabelFolderDelta(operation);
    return (
      delta.addLabelIds.includes("INBOX") &&
      !delta.removeLabelIds.includes("INBOX")
    );
  }
  return false;
}

export function applyOperationsToInbox(
  result: InboxThreadsResult,
  operations: readonly MailOutboxOperation[],
): InboxThreadsResult {
  if (!operations.length) return result;
  const finalInboxState = new Map<string, "remove" | "restore">();
  for (const operation of operations) {
    if (operation.type === "send") continue;
    const removes = operationRemovesInbox(operation);
    const restores = !removes && operationRestoresInbox(operation);
    if (!removes && !restores) continue;
    for (const id of operation.threadIds)
      finalInboxState.set(id, removes ? "remove" : "restore");
  }
  return operations.reduce((current, operation) => {
    if (operation.type === "send" || !operationRemovesInbox(operation))
      return applyOperationToInbox(current, operation);
    const remainingIds = operation.threadIds.filter(
      (id) => finalInboxState.get(id) === "remove",
    );
    if (!remainingIds.length) return current;
    return applyOperationToInbox(current, {
      ...operation,
      threadIds: remainingIds,
    });
  }, result);
}

export type RemovedInboxRows = Map<
  string,
  { item: InboxThreadsResult["items"][number]; index: number }
>;

export function rememberRemovedRows(
  result: InboxThreadsResult,
  operation: MailOutboxOperation,
  removedRows: RemovedInboxRows,
): void {
  if (operation.type === "send" || !operationRemovesInbox(operation)) return;
  const ids = new Set(operation.threadIds);
  result.items.forEach((item, index) => {
    if (ids.has(item.threadId)) removedRows.set(item.threadId, { item, index });
  });
}

export function reinsertRestoredRows(
  result: InboxThreadsResult,
  operation: MailOutboxOperation,
  removedRows: RemovedInboxRows,
): InboxThreadsResult {
  if (operation.type === "send" || !operationRestoresInbox(operation))
    return result;
  const present = new Set(result.items.map((item) => item.threadId));
  const restored = operation.threadIds.flatMap((id) => {
    const row = removedRows.get(id);
    return row && !present.has(id) ? [row] : [];
  });
  if (!restored.length) return result;
  const items = [...result.items];
  for (const { item, index } of [...restored].sort((a, b) => a.index - b.index))
    items.splice(Math.min(index, items.length), 0, item);
  const unread = restored.filter(({ item }) => item.isUnread).length;
  return {
    ...result,
    items,
    splits: result.splits.map((split) =>
      split.id === result.activeSplitId
        ? {
            ...split,
            total: split.total + restored.length,
            unread: split.unread + unread,
          }
        : split,
    ),
  };
}

function applyOperationToInbox(
  result: InboxThreadsResult,
  operation: MailOutboxOperation,
): InboxThreadsResult {
  if (operation.type === "send") return result;
  const ids = new Set(operation.threadIds);
  if (operationRemovesInbox(operation)) {
    const removed = result.items.filter((item) => ids.has(item.threadId));
    if (!removed.length) return result;
    const unreadRemoved = removed.filter((item) => item.isUnread).length;
    return {
      ...result,
      items: result.items.filter((item) => !ids.has(item.threadId)),
      splits: result.splits.map((split) =>
        split.id === result.activeSplitId
          ? {
              ...split,
              total: Math.max(0, split.total - removed.length),
              unread: Math.max(0, split.unread - unreadRemoved),
            }
          : split,
      ),
    };
  }

  if (operation.type === "unsnooze") {
    return {
      ...result,
      items: result.items.map((item) => {
        if (!ids.has(item.threadId)) return item;
        return {
          ...item,
          labels: operation.moveToInbox
            ? [...new Set([...item.labels, "INBOX"])]
            : item.labels,
          reminder: null,
          reminderAt: null,
        };
      }),
    };
  }

  const items = result.items.map((item) => {
    if (!ids.has(item.threadId)) return item;
    if (operation.type === "snooze") {
      return {
        ...item,
        reminder: {
          kind: "scheduled" as const,
          scheduledAt: operation.until,
          ...(operation.replyRule ? { replyRule: operation.replyRule } : {}),
        },
        reminderAt: operation.until,
      };
    }
    if (operation.type === "set-unread") {
      if (!operation.unread && operation.readMessageIds !== undefined) {
        const messageIds = item.messageIdsByMessage;
        const messageLabels = item.messageLabelIdsByMessage;
        if (
          !Array.isArray(messageIds) ||
          messageIds.length === 0 ||
          !Array.isArray(messageLabels) ||
          messageIds.length !== item.messageCount ||
          Array.from(messageIds).some((id) => typeof id !== "string" || !id) ||
          new Set(messageIds).size !== messageIds.length ||
          messageLabels.length !== messageIds.length ||
          Array.from(messageLabels).some(
            (labels) =>
              !Array.isArray(labels) ||
              Array.from(labels).some((label) => typeof label !== "string"),
          )
        )
          return item;
        const captured = new Set(operation.readMessageIds);
        if (!messageIds.some((id) => captured.has(id))) return item;
        const updated = messageLabels.map((labels, index) =>
          captured.has(messageIds[index]!)
            ? labels!.filter((label) => label !== "UNREAD")
            : labels!,
        );
        const isUnread = updated.some((labels) => labels.includes("UNREAD"));
        const labels = new Set(item.labels);
        if (isUnread) labels.add("UNREAD");
        else labels.delete("UNREAD");
        return {
          ...item,
          isUnread,
          labels: [...labels],
          messageLabelIdsByMessage: updated,
        };
      }
      const labels = new Set(item.labels);
      if (operation.unread) labels.add("UNREAD");
      else labels.delete("UNREAD");
      return { ...item, isUnread: operation.unread, labels: [...labels] };
    }
    if (operation.type === "set-starred") {
      return { ...item, isStarred: operation.starred };
    }
    if (operation.type === "move-label") {
      const labels = new Set(item.labels);
      for (const label of operation.removeLabelIds) labels.delete(label);
      for (const label of operation.addLabelIds) labels.add(label);
      return { ...item, labels: [...labels] };
    }
    if (operation.type !== "set-label") {
      return item;
    }
    const labels = new Set(item.labels);
    const delta = setLabelFolderDelta(operation);
    for (const label of delta.removeLabelIds) labels.delete(label);
    for (const label of delta.addLabelIds) labels.add(label);
    return { ...item, labels: [...labels] };
  });

  if (operation.type !== "set-unread") return { ...result, items };
  const unreadDelta = items.reduce(
    (delta, item, index) =>
      delta +
      Number(getMailThreadUnreadState(item, item.isUnread)) -
      Number(
        getMailThreadUnreadState(
          result.items[index]!,
          result.items[index]!.isUnread,
        ),
      ),
    0,
  );
  return {
    ...result,
    items,
    splits: result.splits.map((split) =>
      split.id === result.activeSplitId
        ? { ...split, unread: Math.max(0, split.unread + unreadDelta) }
        : split,
    ),
  };
}

interface QuerySnapshot {
  key: QueryKey;
  data: unknown;
}

interface MutationContext {
  entry: MailOutboxEntry;
  generation: number;
  snapshots: QuerySnapshot[];
  requestSucceeded?: boolean;
}

class MailOutboxReconciliationError extends Error {
  constructor(cause: unknown) {
    super("Mail operation reconciliation failed.", { cause });
  }
}

function isMutationContext(value: unknown): value is MutationContext {
  return (
    typeof value === "object" &&
    value !== null &&
    "entry" in value &&
    "generation" in value &&
    typeof value.generation === "number" &&
    "snapshots" in value &&
    Array.isArray(value.snapshots)
  );
}

function isNetworkFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const failure = error as { actionMessage?: unknown; status?: unknown };
  if (typeof failure.actionMessage === "string") return false;
  if (typeof failure.status === "number" && failure.status >= 400) return false;
  return (
    error instanceof TypeError ||
    failure.status === 0 ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  );
}

/**
 * The hold code when the server refused a triage change only because Gmail is
 * paused or throttled. Such a change stays staged for the next attempt; it is
 * not a failed or uncertain one. A send refusal stays visible.
 */
function writeHoldRefusal(
  error: unknown,
  operation: MailOutboxOperation,
): WriteHoldCode | null {
  if (operation.type === "send") return null;
  const code = actionErrorCode(error);
  return code && WRITE_HOLD_CODES.has(code) ? (code as WriteHoldCode) : null;
}

function compareOutboxEntries(
  a: Pick<MailOutboxEntry, "createdAt" | "key">,
  b: Pick<MailOutboxEntry, "createdAt" | "key">,
): number {
  return (
    a.createdAt - b.createdAt || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  );
}

// The server only processes `queued`/`scheduled` rows (and `processing` is the
// client's retrying marker). The background flush budget reaches ready
// `queued`/`processing` work first, then due snoozes, then other scheduled
// rows. Rows the server cannot act on now return null, so a page load holding
// only those posts nothing: terminal or stuck rows reconcile through the
// read-only status refresh, and a snooze is posted only once due. Load
// normalization rewrites every local snooze to `queued`, so its deadline, not
// its local status, decides; a snooze the server still holds as `queued` is
// retried from server queue metadata by `useQueuedOutboxRetry`.
function serverFlushRank(entry: MailOutboxEntry, now: number): number | null {
  if (!["queued", "processing", "scheduled"].includes(entry.status))
    return null;
  if (entry.operation.type === "snooze") {
    const until = Date.parse(entry.operation.until);
    return Number.isFinite(until) && until <= now ? 1 : null;
  }
  return entry.status === "scheduled" ? 2 : 0;
}

function isGmailWriteScopeRequired(error: unknown): boolean {
  return actionErrorCode(error) === "gmail_write_scope_required";
}

function gmailWriteScopeRequiredError() {
  return Object.assign(
    new Error("Mail permission to update this Gmail account is required."),
    { errorCode: "gmail_write_scope_required", status: 403 },
  );
}

function isValidOperation(operation: MailOutboxOperation): boolean {
  if (operation.type === "send") {
    return operation.to.length + operation.cc.length + operation.bcc.length > 0;
  }
  return operation.threadIds.length > 0 && operation.threadIds.every(Boolean);
}

function isOnlineByDefault() {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

function queueOperation(operation: MailOutboxOperation): GmailQueueOperation {
  return operation.type === "send" ? { type: "send" } : operation;
}

function createClientMutationId() {
  return globalThis.crypto.randomUUID();
}

export function useMailOutbox({
  accountEmail,
  connectionId,
  accountDisconnected = false,
  canWrite,
  cacheStorage = mailOutboxStorage,
  isOnline = isOnlineByDefault,
  now = Date.now,
  queryKeyScope,
  sampleMode,
  sessionStatus,
  userId,
  orgId,
  isActive = true,
  idFactory = createClientMutationId,
  hasOutcomeOwner,
  onSettled,
  onScheduled,
}: {
  accountEmail?: string | null | undefined;
  connectionId?: string | null | undefined;
  accountDisconnected?: boolean;
  canWrite: boolean;
  cacheStorage?: MailOutboxStorage;
  isOnline?: () => boolean;
  now?: () => number;
  queryKeyScope: readonly unknown[];
  sampleMode: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
  orgId: string | null | undefined;
  isActive?: boolean;
  idFactory?: () => string;
  hasOutcomeOwner?: (clientMutationId: string) => boolean;
  // Returning `true` means this consumer owned the settled operation (it held
  // the Undo record and delivered the terminal result). `void`/`false` means
  // the result still needs a durable outcome so another tab can settle it.
  onSettled?: (
    entry: MailOutboxEntry,
    status: "completed" | "failed" | "cancelled" | "rejected" | "uncertain",
  ) => Promise<boolean | void>;
  onScheduled?: (entry: MailOutboxEntry) => Promise<void>;
}) {
  const hasOutcomeOwnerRef = useRef(hasOutcomeOwner);
  hasOutcomeOwnerRef.current = hasOutcomeOwner;
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  const onScheduledRef = useRef(onScheduled);
  onScheduledRef.current = onScheduled;
  const queryClient = useQueryClient();
  const queryKeyScopeSignature = JSON.stringify(queryKeyScope);
  const stableQueryKeyScope = useMemo(
    () => JSON.parse(queryKeyScopeSignature) as unknown[],
    [queryKeyScopeSignature],
  );
  const scopeKey =
    !sampleMode && isVerifiedMailViewer(sessionStatus, userId, orgId)
      ? createMailSearchCacheScope(userId, orgId)
      : null;
  const accountKey = sampleMode
    ? null
    : createMailSearchAccountKey("gmail", accountEmail);
  const activeScope = useMemo(
    () =>
      !accountDisconnected &&
      scopeKey &&
      accountKey &&
      accountEmail?.trim() &&
      connectionId?.trim()
        ? { scopeKey, accountKey, accountEmail: accountEmail.trim() }
        : null,
    [accountDisconnected, accountEmail, accountKey, connectionId, scopeKey],
  );
  const lastVerifiedViewerScopeRef = useRef(scopeKey);
  if (scopeKey) lastVerifiedViewerScopeRef.current = scopeKey;
  const active = Boolean(isActive && activeScope);
  const connectionIdRef = useRef(connectionId);
  connectionIdRef.current = connectionId;
  const canWriteRef = useRef(canWrite);
  canWriteRef.current = canWrite;
  // Re-read the live grant after async storage work; it may change while held.
  const hasCurrentWritePermission = useCallback(() => canWriteRef.current, []);
  const [pendingEntries, setPendingEntries] = useState<MailOutboxEntry[]>([]);
  const [storageFailed, setStorageFailed] = useState(false);
  const [scopeLoaded, setScopeLoaded] = useState(false);
  // Why Gmail refused a change that is still queued, by client mutation id, so
  // the status bar can name the cause instead of an endless "Uploading".
  const [heldCodes, setHeldCodes] = useState<Record<string, string>>({});
  const noteHeldCode = useCallback(
    (clientMutationId: string, code: string | null | undefined) =>
      setHeldCodes((current) => {
        const held = code && WRITE_HOLD_CODES.has(code) ? code : undefined;
        if (current[clientMutationId] === held) return current;
        const next = { ...current };
        if (held) next[clientMutationId] = held;
        else delete next[clientMutationId];
        return next;
      }),
    [],
  );
  const pendingEntriesRef = useRef(pendingEntries);
  pendingEntriesRef.current = pendingEntries;
  const [provisionalEntries, setProvisionalEntries] = useState<
    MailOutboxEntry[]
  >([]);
  const provisionalEntriesRef = useRef(provisionalEntries);
  const [rolledBackMutationIds, setRolledBackMutationIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const activeScopeRef = useRef(activeScope);
  activeScopeRef.current = activeScope;
  const activeScopeSignature = activeScope
    ? JSON.stringify([
        activeScope.scopeKey,
        activeScope.accountKey,
        connectionId ?? null,
      ])
    : null;
  const activeScopeSignatureRef = useRef(activeScopeSignature);
  const scopeGenerationRef = useRef(0);
  const scopeLoadedRef = useRef(scopeLoaded);
  const lastCreatedAtRef = useRef(0);
  const flushingRef = useRef<symbol | null>(null);
  // Operations asked for while a server flush is already in flight. A rapid
  // burst (archiving several conversations with the list key) fires one
  // foreground flush per action; before this, every request after the first
  // returned early and was silently dropped, leaving those operations queued
  // server-side with nothing left to flush them. Coalesce and re-run instead.
  const pendingFlushRef = useRef<{
    all: boolean;
    ids: Set<string>;
  } | null>(null);
  const scheduleForegroundRetryRef = useRef<
    ((clientMutationId: string, at: number, generation: number) => void) | null
  >(null);
  const flushServerOutboxRef = useRef<
    ((onlyIds?: readonly string[]) => Promise<void>) | null
  >(null);
  const reconciliationJobsRef = useRef(
    new Map<string, Array<() => Promise<void>>>(),
  );
  const activeEnqueueKeysRef = useRef(new Set<string>());
  const localOperationsRef = useRef(
    new Map<string, { operation: MailOutboxOperation; generation: number }>(),
  );
  const stagedSnapshotsRef = useRef(new Map<string, QuerySnapshot[]>());
  const reconciledSchedulesRef = useRef(new Set<string>());
  const scopeEpochRef = useRef<{
    signature: string;
    epoch: MailCacheEpoch;
  } | null>(null);
  const lastScopeForClearRef = useRef<{
    scopeKey: string;
    accountKey: string;
  } | null>(activeScope);

  if (activeScope) lastScopeForClearRef.current = activeScope;
  if (activeScopeSignatureRef.current !== activeScopeSignature) {
    activeScopeSignatureRef.current = activeScopeSignature;
    setRolledBackMutationIds(new Set());
    scopeGenerationRef.current += 1;
    scopeEpochRef.current = null;
    localOperationsRef.current.clear();
    stagedSnapshotsRef.current.clear();
    reconciledSchedulesRef.current.clear();
    flushingRef.current = null;
    pendingFlushRef.current = null;
    scopeLoadedRef.current = false;
  } else {
    scopeLoadedRef.current = scopeLoaded;
  }

  const visiblePendingEntries = useMemo(
    () =>
      activeScope
        ? pendingEntries.filter(
            (entry) =>
              entry.scopeKey === activeScope.scopeKey &&
              entry.accountKey === activeScope.accountKey &&
              entry.connectionId === connectionId,
          )
        : [],
    [activeScope, connectionId, pendingEntries],
  );
  const optimisticEntries = useMemo(() => {
    if (!activeScope) return visiblePendingEntries;
    const listed = new Set(visiblePendingEntries.map((entry) => entry.key));
    const provisional = provisionalEntries.filter(
      (entry) =>
        !listed.has(entry.key) &&
        entry.scopeKey === activeScope.scopeKey &&
        entry.accountKey === activeScope.accountKey &&
        entry.connectionId === connectionId,
    );
    return provisional.length
      ? [...visiblePendingEntries, ...provisional].sort(compareOutboxEntries)
      : visiblePendingEntries;
  }, [activeScope, connectionId, provisionalEntries, visiblePendingEntries]);
  const writeHeldCode = useMemo((): WriteHoldCode | null => {
    let held: WriteHoldCode | null = null;
    for (const entry of visiblePendingEntries) {
      if (!IN_FLIGHT_STATUSES.has(entry.status)) continue;
      const code = heldCodes[entry.clientMutationId];
      // A deployment pause outranks a throttle: it does not clear by waiting.
      if (code === "gmail_paused") return code;
      if (code === "gmail_rate_limited") held = code;
    }
    return held;
  }, [heldCodes, visiblePendingEntries]);

  const updatePending = useCallback((entry: MailOutboxEntry) => {
    const next = [
      ...pendingEntriesRef.current.filter((item) => item.key !== entry.key),
      entry,
    ].sort(compareOutboxEntries);
    pendingEntriesRef.current = next;
    const dropProvisional = provisionalEntriesRef.current.some(
      (item) => item.key === entry.key,
    );
    const nextProvisional = dropProvisional
      ? provisionalEntriesRef.current.filter((item) => item.key !== entry.key)
      : null;
    if (nextProvisional) provisionalEntriesRef.current = nextProvisional;
    startTransition(() => {
      setPendingEntries(next);
      if (nextProvisional) setProvisionalEntries(nextProvisional);
    });
  }, []);

  const isCurrentScope = useCallback(
    (scopeKey: string, accountKey: string, generation: number) => {
      const current = activeScopeRef.current;
      return (
        scopeGenerationRef.current === generation &&
        current?.scopeKey === scopeKey &&
        current.accountKey === accountKey
      );
    },
    [],
  );

  const setProvisional = useCallback((entries: MailOutboxEntry[]) => {
    provisionalEntriesRef.current = entries;
    setProvisionalEntries(entries);
  }, []);

  const replacePending = useCallback((entries: MailOutboxEntry[]) => {
    pendingEntriesRef.current = entries;
    startTransition(() => setPendingEntries(entries));
  }, []);

  const removePending = useCallback((key: string) => {
    const next = pendingEntriesRef.current.filter((item) => item.key !== key);
    pendingEntriesRef.current = next;
    startTransition(() => setPendingEntries(next));
  }, []);

  const captureSnapshots = useCallback(
    (account: string): QuerySnapshot[] =>
      queryClient
        .getQueriesData({
          predicate: (query) =>
            isGmailOutboxQueryKey(query, {
              accountKey: account,
              queryKeyScope: stableQueryKeyScope,
            }),
        })
        .map(([key, data]) => ({ key, data })),
    [queryClient, stableQueryKeyScope],
  );

  const removedRowsRef = useRef(new Map<string, RemovedInboxRows>());

  const applyOptimistic = useCallback(
    (entry: MailOutboxEntry, snapshots: QuerySnapshot[]) => {
      if (!overlaysInboxList(entry)) return;
      for (const { key, data } of snapshots) {
        if (!data || typeof data !== "object") continue;
        if (key[1] === "list-inbox-threads") {
          const hashed = JSON.stringify(key);
          const removedRows = removedRowsRef.current.get(hashed) ?? new Map();
          removedRowsRef.current.set(hashed, removedRows);
          queryClient.setQueryData(
            key,
            (current: InboxThreadsResult | undefined) => {
              if (!current) return current;
              rememberRemovedRows(current, entry.operation, removedRows);
              return applyOperationToInbox(
                reinsertRestoredRows(current, entry.operation, removedRows),
                entry.operation,
              );
            },
          );
        } else if (key[1] === "get-gmail-thread") {
          queryClient.setQueryData(
            key,
            (current: InboxThreadDetailResult | undefined) =>
              current
                ? applyOperationToThreadDetail(current, entry.operation)
                : current,
          );
        }
      }
    },
    [queryClient],
  );

  const markStorageFailure = useCallback(() => {
    setStorageFailed(true);
    setScopeLoaded(false);
    scopeLoadedRef.current = false;
  }, []);

  const persistEntry = useCallback(
    async (entry: MailOutboxEntry, generation?: number) => {
      const writeGeneration = generation ?? scopeGenerationRef.current;
      if (!isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration)) {
        return false;
      }
      const scopeEpoch = scopeEpochRef.current;
      if (
        !scopeEpoch ||
        scopeEpoch.signature !== activeScopeSignatureRef.current
      ) {
        throw new Error("Local mail operation scope is not ready.");
      }
      try {
        await cacheStorage.put(
          entry,
          () =>
            isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration),
          scopeEpoch.epoch,
        );
        if (
          !isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration)
        ) {
          return false;
        }
        updatePending(entry);
        return true;
      } catch (error) {
        if (isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration)) {
          markStorageFailure();
        }
        throw error;
      }
    },
    [cacheStorage, isCurrentScope, markStorageFailure, updatePending],
  );

  const removeEntry = useCallback(
    async (entry: MailOutboxEntry, generation?: number) => {
      const writeGeneration = generation ?? scopeGenerationRef.current;
      const scopeEpoch = scopeEpochRef.current;
      if (
        !scopeEpoch ||
        scopeEpoch.signature !== activeScopeSignatureRef.current
      )
        throw new Error("Local mail operation scope is not ready.");
      try {
        await cacheStorage.delete(entry, scopeEpoch.epoch);
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration))
          return;
        removePending(entry.key);
        stagedSnapshotsRef.current.delete(entry.clientMutationId);
      } catch (error) {
        try {
          await cacheStorage.markScopeForClear(
            entry.scopeKey,
            entry.accountKey,
          );
        } catch {
          // The current session still fails closed if persistent storage is unavailable.
        }
        // A failed delete of an old actor must not disable a different current
        // account; only the current actor may flip readiness/pending state.
        if (isCurrentScope(entry.scopeKey, entry.accountKey, writeGeneration)) {
          markStorageFailure();
          removePending(entry.key);
        }
        console.error("Could not clear a local mail operation.", error);
      }
    },
    [cacheStorage, isCurrentScope, markStorageFailure, removePending],
  );

  const recordSettledOutcome = useCallback(
    async (
      entry: MailOutboxEntry,
      status: MailOutboxOutcomeStatus,
      generation: number,
    ): Promise<void> => {
      if (entry.operation.type === "send") return;
      if (!cacheStorage.recordOutcome || !entry.connectionId) return;
      const scopeEpoch = scopeEpochRef.current;
      if (
        !scopeEpoch ||
        scopeEpoch.signature !== activeScopeSignatureRef.current ||
        !isCurrentScope(entry.scopeKey, entry.accountKey, generation)
      )
        throw new Error("Mail account changed during reconciliation.");
      await cacheStorage.recordOutcome(
        {
          key: entry.key,
          scopeKey: entry.scopeKey,
          accountKey: entry.accountKey,
          scopeAccountKey: entry.scopeAccountKey,
          connectionId: entry.connectionId,
          clientMutationId: entry.clientMutationId,
          accountEmail: entry.accountEmail,
          operation: entry.operation,
          createdAt: entry.createdAt,
          status,
          recordedAt: now(),
        },
        () => isCurrentScope(entry.scopeKey, entry.accountKey, generation),
        scopeEpoch.epoch,
      );
    },
    [cacheStorage, isCurrentScope, now],
  );

  // A failed Undo can settle before the local inbox opens. Its optimistic
  // INBOX modifier is persisted separately and survives removal of the outbox
  // row. Let the normal overlay replay drop just that mutation.
  const rememberFailedRestore = useCallback(
    (entry: MailOutboxEntry | MailOutboxOutcome, generation: number) => {
      const { operation, clientMutationId } = entry;
      if (
        entry.status !== "failed" ||
        operation.type !== "set-label" ||
        operation.labelId !== "INBOX" ||
        operation.change !== "add" ||
        !entry.connectionId ||
        entry.connectionId !== connectionIdRef.current ||
        !isCurrentScope(entry.scopeKey, entry.accountKey, generation)
      )
        return;
      setRolledBackMutationIds((current) =>
        current.has(clientMutationId)
          ? current
          : new Set([...current, clientMutationId]),
      );
    },
    [isCurrentScope],
  );

  const deliverSettledOutcomes = useCallback(
    async (
      scope: { scopeKey: string; accountKey: string },
      generation: number,
    ) => {
      if (!cacheStorage.listOutcomes) return;
      const outcomes = [
        ...(await cacheStorage.listOutcomes(scope.scopeKey, scope.accountKey)),
      ].sort(compareOutboxEntries);
      const pendingKeys = new Set(
        pendingEntriesRef.current.map(({ key }) => key),
      );
      const claimedOutcomes: MailOutboxOutcome[] = [];
      let needsRefresh = false;
      for (const outcome of outcomes) {
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        if (outcome.connectionId !== connectionIdRef.current) continue;
        const hasPending = pendingKeys.has(outcome.key);
        if (
          !hasPending &&
          hasOutcomeOwnerRef.current?.(outcome.clientMutationId) === false
        ) {
          // The operation already settled in another tab. Leave its notice
          // for the owner but clear our own copy of the failed modifier.
          rememberFailedRestore(outcome, generation);
          continue;
        }
        const entry: MailOutboxEntry = {
          accountEmail: outcome.accountEmail,
          connectionId: outcome.connectionId,
          clientMutationId: outcome.clientMutationId,
          operation: outcome.operation,
          key: outcome.key,
          scopeKey: outcome.scopeKey,
          accountKey: outcome.accountKey,
          scopeAccountKey: outcome.scopeAccountKey,
          createdAt: outcome.createdAt,
          status: outcome.status === "rejected" ? "cancelled" : outcome.status,
        };
        let claimed = false;
        try {
          claimed =
            (await onSettledRef.current?.(entry, outcome.status)) === true;
        } catch (error) {
          console.error("Could not settle an owned mail operation.", error);
          continue;
        }
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        // The settling tab already removed the shared row. Every observing
        // tab must also drop its own pending overlay, including non-owners.
        rememberFailedRestore(outcome, generation);
        if (hasPending) removePending(entry.key);
        stagedSnapshotsRef.current.delete(entry.clientMutationId);
        needsRefresh = true;
        if (claimed) claimedOutcomes.push(outcome);
      }
      if (!needsRefresh) return;
      await queryClient.invalidateQueries(
        {
          predicate: (query) =>
            isGmailOutboxQueryKey(query, {
              accountKey: scope.accountKey,
              queryKeyScope: stableQueryKeyScope,
            }),
        },
        { throwOnError: true },
      );
      for (const outcome of claimedOutcomes) {
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        await cacheStorage.deleteOutcome?.(outcome);
      }
    },
    [
      cacheStorage,
      isCurrentScope,
      queryClient,
      rememberFailedRestore,
      removePending,
      stableQueryKeyScope,
    ],
  );

  const stageLocalOperation = useCallback(
    async (
      input: EnqueueGmailOutboxInput,
      operation: MailOutboxOperation,
      status: MailOutboxEntryStatus,
      expectedGeneration?: number,
      intentCreatedAt?: number,
    ): Promise<MutationContext> => {
      if (!canWriteRef.current) throw gmailWriteScopeRequiredError();
      const scope = activeScopeRef.current;
      const generation = scopeGenerationRef.current;
      const account = createMailSearchAccountKey("gmail", input.accountEmail);
      if (
        !scope ||
        !account ||
        account !== scope.accountKey ||
        !input.expectedConnectionId ||
        input.expectedConnectionId !== connectionIdRef.current ||
        (expectedGeneration !== undefined &&
          expectedGeneration !== generation) ||
        !isValidOperation(operation)
      ) {
        throw new Error(
          "A verified connected account and valid operation are required.",
        );
      }

      const storedEntries = await cacheStorage.list(scope.scopeKey, account);
      if (!isCurrentScope(scope.scopeKey, account, generation))
        throw new Error("Mail account changed while queuing.");
      const matchingEntries = storedEntries.filter(
        (entry) => entry.connectionId === input.expectedConnectionId,
      );
      const previous = matchingEntries.find(
        (entry) =>
          entry.scopeKey === scope.scopeKey &&
          entry.accountKey === account &&
          entry.clientMutationId === input.clientMutationId,
      );
      const newest = matchingEntries.reduce(
        (value, entry) => Math.max(value, entry.createdAt),
        lastCreatedAtRef.current,
      );
      const createdAt =
        previous?.createdAt ?? Math.max(intentCreatedAt ?? now(), newest + 1);
      lastCreatedAtRef.current = Math.max(lastCreatedAtRef.current, createdAt);
      const entry: MailOutboxEntry = {
        accountEmail: scope.accountEmail,
        connectionId: input.expectedConnectionId,
        clientMutationId: input.clientMutationId,
        operation,
        key: JSON.stringify([scope.scopeKey, account, input.clientMutationId]),
        scopeKey: scope.scopeKey,
        accountKey: account,
        scopeAccountKey: JSON.stringify([scope.scopeKey, account]),
        createdAt,
        status,
      };
      try {
        const scopeEpoch = scopeEpochRef.current;
        if (
          !scopeEpoch ||
          scopeEpoch.signature !== activeScopeSignatureRef.current
        ) {
          throw new Error("Local mail operation scope is not ready.");
        }
        await cacheStorage.put(
          entry,
          () => isCurrentScope(scope.scopeKey, account, generation),
          scopeEpoch.epoch,
        );
      } catch (error) {
        // A fenced old-account write must not disable the replacement account.
        if (isCurrentScope(scope.scopeKey, account, generation)) {
          markStorageFailure();
        }
        throw error;
      }
      if (!isCurrentScope(scope.scopeKey, account, generation)) {
        throw new Error("Mail account changed while queuing.");
      }
      updatePending(entry);
      await queryClient.cancelQueries({
        predicate: (query) =>
          isGmailOutboxQueryKey(query, {
            accountKey: account,
            queryKeyScope: stableQueryKeyScope,
          }),
      });
      if (!isCurrentScope(scope.scopeKey, account, generation))
        throw new Error("Mail account changed while queuing.");
      const snapshots = captureSnapshots(account);
      applyOptimistic(entry, snapshots);
      return { entry, generation, snapshots };
    },
    [
      applyOptimistic,
      cacheStorage,
      captureSnapshots,
      isCurrentScope,
      markStorageFailure,
      now,
      queryClient,
      stableQueryKeyScope,
      updatePending,
    ],
  );

  // Single safe finalizer for terminal rows, shared by status polling and the
  // immediate enqueue-ACK path. Short submit lock + exact durable reread; an
  // absent row is never recreated and never receives a fresh outcome.
  const finalizeTerminalRow = useCallback(
    async (
      entry: MailOutboxEntry,
      settlement: MailOutboxOutcomeStatus,
      expectedDurableStatus: MailOutboxEntryStatus,
      generation: number,
      claimed: boolean,
    ) => {
      const signature = activeScopeSignatureRef.current;
      if (!signature) return;
      await withMailOperationLock("submit", signature, async () => {
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
          return;
        const rows = await cacheStorage.list(entry.scopeKey, entry.accountKey);
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
          return;
        const durable = rows.find((row) => row.key === entry.key);
        // A key reused for a different operation is a conflict, not evidence
        // that this descriptor was finalized.
        if (
          durable &&
          (durable.clientMutationId !== entry.clientMutationId ||
            durable.connectionId !== entry.connectionId ||
            durable.connectionId !== connectionIdRef.current ||
            durable.operation.type !== entry.operation.type ||
            durable.createdAt !== entry.createdAt)
        )
          return;
        // Another actor finalized it: never create a fresh outcome or row.
        if (!durable) {
          if (
            claimed &&
            cacheStorage.listOutcomes &&
            cacheStorage.deleteOutcome
          ) {
            try {
              const outcomes = await cacheStorage.listOutcomes(
                entry.scopeKey,
                entry.accountKey,
              );
              if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
                return;
              const existing = outcomes.find(
                (outcome) =>
                  outcome.key === entry.key &&
                  outcome.clientMutationId === entry.clientMutationId &&
                  outcome.connectionId === entry.connectionId &&
                  outcome.operation.type === entry.operation.type &&
                  outcome.createdAt === entry.createdAt &&
                  outcome.status === settlement,
              );
              if (existing) await cacheStorage.deleteOutcome(existing);
              if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
                return;
            } catch (error) {
              console.error(
                "Could not acknowledge a settled mail operation.",
                error,
              );
            }
          }
          if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
            return;
          removePending(entry.key);
          stagedSnapshotsRef.current.delete(entry.clientMutationId);
          return;
        }
        // A row that reached a different terminal status between the status
        // read and finalization still needs to be removed. Returning here for
        // every mismatch leaves the row in the durable store forever and the
        // team-QA barrier never sees the pending count reach zero.
        if (
          durable.status !== expectedDurableStatus &&
          !isTerminalOutboxStatus(durable.status)
        )
          return;
        if (
          durable.status !== expectedDurableStatus &&
          isTerminalOutboxStatus(durable.status)
        ) {
          settlement = durable.status;
        }
        let outcomeRecorded = true;
        if (!claimed) {
          try {
            await recordSettledOutcome(durable, settlement, generation);
          } catch (error) {
            outcomeRecorded = false;
            console.error("Could not record a settled mail operation.", error);
          }
        }
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
          return;
        if (outcomeRecorded) {
          await removeEntry(durable, generation);
          if (settlement === "failed")
            rememberFailedRestore(durable, generation);
        }
      });
    },
    [
      cacheStorage,
      isCurrentScope,
      recordSettledOutcome,
      rememberFailedRestore,
      removeEntry,
      removePending,
    ],
  );

  // Local optimistic rebase runs synchronously in the transport callback so a
  // newer action staged behind an older terminal one sees the rebased base, and
  // so the durable metadata read never holds the caller's submission lock.
  const rebaseMutationState = useCallback(
    (
      context: MutationContext,
      status: "completed" | "failed" | "cancelled" | "rejected",
    ) => {
      for (const snapshot of context.snapshots) {
        queryClient.setQueryData(snapshot.key, snapshot.data);
      }
      stagedSnapshotsRef.current.delete(context.entry.clientMutationId);
      const dropsRolledBackOverlay = status !== "completed";
      if (dropsRolledBackOverlay)
        setRolledBackMutationIds(
          (current) => new Set([...current, context.entry.clientMutationId]),
        );
      else
        applyOptimistic(
          context.entry,
          captureSnapshots(context.entry.accountKey),
        );
      for (const entry of pendingEntriesRef.current) {
        if (
          entry.clientMutationId === context.entry.clientMutationId ||
          isTerminalOutboxStatus(entry.status) ||
          entry.scopeKey !== context.entry.scopeKey ||
          entry.accountKey !== context.entry.accountKey ||
          entry.connectionId !== connectionIdRef.current
        )
          continue;
        const before = captureSnapshots(context.entry.accountKey);
        stagedSnapshotsRef.current.set(entry.clientMutationId, before);
        applyOptimistic(entry, before);
      }
    },
    [applyOptimistic, captureSnapshots, queryClient],
  );

  const reconcileRollback = useCallback(
    async (
      context: MutationContext,
      status: "completed" | "failed" | "cancelled" | "rejected" = "failed",
    ) => {
      if (
        !isCurrentScope(
          context.entry.scopeKey,
          context.entry.accountKey,
          context.generation,
        )
      ) {
        return;
      }
      const claimed =
        (await onSettledRef.current?.(context.entry, status)) === true;
      if (
        !isCurrentScope(
          context.entry.scopeKey,
          context.entry.accountKey,
          context.generation,
        )
      )
        return;
      await finalizeTerminalRow(
        context.entry,
        status,
        status === "rejected" ? "cancelled" : status,
        context.generation,
        claimed,
      );
      if (
        !isCurrentScope(
          context.entry.scopeKey,
          context.entry.accountKey,
          context.generation,
        )
      )
        return;
      await queryClient.invalidateQueries({
        predicate: (query) =>
          isGmailOutboxQueryKey(query, {
            accountKey: context.entry.accountKey,
            queryKeyScope: stableQueryKeyScope,
          }),
      });
    },
    [finalizeTerminalRow, isCurrentScope, queryClient, stableQueryKeyScope],
  );

  // Terminal reconciliation is queued from transport callbacks and dispatched
  // after the caller's submission lock is released. Jobs are scoped by
  // generation + mutation so one caller never awaits another's metadata.
  const queueReconciliation = useCallback(
    (key: string, job: () => Promise<void>) => {
      const jobs = reconciliationJobsRef.current.get(key) ?? [];
      jobs.push(job);
      reconciliationJobsRef.current.set(key, jobs);
    },
    [],
  );
  const runReconciliationJobs = useCallback(
    async (jobs: Array<() => Promise<void>>) => {
      if (!jobs.length) return;
      const results = await Promise.allSettled(jobs.map((job) => job()));
      const failures = results
        .filter(
          (result): result is PromiseRejectedResult =>
            result.status === "rejected",
        )
        .map((result) => result.reason);
      if (failures.length === 1) throw failures[0];
      if (failures.length)
        throw new AggregateError(
          failures,
          "Could not reconcile all mail operations.",
        );
    },
    [],
  );
  const runBackgroundReconciliationJobs = useCallback(() => {
    for (const [key, jobs] of reconciliationJobsRef.current) {
      // A flush may submit a row staged by an active enqueue. Its originating
      // caller still owns that operation's reconciliation result.
      if (activeEnqueueKeysRef.current.has(key)) continue;
      reconciliationJobsRef.current.delete(key);
      void runReconciliationJobs(jobs).catch((error) => {
        console.error("Could not reconcile queued mail operations.", error);
      });
    }
  }, [runReconciliationJobs]);
  const runTargetReconciliationJobs = useCallback(
    async (generation: number, clientMutationId: string) => {
      const targetKey = `${generation}:${clientMutationId}`;
      const jobs = reconciliationJobsRef.current.get(targetKey) ?? [];
      reconciliationJobsRef.current.delete(targetKey);
      runBackgroundReconciliationJobs();
      await runReconciliationJobs(jobs);
    },
    [runBackgroundReconciliationJobs, runReconciliationJobs],
  );

  // Persist a lifecycle change only onto the exact durable row. Never create
  // or resurrect a row from stale hook memory.
  const updateExistingRowStatus = useCallback(
    async (
      entry: MailOutboxEntry,
      status: MailOutboxEntryStatus,
      generation: number,
    ) => {
      const signature = activeScopeSignatureRef.current;
      if (!signature) return;
      await withMailOperationLock("submit", signature, async () => {
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
          return;
        const rows = await cacheStorage.list(entry.scopeKey, entry.accountKey);
        if (!isCurrentScope(entry.scopeKey, entry.accountKey, generation))
          return;
        const durable = rows.find(
          (row) =>
            row.key === entry.key &&
            row.connectionId === connectionIdRef.current,
        );
        if (!durable) return;
        // Never downgrade a terminal durable lifecycle (scheduled/send-uncertain
        // callbacks must not overwrite completed/failed/cancelled).
        if (isTerminalOutboxStatus(durable.status)) return;
        if (durable.status !== status) {
          await persistEntry({ ...durable, status }, generation);
        }
      });
    },
    [cacheStorage, isCurrentScope, persistEntry],
  );

  const prepareMutation = useCallback(
    async (input: EnqueueGmailOutboxInput): Promise<MutationContext> => {
      const stagedOperation = localOperationsRef.current.get(
        input.clientMutationId,
      );
      const localOperation: MailOutboxOperation | null =
        stagedOperation?.operation ??
        (input.operation.type === "send" ? null : input.operation);
      if (!localOperation) {
        throw new Error("The local send payload is unavailable.");
      }
      const context = await stageLocalOperation(
        input,
        localOperation,
        "submitting",
        stagedOperation?.generation,
      );
      return {
        ...context,
        snapshots: stagedSnapshotsRef.current.get(input.clientMutationId) ?? [],
      };
    },
    [stageLocalOperation],
  );

  const applyServerStatuses = useCallback(
    async (statuses: readonly GmailOutboxStatusItem[]) => {
      const generation = scopeGenerationRef.current;
      const failures: unknown[] = [];
      const orderByMutationId = new Map(
        pendingEntriesRef.current.map((entry) => [
          entry.clientMutationId,
          entry,
        ]),
      );
      const orderedStatuses = [...statuses].sort((a, b) => {
        const entryA = orderByMutationId.get(a.clientMutationId);
        const entryB = orderByMutationId.get(b.clientMutationId);
        if (entryA && entryB) return compareOutboxEntries(entryA, entryB);
        if (entryA) return -1;
        if (entryB) return 1;
        return 0;
      });
      for (const status of orderedStatuses) {
        const scope = activeScopeRef.current;
        if (
          !scope ||
          !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
        ) {
          return;
        }
        noteHeldCode(
          status.clientMutationId,
          isTerminalOutboxStatus(status.status) ? null : status.lastErrorCode,
        );
        const pendingEntry = pendingEntriesRef.current.find(
          (candidate) =>
            candidate.clientMutationId === status.clientMutationId &&
            candidate.scopeKey === scope.scopeKey &&
            candidate.accountKey === scope.accountKey &&
            candidate.connectionId === connectionIdRef.current,
        );
        if (!pendingEntry) continue;
        const signature = activeScopeSignatureRef.current;
        if (!signature) continue;

        const actorIsCurrent = () =>
          isCurrentScope(
            pendingEntry.scopeKey,
            pendingEntry.accountKey,
            generation,
          );

        // Phase 1 (short submission lock): exact durable reread and lifecycle
        // persistence only. No provider reads, settlement or refetch here.
        let descriptor: StatusDescriptor | null = null;
        try {
          descriptor = await withMailOperationLock(
            "submit",
            signature,
            async (): Promise<StatusDescriptor | null> => {
              if (!actorIsCurrent()) return null;
              const durableRows = await cacheStorage.list(
                pendingEntry.scopeKey,
                pendingEntry.accountKey,
              );
              if (!actorIsCurrent()) return null;
              const durable = durableRows.find(
                (row) =>
                  row.key === pendingEntry.key &&
                  row.connectionId === connectionIdRef.current,
              );
              // Another actor finalized this row. Never recreate it from
              // stale hook memory; only prune the local overlay later.
              if (!durable)
                return {
                  entry: pendingEntry,
                  settlement: null,
                  scheduled: false,
                  pruned: true,
                };
              const storedTerminal = isTerminalOutboxStatus(durable.status)
                ? durable.status
                : null;
              // A persisted terminal lifecycle outranks any incoming status.
              const observedTerminal =
                storedTerminal ??
                (isTerminalOutboxStatus(status.status) ? status.status : null);
              if (observedTerminal) {
                reconciledSchedulesRef.current.delete(durable.clientMutationId);
                if (durable.status !== observedTerminal) {
                  await persistEntry(
                    { ...durable, status: observedTerminal },
                    generation,
                  );
                }
                if (!actorIsCurrent()) return null;
                return {
                  entry: { ...durable, status: observedTerminal },
                  settlement: observedTerminal,
                  scheduled: false,
                  pruned: false,
                };
              }
              if (
                status.status === "scheduled" &&
                durable.operation.type === "snooze" &&
                !reconciledSchedulesRef.current.has(durable.clientMutationId)
              )
                return {
                  entry: durable,
                  settlement: null,
                  scheduled: true,
                  pruned: false,
                };
              let nextStatus: MailOutboxEntryStatus;
              if (status.status === "not_found") {
                nextStatus =
                  durable.operation.type === "send" &&
                  durable.status !== "staged" &&
                  durable.status !== "submitting"
                    ? "uncertain"
                    : "staged";
              } else {
                nextStatus = status.status;
              }
              if (
                durable.status === "uncertain" &&
                (durable.operation.type === "send" ||
                  status.status === "not_found")
              ) {
                nextStatus = "uncertain";
              }
              if (durable.status !== nextStatus) {
                await persistEntry(
                  { ...durable, status: nextStatus },
                  generation,
                );
              }
              if (!actorIsCurrent()) return null;
              return {
                entry: { ...durable, status: nextStatus },
                settlement: null,
                scheduled: false,
                pruned: false,
              };
            },
          );
        } catch (error) {
          failures.push(error);
          continue;
        }
        if (!descriptor || !actorIsCurrent()) return;
        const descriptorEntry = descriptor.entry;
        const descriptorSettlement = descriptor.settlement;

        const invalidate = () =>
          queryClient.invalidateQueries({
            predicate: (query) =>
              isGmailOutboxQueryKey(query, {
                accountKey: pendingEntry.accountKey,
                queryKeyScope: stableQueryKeyScope,
              }),
          });

        if (descriptor.pruned) {
          removePending(pendingEntry.key);
          stagedSnapshotsRef.current.delete(pendingEntry.clientMutationId);
          if (!actorIsCurrent()) return;
          await invalidate();
          continue;
        }

        if (descriptor.scheduled) {
          // Phase 2a (unlocked): scheduled reminder reconciliation.
          try {
            await onScheduledRef.current?.(descriptorEntry);
            if (!actorIsCurrent()) return;
            // Short locked lifecycle persist after the unlocked provider work.
            await updateExistingRowStatus(
              descriptorEntry,
              "scheduled",
              generation,
            );
            if (!actorIsCurrent()) return;
            await queryClient.invalidateQueries(
              {
                predicate: (query) =>
                  isGmailOutboxQueryKey(query, {
                    accountKey: pendingEntry.accountKey,
                    queryKeyScope: stableQueryKeyScope,
                  }),
              },
              { throwOnError: true },
            );
            if (!actorIsCurrent()) return;
            reconciledSchedulesRef.current.add(
              descriptorEntry.clientMutationId,
            );
          } catch (error) {
            console.error("Could not reconcile the scheduled reminder.", error);
          }
          continue;
        }

        if (!descriptorSettlement) {
          if (!actorIsCurrent()) return;
          await invalidate();
          continue;
        }

        // Phase 2b (unlocked): authoritative settlement / Undo reconciliation.
        let claimed = false;
        try {
          claimed =
            (await onSettledRef.current?.(
              descriptorEntry,
              descriptorSettlement,
            )) === true;
        } catch (error) {
          failures.push(error);
          // Leave the terminal durable row for a later verification retry.
          continue;
        }
        if (!actorIsCurrent()) return;

        // Phase 3 (short submission lock): idempotent finalization via the
        // shared safe finalizer (same rule as the immediate-ACK path).
        try {
          await finalizeTerminalRow(
            descriptorEntry,
            descriptorSettlement,
            descriptorSettlement === "rejected"
              ? "cancelled"
              : descriptorSettlement,
            generation,
            claimed,
          );
        } catch (error) {
          failures.push(error);
        }
        if (!actorIsCurrent()) return;
        await invalidate();
      }
      if (failures.length === 1) throw failures[0];
      if (failures.length)
        throw new AggregateError(
          failures,
          "Could not reconcile all mail operations.",
        );
    },
    [
      cacheStorage,
      finalizeTerminalRow,
      isCurrentScope,
      noteHeldCode,
      persistEntry,
      queryClient,
      removePending,
      stableQueryKeyScope,
      updateExistingRowStatus,
    ],
  );

  const enqueueMutation = useActionMutation<
    EnqueueGmailOutboxResult,
    EnqueueGmailOutboxInput
  >("enqueue-gmail-outbox", {
    skipActionQueryInvalidation: true,
    onMutate: prepareMutation,
    onSuccess: async (result, _input, context) => {
      if (!isMutationContext(context)) return;
      context.requestSucceeded = true;
      if (
        !isCurrentScope(
          context.entry.scopeKey,
          context.entry.accountKey,
          context.generation,
        )
      ) {
        return;
      }
      if (
        result.status === "failed" ||
        result.status === "cancelled" ||
        result.status === "completed"
      ) {
        const terminalStatus = result.status;
        try {
          if (
            !(await persistEntry(
              { ...context.entry, status: terminalStatus },
              context.generation,
            ))
          )
            return;
        } catch (error) {
          throw new MailOutboxReconciliationError(error);
        }
        rebaseMutationState(context, terminalStatus);
        // Reconciliation runs after the caller releases the submission lock.
        queueReconciliation(
          `${context.generation}:${context.entry.clientMutationId}`,
          () => reconcileRollback(context, terminalStatus),
        );
        return;
      }
      noteHeldCode(
        context.entry.clientMutationId,
        result.retrying ? result.errorCode : null,
      );
      if (result.retrying && result.nextAttemptAt !== undefined) {
        const at = Number(result.nextAttemptAt);
        scheduleForegroundRetryRef.current?.(
          context.entry.clientMutationId,
          Number.isFinite(at) ? at : Date.now() + 5_000,
          context.generation,
        );
      }
      try {
        await persistEntry(
          {
            ...context.entry,
            status:
              result.status === "scheduled" &&
              context.entry.operation.type === "snooze"
                ? "queued"
                : result.status,
          },
          context.generation,
        );
      } catch (error) {
        throw new MailOutboxReconciliationError(error);
      }
    },
    onError: async (error, _input, context) => {
      if (!isMutationContext(context)) return;
      if (context.requestSucceeded) return;
      if (
        !isCurrentScope(
          context.entry.scopeKey,
          context.entry.accountKey,
          context.generation,
        )
      ) {
        return;
      }
      const holdCode = writeHoldRefusal(error, context.entry.operation);
      if (holdCode) noteHeldCode(context.entry.clientMutationId, holdCode);
      if (holdCode || isNetworkFailure(error)) {
        await persistEntry(
          { ...context.entry, status: "staged" },
          context.generation,
        );
        return;
      }
      const failure = error as { status?: unknown } | null;
      const status =
        typeof failure?.status === "number" ? failure.status : undefined;
      const toggle =
        context.entry.operation.type === "set-starred" ||
        context.entry.operation.type === "set-unread";
      if (
        (status !== undefined &&
          status >= 400 &&
          status < 500 &&
          status !== 408 &&
          status !== 429) ||
        (status === 500 && context.entry.operation.type !== "send") ||
        (toggle && (status === undefined || status >= 500))
      ) {
        if (
          !(await persistEntry(
            { ...context.entry, status: "cancelled" },
            context.generation,
          ))
        )
          return;
        rebaseMutationState(context, "rejected");
        queueReconciliation(
          `${context.generation}:${context.entry.clientMutationId}`,
          () => reconcileRollback(context, "rejected"),
        );
      } else {
        if (
          !(await persistEntry(
            { ...context.entry, status: "uncertain" },
            context.generation,
          ))
        )
          return;
        queueReconciliation(
          `${context.generation}:${context.entry.clientMutationId}`,
          async () => {
            if (
              !isCurrentScope(
                context.entry.scopeKey,
                context.entry.accountKey,
                context.generation,
              )
            )
              return;
            await onSettledRef.current?.(context.entry, "uncertain");
          },
        );
      }
    },
  });
  const enqueueMutationRef = useRef(enqueueMutation.mutateAsync);
  enqueueMutationRef.current = enqueueMutation.mutateAsync;

  const statusMutation = useActionMutation<
    GmailOutboxStatusResult,
    GmailOutboxStatusInput
  >("get-gmail-outbox-status", {
    interactive: false,
    skipActionQueryInvalidation: true,
  });
  const statusMutationRef = useRef(statusMutation.mutateAsync);
  statusMutationRef.current = statusMutation.mutateAsync;

  const flushMutation = useActionMutation<
    FlushGmailOutboxResult,
    FlushGmailOutboxInput
  >("flush-gmail-outbox", {
    interactive: false,
    skipActionQueryInvalidation: true,
  });
  const flushMutationRef = useRef(flushMutation.mutateAsync);
  flushMutationRef.current = flushMutation.mutateAsync;

  // The timer-driven retry of a change Gmail has not confirmed is the person's
  // own change, so it runs as a foreground call. The background flush above is
  // refused while Gmail is in foreground-only pause.
  const foregroundFlushMutation = useActionMutation<
    FlushGmailOutboxResult,
    FlushGmailOutboxInput
  >("flush-gmail-outbox", {
    interactive: true,
    skipActionQueryInvalidation: true,
  });
  const foregroundFlushMutationRef = useRef(
    foregroundFlushMutation.mutateAsync,
  );
  foregroundFlushMutationRef.current = foregroundFlushMutation.mutateAsync;
  const retryTimersRef = useRef(new Map<string, number>());
  const retryWaitingVisibleRef = useRef(new Set<string>());
  const blockedRetryCountsRef = useRef(new Map<string, number>());
  const scheduleBlockedRetryRef = useRef<
    | ((
        result: FlushGmailOutboxResult,
        requestedIds: readonly string[],
        generation: number,
      ) => void)
    | null
  >(null);

  const enqueueOne = useCallback(
    async (
      account: string,
      operation: MailOutboxOperation,
      clientMutationId: string,
      generation: number,
      expectedConnectionId: string,
    ) => {
      if (!canWriteRef.current) throw gmailWriteScopeRequiredError();
      const scope = activeScopeRef.current;
      const accountKey = createMailSearchAccountKey("gmail", account);
      if (
        !scope ||
        !accountKey ||
        expectedConnectionId !== connectionIdRef.current ||
        !isCurrentScope(scope.scopeKey, accountKey, generation)
      ) {
        throw new Error("Mail account changed while queuing.");
      }
      localOperationsRef.current.set(clientMutationId, {
        operation,
        generation,
      });
      try {
        return await enqueueMutationRef.current({
          accountEmail: account,
          clientMutationId,
          expectedConnectionId,
          operation: queueOperation(operation),
        });
      } finally {
        localOperationsRef.current.delete(clientMutationId);
      }
    },
    [isCurrentScope],
  );

  const stageOffline = useCallback(
    async (
      account: string,
      operation: MailOutboxOperation,
      clientMutationId: string,
      generation: number,
      expectedConnectionId: string,
      intentCreatedAt: number,
    ) => {
      const scope = activeScopeRef.current;
      const accountKey = createMailSearchAccountKey("gmail", account);
      if (
        !scope ||
        !accountKey ||
        expectedConnectionId !== connectionIdRef.current ||
        !isCurrentScope(scope.scopeKey, accountKey, generation)
      ) {
        throw new Error("Mail account changed while queuing.");
      }
      const context = await stageLocalOperation(
        {
          accountEmail: account,
          clientMutationId,
          expectedConnectionId,
          operation: queueOperation(operation),
        },
        operation,
        "staged",
        generation,
        intentCreatedAt,
      );
      stagedSnapshotsRef.current.set(clientMutationId, context.snapshots);
      return {
        status: context.entry.status,
        clientMutationId,
      };
    },
    [isCurrentScope, stageLocalOperation],
  );

  const withStageLock = useCallback(
    <T>(scope: string, work: () => Promise<T>) =>
      withMailOperationLock("stage", scope, work),
    [],
  );
  const withSubmissionLock = useCallback(
    <T>(scope: string, work: () => Promise<T>) =>
      withMailOperationLock("submit", scope, work),
    [],
  );
  const drainStaged = useCallback(
    async (
      scope: { scopeKey: string; accountKey: string },
      generation: number,
      targetId?: string,
    ) => {
      const entries = (
        await cacheStorage.list(scope.scopeKey, scope.accountKey)
      ).sort(compareOutboxEntries);
      for (const entry of entries) {
        if (
          !canWriteRef.current ||
          !isOnline() ||
          !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
        )
          return;
        if (
          !entry.connectionId ||
          entry.connectionId !== connectionIdRef.current
        )
          continue;
        if (entry.status === "uncertain" || entry.status === "submitting") {
          // An uncertain row means the previous submit's outcome is unknown,
          // not that its thread must stay frozen. Every label/archive/folder
          // operation here is idempotent (adding TRASH twice, or removing
          // INBOX twice, is a no-op), and an uncertain row has already reached
          // the server — it either landed or did not — so a later operation on
          // the same thread is safe to send and its newer intent should win.
          // Blocking these threads permanently is what produced "Trash did not
          // trash": one timed-out Trash left an uncertain row, every later
          // sweep's Trash was silently skipped (drainStaged returned without
          // enqueuing), the optimistic row disappeared, and Gmail never
          // received the modify. Sends carry no threadIds and are excluded
          // from the outbox operation union, so they are never blocked here.
          if (entry.clientMutationId === targetId) return;
          continue;
        }
        if (entry.status !== "staged") {
          if (entry.clientMutationId === targetId) return;
          continue;
        }
        try {
          const result = await enqueueOne(
            entry.accountEmail,
            entry.operation,
            entry.clientMutationId,
            generation,
            entry.connectionId,
          );
          if (entry.clientMutationId === targetId) return result;
        } catch (error) {
          if (entry.clientMutationId === targetId) throw error;
          // A failed attempt leaves its row staged/uncertain so a later flush
          // retries it. Do not add its threads to this pass's blocked set: the
          // next row in the same pass is a separate user intent on an
          // idempotent operation (label, archive, folder), and blocking it here
          // is the same "Trash did not trash" failure as the uncertain branch
          // above. The row itself stays for the retry.
        }
      }
    },
    [cacheStorage, enqueueOne, isCurrentScope, isOnline],
  );
  const flushPending = useCallback(async () => {
    const signature = activeScopeSignatureRef.current;
    if (!signature) return;
    try {
      const followUp = await withSubmissionLock(signature, async () => {
        const scope = activeScopeRef.current;
        if (
          activeScopeSignatureRef.current !== signature ||
          !active ||
          !canWriteRef.current ||
          !scope ||
          !scopeLoadedRef.current ||
          storageFailed ||
          !isOnline() ||
          flushingRef.current
        )
          return;
        const generation = scopeGenerationRef.current;
        const token = Symbol();
        flushingRef.current = token;
        try {
          await drainStaged(scope, generation);
        } finally {
          if (flushingRef.current === token) flushingRef.current = null;
        }

        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        const pending = pendingFlushRef.current;
        if (!pending) return;
        pendingFlushRef.current = null;
        return { scope, generation, pending };
      });
      // Applying server results takes the same submission lock. Release it
      // before sending a flush that arrived while staging was in progress.
      if (!followUp) return;
      const { scope, generation, pending } = followUp;
      if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation)) return;
      const nextIds = pending.all ? undefined : [...pending.ids];
      if (nextIds === undefined || nextIds.length > 0)
        await flushServerOutboxRef.current?.(nextIds);
    } finally {
      runBackgroundReconciliationJobs();
    }
  }, [
    active,
    drainStaged,
    isCurrentScope,
    isOnline,
    runBackgroundReconciliationJobs,
    storageFailed,
    withSubmissionLock,
  ]);

  const flushServerOutbox = useCallback(
    async (onlyIds?: readonly string[]) => {
      const scope = activeScopeRef.current;
      if (
        !active ||
        !canWriteRef.current ||
        !scope ||
        !scopeLoadedRef.current ||
        storageFailed ||
        !isOnline() ||
        !hasPageBeenActive()
      ) {
        return;
      }
      if (flushingRef.current) {
        // Another flush is already talking to the server. Do not drop this
        // request — remember its operations and run one more pass when the
        // in-flight one finishes, so a burst's later archives are not stranded
        // queued server-side.
        const pending = pendingFlushRef.current ?? {
          all: false,
          ids: new Set<string>(),
        };
        if (onlyIds === undefined) pending.all = true;
        else for (const id of onlyIds) pending.ids.add(id);
        pendingFlushRef.current = pending;
        return;
      }
      const generation = scopeGenerationRef.current;
      const token = Symbol();
      flushingRef.current = token;
      try {
        const entries = (
          await cacheStorage.list(scope.scopeKey, scope.accountKey)
        ).sort(compareOutboxEntries);
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        if (!hasCurrentWritePermission()) return;
        // Scope the server flush to durable local operations for the active
        // viewer/account/connection. Omitting `clientMutationIds` lets the
        // server process account-wide rows this tab never created, so the
        // request always carries the selected ids. A foreground caller narrows
        // the set to the exact operations it just enqueued; background sync
        // defaults to the local ids the server can act on now.
        const scopedEntries = entries.filter(
          (entry) =>
            entry.scopeKey === scope.scopeKey &&
            entry.accountKey === scope.accountKey &&
            entry.connectionId === connectionIdRef.current &&
            (onlyIds === undefined || onlyIds.includes(entry.clientMutationId)),
        );
        // Foreground callers name the exact operations they just enqueued and
        // stay in intent order. The background default orders its bounded id
        // budget by `serverFlushRank` and drops rows the server cannot act on
        // now, keeping intent order inside each partition. Reading the clock
        // once keeps a row's tier stable across the filters.
        const nowForSelection = Date.now();
        const orderedEntries =
          onlyIds === undefined
            ? [0, 1, 2].flatMap((rank) =>
                scopedEntries.filter(
                  (entry) => serverFlushRank(entry, nowForSelection) === rank,
                ),
              )
            : scopedEntries;
        const boundedEntries = orderedEntries.slice(0, MAX_FLUSH_MUTATION_IDS);
        const clientMutationIds = boundedEntries.map(
          (entry) => entry.clientMutationId,
        );
        if (clientMutationIds.length === 0) return;
        const boundedSendEntries = boundedEntries
          .filter(
            (entry) =>
              entry.operation.type === "send" &&
              (entry.status === "queued" ||
                entry.status === "processing" ||
                entry.status === "scheduled"),
          )
          .slice(0, MAX_SEND_OPERATIONS_PER_FLUSH);

        const clientSendMutationIds = boundedSendEntries.map(
          (entry) => entry.clientMutationId,
        );
        const clientSendOperations = boundedSendEntries.map((entry) => ({
          clientMutationId: entry.clientMutationId,
          operation: entry.operation as GmailSendOperation,
        }));
        try {
          if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation)) {
            return;
          }
          const flush =
            onlyIds !== undefined
              ? foregroundFlushMutationRef.current
              : flushMutationRef.current;
          const result = await flush({
            accountEmail: scope.accountEmail,
            clientMutationIds,
            ...(clientSendMutationIds.length ? { clientSendMutationIds } : {}),
            ...(clientSendOperations.length ? { clientSendOperations } : {}),
          });
          if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation)) {
            return;
          }
          // Release the flush token now that the provider transport is done, so a
          // newer tab can flush while authoritative verification is still held.
          if (flushingRef.current === token) flushingRef.current = null;
          await applyServerStatuses(
            result.results.map((item) => ({
              clientMutationId: item.clientMutationId,
              status: item.status === "retrying" ? "processing" : item.status,
              attemptCount: 0,
              nextAttemptAt: item.nextAttemptAt,
              lastErrorCode: item.errorCode,
            })),
          ).catch((error) => {
            console.error("Could not reconcile queued mail operations.", error);
          });
          if (onlyIds !== undefined) {
            scheduleBlockedRetryRef.current?.(
              result,
              boundedEntries
                .filter((entry) => entry.operation.type !== "send")
                .map((entry) => entry.clientMutationId),
              generation,
            );
            for (const item of result.results) {
              if (item.status === "retrying") {
                const next = Number(item.nextAttemptAt);
                scheduleForegroundRetryRef.current?.(
                  item.clientMutationId,
                  Number.isFinite(next) ? next : Date.now() + 30_000,
                  generation,
                );
              }
            }
          }
        } catch (error) {
          if (isGmailWriteScopeRequired(error)) {
            return;
          }
          if (flushingRef.current === token) flushingRef.current = null;
          const code = actionErrorCode(error);
          for (const entry of boundedEntries) {
            if (code) noteHeldCode(entry.clientMutationId, code);
            if (entry.operation.type !== "send") {
              scheduleForegroundRetryRef.current?.(
                entry.clientMutationId,
                Date.now() + 15_000,
                generation,
              );
            }
          }
          for (const entry of boundedSendEntries) {
            await updateExistingRowStatus(entry, "uncertain", generation);
          }
          console.error("Could not process queued mail operations.", error);
        }
      } finally {
        if (flushingRef.current === token) flushingRef.current = null;
      }
      // Run the coalesced follow-up outside the token, so it can take a fresh
      // flush. Clearing first means a further request during the follow-up
      // queues another pass rather than being lost.
      const pending = pendingFlushRef.current;
      if (pending) {
        pendingFlushRef.current = null;
        const nextIds = pending.all ? undefined : [...pending.ids];
        if (nextIds === undefined || nextIds.length > 0)
          await flushServerOutboxRef.current?.(nextIds);
      }
    },
    [
      active,
      applyServerStatuses,
      cacheStorage,
      hasCurrentWritePermission,
      isCurrentScope,
      isOnline,
      storageFailed,
      updateExistingRowStatus,
    ],
  );
  flushServerOutboxRef.current = flushServerOutbox;

  const scheduleForegroundRetry = useCallback(
    (clientMutationId: string, at: number, generation: number) => {
      const timers = retryTimersRef.current;
      const existing = timers.get(clientMutationId);
      if (existing !== undefined) window.clearTimeout(existing);
      const run = async () => {
        timers.delete(clientMutationId);
        const scope = activeScopeRef.current;
        if (
          !scope ||
          generation !== scopeGenerationRef.current ||
          !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
        ) {
          retryWaitingVisibleRef.current.delete(clientMutationId);
          return;
        }
        if (isSurfaceHidden() || !isOnline() || !hasPageBeenActive()) {
          retryWaitingVisibleRef.current.add(clientMutationId);
          return;
        }
        retryWaitingVisibleRef.current.delete(clientMutationId);
        try {
          const result = await foregroundFlushMutationRef.current({
            accountEmail: scope.accountEmail,
            clientMutationIds: [clientMutationId],
          });
          if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
            return;
          await applyServerStatuses(
            result.results.map((item) => ({
              clientMutationId: item.clientMutationId,
              status: item.status === "retrying" ? "processing" : item.status,
              attemptCount: 0,
              nextAttemptAt: item.nextAttemptAt,
              lastErrorCode: item.errorCode,
            })),
          );
          scheduleBlockedRetryRef.current?.(
            result,
            [clientMutationId],
            generation,
          );
          for (const item of result.results) {
            if (
              item.clientMutationId === clientMutationId &&
              item.status === "retrying"
            ) {
              const next = Number(item.nextAttemptAt);
              scheduleForegroundRetryRef.current?.(
                clientMutationId,
                Number.isFinite(next) ? next : Date.now() + 30_000,
                generation,
              );
            }
          }
        } catch (error) {
          // The row stays queued server-side; the periodic sync and the next
          // visibility return will try again. Never drop the person's change.
          console.error("Could not retry the queued mail operation.", error);
          retryWaitingVisibleRef.current.add(clientMutationId);
        }
      };
      timers.set(
        clientMutationId,
        window.setTimeout(() => void run(), Math.max(0, at - Date.now()) + 250),
      );
    },
    [applyServerStatuses, isCurrentScope, isOnline],
  );
  scheduleForegroundRetryRef.current = scheduleForegroundRetry;

  const scheduleBlockedRetry = useCallback(
    (
      result: FlushGmailOutboxResult,
      requestedIds: readonly string[],
      generation: number,
    ) => {
      const counts = blockedRetryCountsRef.current;
      // A requested row the server returned in neither `results` nor `blocked`
      // is one it did not touch (another request holds it `processing`); it is
      // not done, so it retries like a blocked one.
      const answeredIds = new Set(
        result.results.map((item) => item.clientMutationId),
      );
      const blockedIds = new Set(
        (result.blocked ?? []).map((item) => item.clientMutationId),
      );
      for (const id of requestedIds) {
        if (answeredIds.has(id) && !blockedIds.has(id)) {
          counts.delete(id);
          continue;
        }
        const attempt = counts.get(id) ?? 0;
        if (attempt >= MAX_BLOCKED_FLUSH_RETRIES) {
          counts.delete(id);
          const entry = pendingEntriesRef.current.find(
            (candidate) =>
              candidate.clientMutationId === id &&
              !isTerminalOutboxStatus(candidate.status) &&
              candidate.operation.type !== "send",
          );
          if (entry) {
            const context: MutationContext = {
              entry,
              generation,
              snapshots: stagedSnapshotsRef.current.get(id) ?? [],
            };
            void (async () => {
              try {
                if (
                  !(await persistEntry(
                    { ...entry, status: "failed" },
                    generation,
                  ))
                )
                  return;
                rebaseMutationState(context, "failed");
                await reconcileRollback(context, "failed");
              } catch (error) {
                console.error("Could not settle a blocked mail write.", error);
                counts.set(id, attempt);
              }
            })();
          }
          continue;
        }
        counts.set(id, attempt + 1);
        scheduleForegroundRetryRef.current?.(
          id,
          Date.now() + computeBlockedFlushRetryDelayMs(attempt),
          generation,
        );
      }
    },
    [persistEntry, reconcileRollback, rebaseMutationState],
  );
  scheduleBlockedRetryRef.current = scheduleBlockedRetry;

  useEffect(() => {
    const timers = retryTimersRef.current;
    const waiting = retryWaitingVisibleRef.current;
    const onVisible = () => {
      if (isSurfaceHidden()) return;
      for (const id of [...waiting]) {
        scheduleForegroundRetryRef.current?.(
          id,
          Date.now(),
          scopeGenerationRef.current,
        );
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const refreshServerStatuses = useCallback(
    async (onlyIds?: readonly string[]) => {
      const scope = activeScopeRef.current;
      const expectedConnectionId = connectionIdRef.current;
      if (
        !active ||
        !scope ||
        !expectedConnectionId ||
        !scopeLoadedRef.current ||
        storageFailed ||
        !isOnline()
      ) {
        return;
      }
      const generation = scopeGenerationRef.current;
      await deliverSettledOutcomes(scope, generation);
      if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation)) return;
      const localAtRead = pendingEntriesRef.current;
      const entries = await cacheStorage.list(scope.scopeKey, scope.accountKey);
      if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation)) return;
      const knownKeys = new Set(
        [...localAtRead, ...pendingEntriesRef.current].map(
          (entry) => entry.key,
        ),
      );
      for (const entry of entries) {
        if (
          entry.connectionId === expectedConnectionId &&
          entry.operation.type !== "send" &&
          !knownKeys.has(entry.key)
        )
          updatePending(entry);
      }
      const persistedKeys = new Set(entries.map((entry) => entry.key));
      const removedElsewhere = localAtRead.filter(
        (entry) =>
          entry.scopeKey === scope.scopeKey &&
          entry.accountKey === scope.accountKey &&
          entry.connectionId === expectedConnectionId &&
          !persistedKeys.has(entry.key) &&
          pendingEntriesRef.current.includes(entry),
      );
      if (removedElsewhere.length) {
        for (const entry of removedElsewhere) {
          removePending(entry.key);
          stagedSnapshotsRef.current.delete(entry.clientMutationId);
        }
        await queryClient.invalidateQueries(
          {
            predicate: (query) =>
              isGmailOutboxQueryKey(query, {
                accountKey: scope.accountKey,
                queryKeyScope: stableQueryKeyScope,
              }),
          },
          { throwOnError: true },
        );
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
      }
      const ids = entries
        .filter((entry) => entry.connectionId === connectionIdRef.current)
        .map((entry) => entry.clientMutationId)
        .filter((id) => onlyIds === undefined || onlyIds.includes(id));
      const failures: unknown[] = [];
      for (let offset = 0; offset < ids.length; offset += STATUS_BATCH_SIZE) {
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          return;
        const clientMutationIds = ids.slice(offset, offset + STATUS_BATCH_SIZE);
        if (clientMutationIds.length === 0) continue;
        try {
          const result = await statusMutationRef.current({
            accountEmail: scope.accountEmail,
            clientMutationIds,
          });
          await applyServerStatuses(result.items);
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length === 1) throw failures[0];
      if (failures.length)
        throw new AggregateError(
          failures,
          "Could not reconcile all mail operations.",
        );
    },
    [
      active,
      applyServerStatuses,
      cacheStorage,
      deliverSettledOutcomes,
      isCurrentScope,
      isOnline,
      queryClient,
      removePending,
      stableQueryKeyScope,
      storageFailed,
      updatePending,
    ],
  );

  const syncOutbox = useCallback(async () => {
    const scope = activeScopeRef.current;
    if (scope && scopeLoadedRef.current && !storageFailed) {
      try {
        await deliverSettledOutcomes(scope, scopeGenerationRef.current);
      } catch (error) {
        console.error("Could not deliver settled mail operations.", error);
      }
    }
    // Posting queued writes waits for the first interaction; until then the
    // load-time sync only reads status.
    if (hasPageBeenActive()) {
      await flushPending();
      await flushServerOutbox();
    }
    try {
      await refreshServerStatuses();
    } catch (error) {
      console.error("Could not reconcile queued mail operations.", error);
    }
  }, [
    deliverSettledOutcomes,
    flushPending,
    flushServerOutbox,
    refreshServerStatuses,
    storageFailed,
  ]);
  const syncOutboxRef = useRef(syncOutbox);
  syncOutboxRef.current = syncOutbox;

  useEffect(() => {
    const terminalSession =
      sessionStatus === "unauthenticated" || sessionStatus === "signing-out";
    const shouldClear = terminalSession || accountDisconnected;
    const previousScope = lastScopeForClearRef.current;
    const clearScopeKey =
      previousScope?.scopeKey ?? lastVerifiedViewerScopeRef.current ?? scopeKey;
    if (!shouldClear || !clearScopeKey || sampleMode) return;
    const clearAccountKey =
      !terminalSession && accountDisconnected && previousScope?.accountKey
        ? previousScope.accountKey
        : undefined;
    const clearGeneration = scopeGenerationRef.current;

    lastScopeForClearRef.current = null;
    localOperationsRef.current.clear();
    scopeEpochRef.current = null;
    replacePending([]);
    setScopeLoaded(false);
    scopeLoadedRef.current = false;
    setStorageFailed(true);
    void cacheStorage
      .markScopeForClear(clearScopeKey, clearAccountKey)
      .then(() => cacheStorage.clearScope(clearScopeKey, clearAccountKey))
      .then(() => {
        if (
          scopeGenerationRef.current === clearGeneration &&
          !activeScopeRef.current
        ) {
          setStorageFailed(false);
        }
      })
      .catch((error) => {
        console.error("Could not clear scoped local mail operations.", error);
      });
  }, [
    accountDisconnected,
    cacheStorage,
    replacePending,
    sampleMode,
    scopeKey,
    sessionStatus,
  ]);

  useEffect(() => {
    const scope = activeScope;
    const signature = activeScopeSignature;
    const generation = scopeGenerationRef.current;
    let alive = true;
    replacePending([]);
    setStorageFailed(false);
    setScopeLoaded(false);
    scopeLoadedRef.current = false;
    if (!active || !scope || !signature) {
      return () => {
        alive = false;
      };
    }

    void (async () => {
      try {
        if (await cacheStorage.requiresScopeClear(scope.scopeKey)) {
          await cacheStorage.clearScope(scope.scopeKey);
        }
        if (
          await cacheStorage.requiresScopeClear(
            scope.scopeKey,
            scope.accountKey,
          )
        ) {
          await cacheStorage.clearScope(scope.scopeKey, scope.accountKey);
        }
        const epoch = await cacheStorage.captureScopeEpoch(
          scope.scopeKey,
          scope.accountKey,
        );
        if (
          !alive ||
          !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
        ) {
          return;
        }
        scopeEpochRef.current = { signature, epoch };
        // Read, normalize, and write under the submission lock. A live
        // submission in another tab may delete a definitively rejected row;
        // serializing prevents this restore from resurrecting it.
        const restored = await withSubmissionLock(signature, async () => {
          const entries = await cacheStorage.list(
            scope.scopeKey,
            scope.accountKey,
          );
          const normalizedEntries: MailOutboxEntry[] = [];
          for (const entry of entries) {
            if (
              !alive ||
              !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
            ) {
              return null;
            }
            if (entry.connectionId !== connectionIdRef.current) continue;
            const status =
              entry.status === "submitting"
                ? "uncertain"
                : entry.status === "scheduled" &&
                    entry.operation.type === "snooze"
                  ? "queued"
                  : entry.status;
            const normalized =
              status === entry.status ? entry : { ...entry, status };
            if (normalized !== entry) {
              await cacheStorage.put(
                normalized,
                () =>
                  isCurrentScope(scope.scopeKey, scope.accountKey, generation),
                epoch,
              );
            }
            normalizedEntries.push(normalized);
          }
          return normalizedEntries;
        });
        if (!restored) return;
        if (
          !alive ||
          activeScopeSignatureRef.current !== signature ||
          !isCurrentScope(scope.scopeKey, scope.accountKey, generation)
        ) {
          return;
        }
        restored.sort(compareOutboxEntries);
        replacePending(restored);
        lastCreatedAtRef.current = Math.max(
          lastCreatedAtRef.current,
          ...restored.map((entry) => entry.createdAt),
        );
        setScopeLoaded(true);
        scopeLoadedRef.current = true;
        const snapshots = captureSnapshots(scope.accountKey);
        for (const entry of restored) applyOptimistic(entry, snapshots);
        void syncOutboxRef.current();
      } catch (error) {
        if (!alive) return;
        setStorageFailed(true);
        setScopeLoaded(false);
        scopeLoadedRef.current = false;
        console.error("Failed to read the local outbox.", error);
      }
    })();

    return () => {
      alive = false;
    };
  }, [
    active,
    activeScope,
    activeScopeSignature,
    applyOptimistic,
    cacheStorage,
    captureSnapshots,
    isOnline,
    isCurrentScope,
    replacePending,
    withSubmissionLock,
  ]);

  const hasPendingEntries = pendingEntries.length > 0;

  useEffect(() => {
    if (!active || !activeScope) return;
    const onOnline = () => void syncOutboxRef.current();
    const onVisible = () => {
      if (!isSurfaceHidden()) void syncOutboxRef.current();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    const stopActivationWait = hasPageBeenActive()
      ? undefined
      : onFirstPageActivation(() => void syncOutboxRef.current());
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
      stopActivationWait?.();
    };
  }, [active, activeScope]);

  useEffect(() => {
    if (!active || !activeScope || !hasPendingEntries) return;
    const interval = window.setInterval(() => {
      if (pendingEntriesRef.current.length === 0) return;
      void syncOutboxRef.current();
    }, OUTBOX_SYNC_INTERVAL_MS);
    return () => {
      window.clearInterval(interval);
    };
  }, [active, activeScope, hasPendingEntries]);

  useEffect(() => {
    if (!activeScope || visiblePendingEntries.length === 0) return;
    const snapshots = captureSnapshots(activeScope.accountKey);
    for (const entry of visiblePendingEntries) {
      applyOptimistic(entry, snapshots);
    }
  }, [activeScope, applyOptimistic, captureSnapshots, visiblePendingEntries]);

  // A list read that lands while a change is still on its way (staged on this
  // device, held, or queued before the server mirror moved) still holds the old
  // row. The effect above re-applies overlays only when the pending set changes,
  // so a poll, focus refetch or invalidation that landed in between replaced the
  // optimistic list with the server copy and an archived row came back. Draw the
  // in-flight changes over every fetched list page as it arrives; overlays are
  // idempotent, and manual cache writes (the overlays themselves) are skipped.
  const optimisticEntriesRef = useRef(optimisticEntries);
  optimisticEntriesRef.current = optimisticEntries;
  useEffect(() => {
    if (!activeScope) return;
    const accountKey = activeScope.accountKey;
    return queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type !== "updated" ||
        event.action.type !== "success" ||
        event.action.manual ||
        event.query.queryKey[1] !== "list-inbox-threads" ||
        !isGmailOutboxQueryKey(event.query, {
          accountKey,
          queryKeyScope: stableQueryKeyScope,
        })
      )
        return;
      const overlays = optimisticEntriesRef.current.filter(overlaysInboxList);
      if (!overlays.length) return;
      queryClient.setQueryData(
        event.query.queryKey,
        (current: InboxThreadsResult | undefined) =>
          current
            ? applyOperationsToInbox(
                overlays.reduce(
                  (page, entry) =>
                    reinsertRestoredRows(
                      page,
                      entry.operation,
                      removedRowsRef.current.get(
                        JSON.stringify(event.query.queryKey),
                      ) ?? new Map(),
                    ),
                  current,
                ),
                overlays.map((entry) => entry.operation),
              )
            : current,
      );
    });
  }, [activeScope, queryClient, stableQueryKeyScope]);

  const enqueue = useCallback(
    async (
      operation: MailOutboxOperation,
      onPrepared?: (clientMutationId: string) => void,
      onStaged?: () => void,
      clientMutationId = idFactory(),
    ) => {
      const scope = activeScopeRef.current;
      const expectedConnectionId = connectionIdRef.current;
      if (
        !active ||
        !scope ||
        !expectedConnectionId ||
        !scopeLoadedRef.current ||
        sampleMode ||
        storageFailed ||
        !isVerifiedMailViewer(sessionStatus, userId, orgId) ||
        !isValidOperation(operation)
      ) {
        throw new Error(
          "A verified connected account and valid operation are required.",
        );
      }
      if (!canWriteRef.current) throw gmailWriteScopeRequiredError();

      const generation = scopeGenerationRef.current;
      const signature = activeScopeSignatureRef.current;
      if (!signature) throw new Error("Mail account changed while queuing.");
      onPrepared?.(clientMutationId);
      const intentCreatedAt = Math.max(now(), lastCreatedAtRef.current + 1);
      lastCreatedAtRef.current = intentCreatedAt;
      const reconciliationKey = `${generation}:${clientMutationId}`;
      activeEnqueueKeysRef.current.add(reconciliationKey);
      const provisionalKey = JSON.stringify([
        scope.scopeKey,
        scope.accountKey,
        clientMutationId,
      ]);
      if (operation.type !== "send") {
        setProvisional([
          ...provisionalEntriesRef.current,
          {
            accountEmail: scope.accountEmail,
            connectionId: expectedConnectionId,
            clientMutationId,
            operation,
            key: provisionalKey,
            scopeKey: scope.scopeKey,
            accountKey: scope.accountKey,
            scopeAccountKey: JSON.stringify([scope.scopeKey, scope.accountKey]),
            createdAt: intentCreatedAt,
            status: "staged",
          },
        ]);
      }
      const staged = withStageLock(signature, () =>
        stageOffline(
          scope.accountEmail,
          operation,
          clientMutationId,
          generation,
          expectedConnectionId,
          intentCreatedAt,
        ),
      );
      const dropProvisional = () => {
        if (
          provisionalEntriesRef.current.some(
            (entry) => entry.key === provisionalKey,
          )
        )
          setProvisional(
            provisionalEntriesRef.current.filter(
              (entry) => entry.key !== provisionalKey,
            ),
          );
      };
      void staged.then(
        () => {
          dropProvisional();
          if (isCurrentScope(scope.scopeKey, scope.accountKey, generation))
            onStaged?.();
        },
        () => {
          dropProvisional();
          if (operation.type !== "send")
            setRolledBackMutationIds(
              (current) => new Set([...current, clientMutationId]),
            );
        },
      );
      const run = withSubmissionLock(signature, async () => {
        const stagedResult = await staged;
        if (!isCurrentScope(scope.scopeKey, scope.accountKey, generation))
          throw new Error("Mail account changed while queuing.");
        if (!isOnline()) return stagedResult;
        try {
          const result = await drainStaged(scope, generation, clientMutationId);
          if (!result) return stagedResult;
          return {
            status: result.status,
            clientMutationId,
            errorCode: result.errorCode,
          };
        } catch (error) {
          if (isNetworkFailure(error) || writeHoldRefusal(error, operation))
            return { status: "staged" as const, clientMutationId };
          throw error;
        }
      });
      try {
        const result = await run;
        await runTargetReconciliationJobs(generation, clientMutationId).catch(
          (error) => {
            throw new MailOutboxReconciliationError(error);
          },
        );
        return result;
      } catch (error) {
        await runTargetReconciliationJobs(generation, clientMutationId).catch(
          () => {},
        );
        throw error;
      } finally {
        activeEnqueueKeysRef.current.delete(reconciliationKey);
        runBackgroundReconciliationJobs();
      }
    },
    [
      active,
      drainStaged,
      idFactory,
      isOnline,
      isCurrentScope,
      now,
      orgId,
      runTargetReconciliationJobs,
      runBackgroundReconciliationJobs,
      sampleMode,
      sessionStatus,
      setProvisional,
      stageOffline,
      storageFailed,
      withStageLock,
      withSubmissionLock,
      userId,
    ],
  );

  const canEnqueue = active && scopeLoadedRef.current && !storageFailed;

  return useMemo(
    () => ({
      enqueue,
      canEnqueue,
      flushPending,
      flushServerOutbox,
      refreshServerStatuses,
      isPending: enqueueMutation.isPending,
      pendingEntries: optimisticEntries,
      rolledBackMutationIds,
      writeHeldCode,
      isLoaded: scopeLoaded,
      status: !active
        ? sampleMode
          ? "sample"
          : "unscoped"
        : storageFailed
          ? "unavailable"
          : "ready",
    }),
    [
      active,
      canEnqueue,
      enqueue,
      enqueueMutation.isPending,
      flushPending,
      flushServerOutbox,
      refreshServerStatuses,
      sampleMode,
      storageFailed,
      optimisticEntries,
      rolledBackMutationIds,
      writeHeldCode,
      scopeLoaded,
    ],
  );
}
