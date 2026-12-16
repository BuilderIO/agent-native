import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  createMailSearchAccountKey,
  createMailSearchCacheScope,
  readMailClearMarker,
  sameMailCacheEpoch,
  type MailCacheEpoch,
} from "../../shared/mail-search-cache.js";
import { isVerifiedMailViewer } from "../components/mail/inbox-query-cache.js";
import type { LocalMailDraft } from "../components/mail/LocalCompose.js";
import {
  decodeLocalDraftAttachments,
  encodeLocalDraftAttachments,
  type StoredLocalComposeDraft,
} from "./local-draft-attachments";

const DATABASE_NAME = "mail-2-compose-drafts";
const DATABASE_VERSION = 1;
const DRAFT_STORE = "drafts";
const DRAFT_SCOPE_INDEX = "scope";
const CLEAR_MARKER_STORE = "scope-clear-markers";
const CLEAR_MARKER_PREFIX = "mail-2-compose-clear:";

export interface PendingMailSend {
  mutationId: string;
  accountEmail: string;
  markDoneThreadId: string | null;
  /** Absent on records saved before the sent notice named the kind. */
  composeMode?: "new" | "reply" | "forward";
  providerDraftId: string | null;
  providerMessageId: string | null;
  reminder?: { until: string; replyRule: "if-no-reply" | "regardless" };
  attachments?: File[];
  /**
   * Ids already visible in the selected thread before this send. `undefined`
   * means the baseline was never captured (legacy record), which is different
   * from a captured empty thread.
   */
  replyBaselineMessageIds?: string[] | undefined;
  message?: {
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    bodyText: string;
    bodyHtml?: string;
    from?: string;
    expectedDraft?: { id: string; messageId: string };
    threadId?: string;
    inReplyToRfc822Id?: string;
    references?: string;
  };
}

export interface StoredMailComposeDraft {
  key: string;
  scopeKey: string;
  accountKey: string;
  draftId: string;
  to: string[];
  toText?: string;
  cc: string[];
  bcc?: string[];
  attachments?: File[];
  mode?: "new" | "reply" | "forward" | undefined;
  replyAll?: boolean | undefined;
  providerDraftId?: string | null | undefined;
  contextDraftId?: string | null | undefined;
  contextThreadId?: string | null | undefined;
  providerHasAttachments?: boolean | undefined;
  providerAttachmentFingerprint?: string | null | undefined;
  providerMessageId?: string | null | undefined;
  providerUnsynced?: boolean | undefined;
  pendingSend?: PendingMailSend | null | undefined;
  /**
   * The identity of a draft create whose response was lost. While it is set the
   * draft has no provider id, and the next save must reconcile against the
   * mailbox before creating again, or one message becomes two provider drafts.
   */
  pendingCreate?:
    | {
        clientCreateId: string;
        attemptedAt: string;
        recipients: readonly string[];
        subject: string;
      }
    | null
    | undefined;
  pendingRecipients?: { to: string; cc: string; bcc: string } | undefined;
  threading?:
    | {
        threadId: string;
        inReplyToRfc822Id: string;
        references: string;
      }
    | null
    | undefined;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MailComposeDraftStorage {
  list(
    scopeKey: string,
    accountKey: string,
    epoch?: MailCacheEpoch,
  ): Promise<string[]>;
  read(
    scopeKey: string,
    accountKey: string,
    draftId: string,
    epoch?: MailCacheEpoch,
  ): Promise<StoredMailComposeDraft | null>;
  captureScopeEpoch(
    scopeKey: string,
    accountKey: string,
  ): Promise<MailCacheEpoch>;
  put(
    draft: StoredMailComposeDraft,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  delete(
    scopeKey: string,
    accountKey: string,
    draftId: string,
    isCurrent?: () => boolean,
    epoch?: MailCacheEpoch,
  ): Promise<void>;
  requiresScopeClear(scopeKey: string, accountKey?: string): Promise<boolean>;
  markScopeForClear(scopeKey: string, accountKey?: string): Promise<void>;
  clearScope(scopeKey: string, accountKey?: string): Promise<void>;
}

function draftKey(scopeKey: string, accountKey: string, draftId: string) {
  return JSON.stringify([scopeKey, accountKey, draftId]);
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }

  return new Promise((resolve, reject) => {
    let abandoned = false;
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(DRAFT_STORE)) {
        const drafts = database.createObjectStore(DRAFT_STORE, {
          keyPath: "key",
        });
        drafts.createIndex(DRAFT_SCOPE_INDEX, "scopeKey");
      }
      if (!database.objectStoreNames.contains(CLEAR_MARKER_STORE)) {
        database.createObjectStore(CLEAR_MARKER_STORE, {
          keyPath: "scopeKey",
        });
      }
    };
    request.onsuccess = () => {
      if (abandoned) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () =>
      reject(
        request.error ?? new Error("Unable to open local compose drafts."),
      );
    request.onblocked = () => {
      abandoned = true;
      reject(new Error("Local compose draft storage is blocked."));
    };
  });
}

function runTransaction<T>(
  stores: string | string[],
  mode: IDBTransactionMode,
  run: (
    transaction: IDBTransaction,
    complete: (value: T) => void,
  ) => IDBRequest<T> | void,
): Promise<T | undefined> {
  return openDatabase().then(
    (database) =>
      new Promise<T | undefined>((resolve, reject) => {
        let transaction: IDBTransaction;
        try {
          transaction = database.transaction(stores, mode);
        } catch (error) {
          database.close();
          reject(error);
          return;
        }
        let result: T | undefined;
        let requestError: DOMException | null = null;
        try {
          const request = run(transaction, (value) => {
            result = value;
          });
          if (request) {
            request.onsuccess = () => {
              result = request.result;
            };
            request.onerror = () => {
              requestError = request.error;
              transaction.abort();
            };
          }
        } catch (error) {
          database.close();
          reject(error);
          return;
        }
        transaction.oncomplete = () => {
          database.close();
          resolve(result);
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ??
              requestError ??
              new Error("Local compose draft transaction failed."),
          );
        };
        transaction.onabort = () => {
          database.close();
          reject(
            transaction.error ??
              requestError ??
              new Error("Local compose draft transaction was aborted."),
          );
        };
      }),
  );
}

function clearMarkerKey(scopeKey: string, accountKey?: string) {
  return accountKey ? JSON.stringify([scopeKey, accountKey]) : scopeKey;
}

function localMarkerKey(scopeKey: string, accountKey?: string) {
  return `${CLEAR_MARKER_PREFIX}${encodeURIComponent(clearMarkerKey(scopeKey, accountKey))}`;
}

function hasLocalClearMarker(scopeKey: string, accountKey?: string) {
  return readMailClearMarker(localMarkerKey(scopeKey, accountKey)) !== "absent";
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

function assertDraftScopeReadable(scopeKey: string, accountKey: string) {
  if (
    hasLocalClearMarker(scopeKey) ||
    hasLocalClearMarker(scopeKey, accountKey)
  )
    throw new Error("Local compose draft scope requires clearing.");
}

function withDraftEpoch(
  transaction: IDBTransaction,
  scopeKey: string,
  accountKey: string,
  expected: MailCacheEpoch | undefined,
  onMatch: (epoch: MailCacheEpoch) => void,
) {
  const markers = transaction.objectStore(CLEAR_MARKER_STORE);
  const scope = markers.get(scopeKey);
  const account = markers.get(clearMarkerKey(scopeKey, accountKey));
  for (const request of [scope, account])
    request.onerror = () => transaction.abort();
  account.onsuccess = () => {
    const scopeGeneration = markerGeneration(scope.result);
    const accountGeneration = markerGeneration(account.result);
    if (
      scopeGeneration === null ||
      accountGeneration === null ||
      hasLocalClearMarker(scopeKey) ||
      hasLocalClearMarker(scopeKey, accountKey)
    ) {
      transaction.abort();
      return;
    }
    const epoch = { scopeGeneration, accountGeneration };
    if (expected && !sameMailCacheEpoch(epoch, expected)) {
      transaction.abort();
      return;
    }
    onMatch(epoch);
  };
}

export const mailComposeDraftStorage: MailComposeDraftStorage = {
  async captureScopeEpoch(scopeKey, accountKey) {
    assertDraftScopeReadable(scopeKey, accountKey);
    const epoch = await runTransaction<MailCacheEpoch>(
      CLEAR_MARKER_STORE,
      "readonly",
      (transaction, complete) =>
        withDraftEpoch(transaction, scopeKey, accountKey, undefined, complete),
    );
    if (!epoch) throw new Error("Could not read draft clear state.");
    assertDraftScopeReadable(scopeKey, accountKey);
    return epoch;
  },
  async list(scopeKey, accountKey, epoch) {
    assertDraftScopeReadable(scopeKey, accountKey);
    const currentEpoch =
      epoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    const candidates = await runTransaction<
      Array<{ id: string; updatedAt: string }>
    >(
      [DRAFT_STORE, CLEAR_MARKER_STORE],
      "readonly",
      (transaction, complete) => {
        withDraftEpoch(transaction, scopeKey, accountKey, currentEpoch, () => {
          const items: Array<{ id: string; updatedAt: string }> = [];
          const request = transaction
            .objectStore(DRAFT_STORE)
            .index(DRAFT_SCOPE_INDEX)
            .openCursor(scopeKey);
          request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) {
              complete(items);
              return;
            }
            const draft = cursor.value as Partial<StoredLocalComposeDraft>;
            if (
              draft.accountKey === accountKey &&
              typeof draft.draftId === "string" &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                draft.draftId,
              ) &&
              typeof draft.updatedAt === "string" &&
              (draft.toText ||
                draft.to?.length ||
                draft.cc?.length ||
                draft.bcc?.length ||
                draft.subject ||
                draft.bodyText ||
                draft.attachments?.length ||
                draft.pendingSend ||
                Object.values(draft.pendingRecipients ?? {}).some(Boolean))
            ) {
              items.push({ id: draft.draftId, updatedAt: draft.updatedAt });
            }
            cursor.continue();
          };
          request.onerror = () => transaction.abort();
        });
      },
    );
    assertDraftScopeReadable(scopeKey, accountKey);
    // Every meaningful local snapshot is enumerable. This used to stop at the
    // newest 50, and the cap ran before provider-backed snapshots were
    // dropped, so older "On this device" drafts were still stored but could
    // not be listed, searched or reopened from the drafts list. A display cap
    // belongs in the renderer, never in the storage contract.
    return (candidates ?? [])
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((item) => item.id);
  },
  async read(scopeKey, accountKey, draftId, epoch) {
    assertDraftScopeReadable(scopeKey, accountKey);
    const currentEpoch =
      epoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    const key = draftKey(scopeKey, accountKey, draftId);
    const draft = await runTransaction<StoredLocalComposeDraft>(
      [DRAFT_STORE, CLEAR_MARKER_STORE],
      "readonly",
      (transaction, complete) => {
        withDraftEpoch(transaction, scopeKey, accountKey, currentEpoch, () => {
          const request = transaction.objectStore(DRAFT_STORE).get(key);
          request.onsuccess = () => {
            if (
              hasLocalClearMarker(scopeKey) ||
              hasLocalClearMarker(scopeKey, accountKey)
            ) {
              transaction.abort();
              return;
            }
            complete(request.result);
          };
          request.onerror = () => transaction.abort();
        });
      },
    );
    assertDraftScopeReadable(scopeKey, accountKey);
    return draft ? decodeLocalDraftAttachments(draft) : null;
  },
  async put(draft, isCurrent = () => true, expectedEpoch) {
    const epoch =
      expectedEpoch ??
      (await this.captureScopeEpoch(draft.scopeKey, draft.accountKey));
    const localClearRequired = () =>
      hasLocalClearMarker(draft.scopeKey) ||
      hasLocalClearMarker(draft.scopeKey, draft.accountKey);
    if (localClearRequired() || !isCurrent()) {
      throw new Error("Local compose draft scope requires clearing.");
    }
    const stored = await encodeLocalDraftAttachments(draft);
    if (localClearRequired() || !isCurrent()) {
      throw new Error("Local compose draft scope requires clearing.");
    }
    await runTransaction(
      [DRAFT_STORE, CLEAR_MARKER_STORE],
      "readwrite",
      (transaction) => {
        withDraftEpoch(
          transaction,
          draft.scopeKey,
          draft.accountKey,
          epoch,
          () => {
            if (localClearRequired() || !isCurrent()) {
              transaction.abort();
              return;
            }
            const putRequest = transaction.objectStore(DRAFT_STORE).put(stored);
            putRequest.onerror = () => transaction.abort();
          },
        );
      },
    );
  },
  async delete(
    scopeKey,
    accountKey,
    draftId,
    isCurrent = () => true,
    expectedEpoch,
  ) {
    const epoch =
      expectedEpoch ?? (await this.captureScopeEpoch(scopeKey, accountKey));
    await runTransaction(
      [DRAFT_STORE, CLEAR_MARKER_STORE],
      "readwrite",
      (transaction) => {
        withDraftEpoch(transaction, scopeKey, accountKey, epoch, () => {
          if (!isCurrent()) {
            transaction.abort();
            return;
          }
          transaction
            .objectStore(DRAFT_STORE)
            .delete(draftKey(scopeKey, accountKey, draftId));
        });
      },
    );
  },
  async requiresScopeClear(scopeKey, accountKey) {
    const markerStates = () => [
      readMailClearMarker(localMarkerKey(scopeKey)),
      ...(accountKey
        ? [readMailClearMarker(localMarkerKey(scopeKey, accountKey))]
        : []),
    ];
    const initial = markerStates();
    if (initial.includes("unreadable"))
      throw new Error("Could not read local compose draft clearing state.");
    if (initial.includes("present")) {
      return true;
    }
    const markers = await runTransaction<
      Array<{ scopeKey: string; generation?: number; clearing?: boolean }>
    >(CLEAR_MARKER_STORE, "readonly", (transaction) =>
      transaction.objectStore(CLEAR_MARKER_STORE).getAll(),
    );
    const expected = new Set([
      scopeKey,
      ...(accountKey ? [clearMarkerKey(scopeKey, accountKey)] : []),
    ]);
    const current = markerStates();
    if (current.includes("unreadable"))
      throw new Error("Could not read local compose draft clearing state.");
    return Boolean(
      current.includes("present") ||
      markers?.some(
        (marker) =>
          expected.has(marker.scopeKey) &&
          (markerGeneration(marker) === null || marker.clearing !== false),
      ),
    );
  },
  async markScopeForClear(scopeKey, accountKey) {
    const markerKey = clearMarkerKey(scopeKey, accountKey);
    try {
      window.localStorage.setItem(localMarkerKey(scopeKey, accountKey), "1");
    } catch {
      // The IndexedDB epoch is authoritative when localStorage is unavailable.
    }
    await runTransaction(CLEAR_MARKER_STORE, "readwrite", (transaction) => {
      const markers = transaction.objectStore(CLEAR_MARKER_STORE);
      const request = markers.get(markerKey);
      request.onsuccess = () => {
        markers.put({
          scopeKey: markerKey,
          generation: storedGeneration(request.result) + 1,
          clearing: true,
        });
      };
      request.onerror = () => transaction.abort();
    });
  },
  async clearScope(scopeKey, accountKey) {
    const markerKey = clearMarkerKey(scopeKey, accountKey);
    await runTransaction(
      [DRAFT_STORE, CLEAR_MARKER_STORE],
      "readwrite",
      (transaction) => {
        const drafts = transaction.objectStore(DRAFT_STORE);
        const markers = transaction.objectStore(CLEAR_MARKER_STORE);
        const stateRequest = markers.get(markerKey);
        stateRequest.onsuccess = () => {
          const previous = stateRequest.result as
            | { generation?: unknown; clearing?: unknown }
            | undefined;
          const generation =
            storedGeneration(previous) + (previous?.clearing === true ? 0 : 1);
          markers.put({ scopeKey: markerKey, generation, clearing: true });
          const request = drafts.index(DRAFT_SCOPE_INDEX).openCursor(scopeKey);
          request.onsuccess = () => {
            const cursor = request.result;
            if (!cursor) {
              markers.put({ scopeKey: markerKey, generation, clearing: false });
              return;
            }
            const draft = cursor.value as StoredMailComposeDraft;
            if (
              draft.scopeKey === scopeKey &&
              (!accountKey || draft.accountKey === accountKey)
            ) {
              cursor.delete();
            }
            cursor.continue();
          };
          request.onerror = () => transaction.abort();
        };
        stateRequest.onerror = () => transaction.abort();
      },
    );
    try {
      window.localStorage.removeItem(localMarkerKey(scopeKey, accountKey));
    } catch {
      if (hasLocalClearMarker(scopeKey, accountKey)) {
        throw new Error("Could not confirm local compose draft clearing.");
      }
    }
  },
};

const DRAFT_CHANGE_CHANNEL = "mail-2-compose-draft-changes";
const draftChangeListeners = new Set<() => void>();
let draftChangeChannel: BroadcastChannel | null = null;

function notifyDraftChangeListeners() {
  for (const listener of [...draftChangeListeners]) listener();
}

export function subscribeMailComposeDraftChanges(listener: () => void) {
  draftChangeListeners.add(listener);
  if (!draftChangeChannel && typeof BroadcastChannel !== "undefined") {
    draftChangeChannel = new BroadcastChannel(DRAFT_CHANGE_CHANNEL);
    draftChangeChannel.onmessage = notifyDraftChangeListeners;
  }
  return () => {
    draftChangeListeners.delete(listener);
    if (draftChangeListeners.size) return;
    draftChangeChannel?.close();
    draftChangeChannel = null;
  };
}

function announceMailComposeDraftChange() {
  notifyDraftChangeListeners();
  if (typeof BroadcastChannel === "undefined") return;
  const channel =
    draftChangeChannel ?? new BroadcastChannel(DRAFT_CHANGE_CHANNEL);
  channel.postMessage(null);
  if (channel !== draftChangeChannel) channel.close();
}

interface DraftScope {
  scopeKey: string;
  accountKey: string;
  accountEmail: string | null;
  signature: string;
}

function resolveDraftScope({
  accountEmail,
  orgId,
  sampleMode,
  sessionStatus,
  userId,
}: {
  accountEmail?: string | null | undefined;
  orgId: string | null | undefined;
  sampleMode: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
}): DraftScope | null {
  if (!isVerifiedMailViewer(sessionStatus, userId, orgId)) return null;
  const scopeKey = createMailSearchCacheScope(userId, orgId);
  if (!scopeKey) return null;
  if (sampleMode || !accountEmail) {
    const localAccountKey = sampleMode ? "sample" : "unconnected";
    return {
      scopeKey,
      accountKey: localAccountKey,
      accountEmail: null,
      signature: JSON.stringify([scopeKey, localAccountKey]),
    };
  }
  const accountKey = createMailSearchAccountKey("gmail", accountEmail);
  if (!accountKey || !accountEmail) return null;
  return {
    scopeKey,
    accountKey,
    accountEmail: accountEmail.trim(),
    signature: JSON.stringify([scopeKey, accountKey]),
  };
}

export function useMailComposeDrafts({
  accountDisconnected = false,
  accountEmail,
  cacheStorage = mailComposeDraftStorage,
  orgId,
  sampleMode,
  sessionStatus,
  userId,
}: {
  accountDisconnected?: boolean;
  accountEmail?: string | null | undefined;
  cacheStorage?: MailComposeDraftStorage;
  orgId: string | null | undefined;
  sampleMode: boolean;
  sessionStatus: string;
  userId: string | null | undefined;
}) {
  const scope = useMemo(
    () =>
      resolveDraftScope({
        accountEmail,
        orgId,
        sampleMode,
        sessionStatus,
        userId,
      }),
    [accountEmail, orgId, sampleMode, sessionStatus, userId],
  );
  const verifiedViewerScopeKey = isVerifiedMailViewer(
    sessionStatus,
    userId,
    orgId,
  )
    ? createMailSearchCacheScope(userId, orgId)
    : null;
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [cacheEpochState, setCacheEpochState] = useState<{
    key: string;
    epoch: MailCacheEpoch;
  } | null>(null);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const sessionStatusRef = useRef(sessionStatus);
  sessionStatusRef.current = sessionStatus;
  const accountDisconnectedRef = useRef(accountDisconnected);
  accountDisconnectedRef.current = accountDisconnected;
  const draftGenerationRef = useRef(0);
  const draftGuardSignature = JSON.stringify([
    scope?.signature ?? null,
    sessionStatus,
    accountDisconnected,
  ]);
  const draftGuardSignatureRef = useRef(draftGuardSignature);
  if (draftGuardSignatureRef.current !== draftGuardSignature) {
    draftGuardSignatureRef.current = draftGuardSignature;
    draftGenerationRef.current += 1;
  }
  const cacheEpochKey = scope
    ? JSON.stringify([scope.signature, draftGenerationRef.current])
    : null;
  const isCurrentDraftScope = useCallback(
    (signature: string, generation: number) =>
      draftGenerationRef.current === generation &&
      scopeRef.current?.signature === signature &&
      sessionStatusRef.current === "authenticated" &&
      !accountDisconnectedRef.current,
    [],
  );
  const previousScopeRef = useRef<DraftScope | null>(scope);
  const previousViewerScopeKeyRef = useRef(verifiedViewerScopeKey);
  if (verifiedViewerScopeKey) {
    previousViewerScopeKeyRef.current = verifiedViewerScopeKey;
  }
  if (scope) previousScopeRef.current = scope;

  useEffect(() => {
    let alive = true;
    setReady(false);
    setStorageFailed(false);
    const terminalSession =
      sessionStatus === "unauthenticated" || sessionStatus === "signing-out";
    if (terminalSession || accountDisconnected) {
      setCacheEpochState(null);
      const previous = previousScopeRef.current;
      previousScopeRef.current = null;
      const clearScopeKey =
        previous?.scopeKey ??
        previousViewerScopeKeyRef.current ??
        verifiedViewerScopeKey;
      if (!clearScopeKey || (sampleMode && !terminalSession)) {
        setReady(true);
        return () => {
          alive = false;
        };
      }
      const clearAccountKey =
        !terminalSession &&
        accountDisconnected &&
        previous?.accountKey &&
        previous.accountKey !== "sample"
          ? previous.accountKey
          : undefined;
      setStorageFailed(true);
      void cacheStorage
        .markScopeForClear(clearScopeKey, clearAccountKey)
        .then(() => cacheStorage.clearScope(clearScopeKey, clearAccountKey))
        .then(() => {
          if (alive) {
            setStorageFailed(false);
            setReady(true);
          }
        })
        .catch(() => {
          if (alive) setStorageFailed(true);
        });
      return () => {
        alive = false;
      };
    }
    if (!scope)
      return () => {
        alive = false;
      };

    const signature = scope.signature;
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
        if (!alive || scopeRef.current?.signature !== signature) return;
        setCacheEpochState({ key: cacheEpochKey!, epoch });
        setStorageFailed(false);
        setReady(true);
      } catch {
        if (alive) {
          setStorageFailed(true);
          setReady(false);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [
    accountDisconnected,
    cacheStorage,
    orgId,
    sampleMode,
    scope?.signature,
    sessionStatus,
    userId,
    verifiedViewerScopeKey,
  ]);

  const activeScope = useMemo(() => {
    if (
      accountDisconnected ||
      storageFailed ||
      !ready ||
      !scope ||
      !cacheEpochKey ||
      cacheEpochState?.key !== cacheEpochKey
    ) {
      return null;
    }
    return { ...scope, epoch: cacheEpochState.epoch };
  }, [
    accountDisconnected,
    cacheEpochKey,
    cacheEpochState,
    ready,
    scope,
    storageFailed,
  ]);
  const read = useCallback(
    async (draftId: string) => {
      const current = activeScope;
      if (!current) throw new Error("A verified draft scope is required.");
      const generation = draftGenerationRef.current;
      const draft = await cacheStorage.read(
        current.scopeKey,
        current.accountKey,
        draftId,
        current.epoch,
      );
      if (!isCurrentDraftScope(current.signature, generation))
        throw new Error("Draft scope changed while reading.");
      return draft;
    },
    [activeScope, cacheStorage, isCurrentDraftScope],
  );
  const list = useCallback(async () => {
    const current = activeScope;
    if (!current) throw new Error("A verified draft scope is required.");
    const generation = draftGenerationRef.current;
    const drafts = await cacheStorage.list(
      current.scopeKey,
      current.accountKey,
      current.epoch,
    );
    if (!isCurrentDraftScope(current.signature, generation))
      throw new Error("Draft scope changed while reading.");
    return drafts;
  }, [activeScope, cacheStorage, isCurrentDraftScope]);
  const save = useCallback(
    async (
      draftId: string | null,
      draft: LocalMailDraft,
      details?: Pick<
        StoredMailComposeDraft,
        | "cc"
        | "bcc"
        | "attachments"
        | "mode"
        | "replyAll"
        | "providerDraftId"
        | "contextDraftId"
        | "contextThreadId"
        | "providerHasAttachments"
        | "providerAttachmentFingerprint"
        | "providerMessageId"
        | "pendingSend"
        | "pendingCreate"
        | "pendingRecipients"
        | "threading"
        | "providerUnsynced"
      >,
    ) => {
      const current = activeScope;
      if (!current) throw new Error("A verified draft scope is required.");
      const generation = draftGenerationRef.current;
      const id = draftId ?? globalThis.crypto.randomUUID();
      const previous = draftId
        ? await cacheStorage.read(
            current.scopeKey,
            current.accountKey,
            draftId,
            current.epoch,
          )
        : null;
      const now = new Date().toISOString();
      const stored: StoredMailComposeDraft = {
        key: draftKey(current.scopeKey, current.accountKey, id),
        scopeKey: current.scopeKey,
        accountKey: current.accountKey,
        draftId: id,
        to: draft.to
          .split(/[;,]/)
          .map((address) => address.trim())
          .filter(Boolean),
        toText: draft.to,
        cc: details?.cc ?? [],
        bcc: details?.bcc ?? [],
        attachments: details?.attachments ?? [],
        mode: details?.mode,
        replyAll: details?.replyAll,
        providerDraftId: details?.providerDraftId,
        contextDraftId: details?.contextDraftId,
        contextThreadId: details?.contextThreadId,
        providerHasAttachments: details?.providerHasAttachments,
        providerAttachmentFingerprint: details?.providerAttachmentFingerprint,
        providerMessageId: details?.providerMessageId,
        providerUnsynced: details?.providerUnsynced,
        pendingSend: details?.pendingSend,
        pendingCreate: details?.pendingCreate,
        pendingRecipients: details?.pendingRecipients,
        threading: details?.threading,
        subject: draft.subject,
        bodyText: draft.body,
        ...(draft.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      };
      if (!isCurrentDraftScope(current.signature, generation)) {
        throw new Error("Draft scope changed while saving.");
      }
      await cacheStorage.put(
        stored,
        () => isCurrentDraftScope(current.signature, generation),
        current.epoch,
      );
      if (!isCurrentDraftScope(current.signature, generation)) {
        throw new Error("Draft scope changed while saving.");
      }
      announceMailComposeDraftChange();
      return stored;
    },
    [activeScope, cacheStorage, isCurrentDraftScope],
  );
  const remove = useCallback(
    async (draftId: string) => {
      const current = activeScope;
      if (!current) throw new Error("A verified draft scope is required.");
      const generation = draftGenerationRef.current;
      await cacheStorage.delete(
        current.scopeKey,
        current.accountKey,
        draftId,
        () => isCurrentDraftScope(current.signature, generation),
        current.epoch,
      );
      if (!isCurrentDraftScope(current.signature, generation)) {
        throw new Error("Draft scope changed while deleting.");
      }
      announceMailComposeDraftChange();
    },
    [activeScope, cacheStorage, isCurrentDraftScope],
  );

  return useMemo(
    () => ({
      accountEmail:
        !accountDisconnected && !storageFailed
          ? (scope?.accountEmail ?? null)
          : null,
      ready: Boolean(activeScope),
      list,
      read,
      remove,
      save,
      scopeSignature:
        !accountDisconnected && !storageFailed
          ? (scope?.signature ?? null)
          : null,
      storageFailed,
    }),
    [
      accountDisconnected,
      list,
      read,
      remove,
      save,
      scope?.accountEmail,
      scope?.signature,
      storageFailed,
    ],
  );
}
