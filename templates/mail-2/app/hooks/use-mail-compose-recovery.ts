import { useCallback, useEffect, useRef, useState } from "react";

import type { LocalMailDraft } from "../components/mail/LocalCompose.js";
import type {
  StoredMailComposeDraft,
  useMailComposeDrafts,
} from "./use-mail-compose-drafts.js";

type RecoveryDetails = Pick<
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
>;

type DraftStore = ReturnType<typeof useMailComposeDrafts>;

function readSuspendedIds(storageKey: string): string[] {
  const raw = sessionStorage.getItem(`${storageKey}:suspended`);
  if (!raw) return [];
  const ids: unknown = JSON.parse(raw);
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id))
    throw new Error("Local draft recovery state is invalid.");
  return ids;
}

function removeSuspendedId(storageKey: string, id: string): void {
  const ids = readSuspendedIds(storageKey);
  if (!ids.includes(id)) return;
  const remaining = ids.filter((item) => item !== id);
  if (remaining.length)
    sessionStorage.setItem(
      `${storageKey}:suspended`,
      JSON.stringify(remaining),
    );
  else sessionStorage.removeItem(`${storageKey}:suspended`);
}

const RECOVERY_SAVE_DEBOUNCE_MS = 500;

type RecoverySnapshot = {
  draftId: string;
  scopeSignature: string;
  to: string;
  subject: string;
  body: string;
  bodyHtml?: string | undefined;
  cc: string[];
  bcc?: string[] | undefined;
  mode?: StoredMailComposeDraft["mode"] | undefined;
  replyAll?: boolean | undefined;
  contextDraftId?: string | null | undefined;
  contextThreadId?: string | null | undefined;
  providerDraftId?: string | null | undefined;
  providerMessageId?: string | null | undefined;
  threading?: StoredMailComposeDraft["threading"] | undefined;
  pendingCreate?: StoredMailComposeDraft["pendingCreate"] | undefined;
  pendingRecipients?: StoredMailComposeDraft["pendingRecipients"] | undefined;
  hasAttachments?: boolean | undefined;
  hasPendingSend?: boolean | undefined;
  providerUnsynced?: boolean | undefined;
  savedAt: number;
};

function recoverySnapshotKey(storageKey: string): string {
  return `${storageKey}:snapshot`;
}

function writeRecoverySnapshot(
  storageKey: string,
  snapshot: RecoverySnapshot,
): void {
  try {
    sessionStorage.setItem(
      recoverySnapshotKey(storageKey),
      JSON.stringify(snapshot),
    );
  } catch {
    return;
  }
}

type RecoverySnapshotRead =
  | { status: "absent" }
  | { status: "unreadable" }
  | { status: "ok"; snapshot: RecoverySnapshot };

function readRecoverySnapshot(storageKey: string): RecoverySnapshotRead {
  const raw = sessionStorage.getItem(recoverySnapshotKey(storageKey));
  if (!raw) return { status: "absent" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "unreadable" };
  }
  if (!parsed || typeof parsed !== "object") return { status: "unreadable" };
  const snapshot = parsed as Partial<RecoverySnapshot>;
  if (
    typeof snapshot.draftId !== "string" ||
    typeof snapshot.scopeSignature !== "string" ||
    typeof snapshot.to !== "string" ||
    typeof snapshot.subject !== "string" ||
    typeof snapshot.body !== "string" ||
    !Array.isArray(snapshot.cc) ||
    (snapshot.hasAttachments !== undefined &&
      typeof snapshot.hasAttachments !== "boolean") ||
    (snapshot.hasPendingSend !== undefined &&
      typeof snapshot.hasPendingSend !== "boolean") ||
    (snapshot.providerUnsynced !== undefined &&
      typeof snapshot.providerUnsynced !== "boolean") ||
    typeof snapshot.savedAt !== "number"
  )
    return { status: "unreadable" };
  return { status: "ok", snapshot: snapshot as RecoverySnapshot };
}

function clearRecoverySnapshot(storageKey: string): void {
  try {
    sessionStorage.removeItem(recoverySnapshotKey(storageKey));
  } catch {
    return;
  }
}

function snapshotToStoredDraft(
  snapshot: RecoverySnapshot,
  accountEmail: string | null,
  stored?: StoredMailComposeDraft | null,
): StoredMailComposeDraft {
  return {
    key: "",
    scopeKey: "",
    accountKey: accountEmail ?? "",
    draftId: snapshot.draftId,
    to: snapshot.to
      .split(/[;,]/)
      .map((address) => address.trim())
      .filter(Boolean),
    toText: snapshot.to,
    cc: snapshot.cc,
    bcc: snapshot.bcc ?? [],
    mode: snapshot.mode,
    replyAll: snapshot.replyAll,
    contextDraftId: snapshot.contextDraftId ?? null,
    contextThreadId: snapshot.contextThreadId ?? null,
    providerDraftId: snapshot.providerDraftId ?? null,
    providerMessageId: snapshot.providerMessageId ?? null,
    threading: snapshot.threading,
    pendingCreate: snapshot.pendingCreate,
    pendingRecipients: snapshot.pendingRecipients,
    subject: snapshot.subject,
    bodyText: snapshot.body,
    ...(snapshot.bodyHtml !== undefined ? { bodyHtml: snapshot.bodyHtml } : {}),
    ...(stored?.attachments !== undefined
      ? { attachments: stored.attachments }
      : {}),
    createdAt: new Date(snapshot.savedAt).toISOString(),
    updatedAt: new Date(snapshot.savedAt).toISOString(),
  };
}

export function composeRecoveryStorageKey(scopeSignature: string | null) {
  return `mail-compose-recovery:${scopeSignature}`;
}

export type ExactDraftUnavailableReason = "open-elsewhere" | "unavailable";

export function composeRecoveryLockName(
  scopeSignature: string | null,
  draftId: string,
): string | null {
  return scopeSignature
    ? `${composeRecoveryStorageKey(scopeSignature)}:${draftId}`
    : null;
}

export async function isLocalDraftOpenInAnotherTab(
  scopeSignature: string | null,
  draftId: string,
): Promise<boolean> {
  const name = composeRecoveryLockName(scopeSignature, draftId);
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!name || !locks) return false;
  return await new Promise<boolean>((resolve) => {
    void locks
      .request(name, { ifAvailable: true }, (lock) => {
        resolve(lock === null);
      })
      .catch(() => resolve(false));
  });
}

export function useMailComposeRecovery({
  active,
  canSave,
  draft,
  details,
  store,
  onRestore,
  onError,
  onExactUnavailable,
}: {
  active: boolean;
  canSave: boolean;
  draft: LocalMailDraft;
  details: RecoveryDetails;
  store: DraftStore;
  onRestore: (draft: StoredMailComposeDraft) => void;
  onError: () => void;
  onExactUnavailable?: (reason: ExactDraftUnavailableReason) => void;
}) {
  const [generation, setGeneration] = useState(0);
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [writableKey, setWritableKey] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const idRef = useRef<string | null>(null);
  const freshRef = useRef(false);
  const markerFailedRef = useRef(false);
  const resumeAnyContextRef = useRef(false);
  const recoverMissingRef = useRef(true);
  const recoverExplicitlyRef = useRef(false);
  const generationRef = useRef(0);
  const writeSequenceRef = useRef(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastAttachmentsRef = useRef(details.attachments);
  const pendingOverrideRef = useRef<RecoveryDetails["pendingSend"]>(null);
  const sawPendingRef = useRef(false);
  const restoreRef = useRef(onRestore);
  const errorRef = useRef(onError);
  restoreRef.current = onRestore;
  errorRef.current = onError;
  const exactUnavailableRef = useRef(onExactUnavailable);
  exactUnavailableRef.current = onExactUnavailable;
  const storageKey = store.scopeSignature
    ? composeRecoveryStorageKey(store.scopeSignature)
    : null;
  const liveScopeRef = useRef("");
  const liveScope = JSON.stringify([
    storageKey,
    store.accountEmail,
    store.ready,
    details.contextDraftId ?? null,
  ]);
  liveScopeRef.current = liveScope;
  const operationScopeRef = useRef({
    read: store.read,
    list: store.list,
    save: store.save,
  });
  if (
    operationScopeRef.current.read !== store.read ||
    operationScopeRef.current.list !== store.list ||
    operationScopeRef.current.save !== store.save
  )
    operationScopeRef.current = {
      read: store.read,
      list: store.list,
      save: store.save,
    };
  const operationScope = operationScopeRef.current;
  const writableStoreRef = useRef<typeof operationScope | null>(null);
  const mountedRef = useRef(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{
    id: string;
    version: number;
    storageKey: string;
    liveScope: string;
    operationScope: typeof operationScope;
    draft: LocalMailDraft;
    details: RecoveryDetails;
    save: DraftStore["save"];
  } | null>(null);

  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveRef.current = null;
  }, []);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    const sequence = ++writeSequenceRef.current;
    queueRef.current = queueRef.current
      .catch(() => {})
      .then(async () => {
        if (
          pending.version !== generationRef.current ||
          liveScopeRef.current !== pending.liveScope ||
          operationScopeRef.current !== pending.operationScope ||
          sequence !== writeSequenceRef.current
        )
          return;
        await pending.save(pending.id, pending.draft, {
          ...pending.details,
          pendingSend:
            pendingOverrideRef.current ?? pending.details.pendingSend,
          pendingCreate: pending.details.pendingCreate,
        });
        if (
          mountedRef.current &&
          pending.version === generationRef.current &&
          liveScopeRef.current === pending.liveScope &&
          operationScopeRef.current === pending.operationScope
        )
          setFailed(false);
        if (
          pendingSaveRef.current === null &&
          saveTimerRef.current === null &&
          liveScopeRef.current === pending.liveScope &&
          operationScopeRef.current === pending.operationScope
        )
          clearRecoverySnapshot(pending.storageKey);
      })
      .catch(() => {
        if (
          mountedRef.current &&
          pending.version === generationRef.current &&
          liveScopeRef.current === pending.liveScope &&
          operationScopeRef.current === pending.operationScope
        ) {
          setFailed(true);
          errorRef.current();
        }
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", flushPendingSave);
      window.addEventListener("pagehide", flushPendingSave);
    }
    return () => {
      mountedRef.current = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("beforeunload", flushPendingSave);
        window.removeEventListener("pagehide", flushPendingSave);
      }
      flushPendingSave();
    };
  }, [flushPendingSave]);

  const activeKey =
    active && storageKey ? JSON.stringify([storageKey, generation]) : null;

  const begin = useCallback(
    (resumeSuspended = false) => {
      cancelPendingSave();
      markerFailedRef.current = false;
      generationRef.current += 1;
      idRef.current = null;
      pendingOverrideRef.current = null;
      sawPendingRef.current = false;
      freshRef.current = true;
      resumeAnyContextRef.current = false;
      recoverMissingRef.current = resumeSuspended;
      recoverExplicitlyRef.current = resumeSuspended;
      setReadyKey(null);
      setWritableKey(null);
      setFailed(false);
      if (storageKey) {
        try {
          sessionStorage.removeItem(`${storageKey}:exact`);
          const suspended = resumeSuspended
            ? (readSuspendedIds(storageKey)[0] ??
              sessionStorage.getItem(storageKey))
            : null;
          if (suspended) {
            sessionStorage.setItem(storageKey, suspended);
            freshRef.current = false;
            resumeAnyContextRef.current = true;
          } else sessionStorage.removeItem(storageKey);
        } catch {
          markerFailedRef.current = true;
          setFailed(true);
          errorRef.current();
        }
      }
      setGeneration((value) => value + 1);
    },
    [cancelPendingSave, storageKey],
  );

  const reopenExact = useCallback(
    (id: string): void => {
      if (!storageKey || !store.ready || !id.trim())
        throw new Error("Local draft storage is not ready.");
      cancelPendingSave();
      generationRef.current += 1;
      idRef.current = null;
      pendingOverrideRef.current = null;
      sawPendingRef.current = false;
      freshRef.current = false;
      resumeAnyContextRef.current = false;
      recoverMissingRef.current = false;
      recoverExplicitlyRef.current = false;
      markerFailedRef.current = false;
      setReadyKey(null);
      setWritableKey(null);
      setFailed(false);
      try {
        sessionStorage.setItem(`${storageKey}:exact`, id);
      } catch {
        markerFailedRef.current = true;
        setFailed(true);
        errorRef.current();
      }
      setGeneration((value) => value + 1);
    },
    [cancelPendingSave, storageKey, store.ready],
  );

  const clear = useCallback(
    (expectedGeneration?: number) => {
      if (
        expectedGeneration !== undefined &&
        expectedGeneration !== generationRef.current
      ) {
        return;
      }
      cancelPendingSave();
      generationRef.current += 1;
      const id = idRef.current;
      idRef.current = null;
      resumeAnyContextRef.current = false;
      pendingOverrideRef.current = null;
      sawPendingRef.current = false;
      setReadyKey(null);
      setWritableKey(null);
      setFailed(false);
      if (storageKey) {
        try {
          sessionStorage.removeItem(`${storageKey}:exact`);
          sessionStorage.removeItem(storageKey);
          clearRecoverySnapshot(storageKey);
          if (id) removeSuspendedId(storageKey, id);
        } catch {
          errorRef.current();
        }
      }
      if (id) {
        queueRef.current = queueRef.current
          .catch(() => {})
          .then(() => store.remove(id))
          .catch(() => errorRef.current());
      }
    },
    [cancelPendingSave, storageKey, store.remove],
  );

  const persistNow = useCallback(
    async (nextDraft: LocalMailDraft, nextDetails: RecoveryDetails) => {
      const id = idRef.current;
      const version = generationRef.current;
      if (
        !id ||
        !activeKey ||
        readyKey !== activeKey ||
        writableKey !== activeKey ||
        writableStoreRef.current !== operationScope
      ) {
        throw new Error("Local draft storage is not ready.");
      }
      cancelPendingSave();
      writeSequenceRef.current += 1;
      if (nextDetails.pendingSend)
        pendingOverrideRef.current = nextDetails.pendingSend;
      const pending = queueRef.current
        .catch(() => {})
        .then(async () => {
          if (
            version !== generationRef.current ||
            liveScopeRef.current !== liveScope ||
            operationScopeRef.current !== operationScope
          )
            throw new Error("Draft changed while saving.");
          await store.save(id, nextDraft, nextDetails);
          if (
            version !== generationRef.current ||
            operationScopeRef.current !== operationScope ||
            liveScopeRef.current !== liveScope
          )
            throw new Error("Draft changed while saving.");
        });
      queueRef.current = pending.catch(() => {});
      try {
        await pending;
        if ("attachments" in nextDetails)
          lastAttachmentsRef.current = nextDetails.attachments;
      } catch (error) {
        if (
          version === generationRef.current &&
          liveScopeRef.current === liveScope &&
          operationScopeRef.current === operationScope
        )
          pendingOverrideRef.current = null;
        throw error;
      }
    },
    [
      activeKey,
      cancelPendingSave,
      readyKey,
      writableKey,
      store.save,
      liveScope,
      operationScope,
    ],
  );

  const persistNowIfReady = useCallback(
    async (nextDraft: LocalMailDraft, nextDetails: RecoveryDetails) => {
      if (
        !idRef.current ||
        !activeKey ||
        readyKey !== activeKey ||
        writableKey !== activeKey ||
        writableStoreRef.current !== operationScope
      ) {
        if (nextDetails.pendingSend)
          throw new Error("Pending send state is not durable.");
        return false;
      }
      await persistNow(nextDraft, nextDetails);
      return true;
    },
    [activeKey, readyKey, writableKey, operationScope, persistNow],
  );

  const suspend = useCallback(
    async (nextDraft: LocalMailDraft, nextDetails: RecoveryDetails) => {
      const id = idRef.current;
      const version = generationRef.current;
      await persistNow(nextDraft, nextDetails);
      if (
        !storageKey ||
        !id ||
        idRef.current !== id ||
        generationRef.current !== version ||
        liveScopeRef.current !== liveScope ||
        operationScopeRef.current !== operationScope
      )
        throw new Error("Local draft storage is not ready.");
      const ids = readSuspendedIds(storageKey);
      if (!ids.includes(id)) ids.push(id);
      sessionStorage.setItem(`${storageKey}:suspended`, JSON.stringify(ids));
    },
    [persistNow, storageKey, liveScope, operationScope],
  );

  useEffect(() => {
    if (!activeKey || !storageKey) return;
    let cancelled = false;
    let releaseLock: (() => void) | undefined;
    const version = generationRef.current;
    const current = () =>
      !cancelled &&
      version === generationRef.current &&
      liveScopeRef.current === liveScope &&
      operationScopeRef.current === operationScope;
    // A new message never resumes a draft that was written inside a thread.
    const belongsToThread = (snapshot: StoredMailComposeDraft) =>
      details.mode === "new" && (snapshot.mode ?? "new") !== "new";
    const matchesForwardContext = (snapshot: StoredMailComposeDraft) => {
      if (details.mode !== "forward") return true;
      if (snapshot.mode !== "forward" || !details.contextThreadId) return false;
      if (snapshot.contextThreadId)
        return snapshot.contextThreadId === details.contextThreadId;
      return (
        snapshot.subject === draft.subject && snapshot.bodyText === draft.body
      );
    };
    const acquireLock = async (id: string) => {
      if (!navigator.locks) return true;
      return await new Promise<boolean>((resolve, reject) => {
        void navigator.locks
          .request(
            `${storageKey}:${id}`,
            { ifAvailable: true },
            async (lock) => {
              if (!lock || cancelled) {
                resolve(false);
                return;
              }
              resolve(true);
              await new Promise<void>((release) => {
                releaseLock = release;
                if (cancelled) release();
              });
            },
          )
          .catch(reject);
      });
    };
    void (async () => {
      try {
        await queueRef.current.catch(() => {});
        if (!current()) return;
        if (markerFailedRef.current)
          throw new Error("Local draft recovery state is unavailable.");
        const exactId = sessionStorage.getItem(`${storageKey}:exact`);
        if (!store.ready) {
          const draftId = exactId ?? sessionStorage.getItem(storageKey);
          const snapshotRead = readRecoverySnapshot(storageKey);
          const snapshot =
            snapshotRead.status === "ok" ? snapshotRead.snapshot : null;
          if (
            draftId &&
            snapshot &&
            snapshot.draftId === draftId &&
            snapshot.scopeSignature === store.scopeSignature &&
            snapshot.hasAttachments === false &&
            snapshot.hasPendingSend === false &&
            snapshot.providerUnsynced === false &&
            !snapshot.providerDraftId &&
            !snapshot.providerMessageId &&
            !snapshot.pendingCreate &&
            (snapshot.mode === undefined || snapshot.mode === "new") &&
            !snapshot.contextDraftId &&
            !snapshot.contextThreadId &&
            details.mode === "new" &&
            !details.providerDraftId &&
            !details.providerMessageId &&
            !details.pendingCreate &&
            !details.pendingSend &&
            !details.providerUnsynced &&
            !details.threading &&
            !details.contextDraftId &&
            !details.contextThreadId &&
            (details.attachments?.length ?? 0) === 0
          ) {
            const locked = await acquireLock(draftId);
            if (!current()) return;
            if (locked) {
              idRef.current = draftId;
              freshRef.current = false;
              resumeAnyContextRef.current = false;
              recoverMissingRef.current = false;
              recoverExplicitlyRef.current = false;
              pendingOverrideRef.current = null;
              sawPendingRef.current = false;
              writableStoreRef.current = null;
              setWritableKey(null);
              restoreRef.current(
                snapshotToStoredDraft(snapshot, store.accountEmail),
              );
              if (!current()) return;
              setReadyKey(activeKey);
            }
          }
          return;
        }
        if (exactId) {
          const refuseExact = (
            message: string,
            reason: ExactDraftUnavailableReason = "unavailable",
          ): never => {
            sessionStorage.removeItem(`${storageKey}:exact`);
            exactUnavailableRef.current?.(reason);
            throw new Error(message);
          };
          const locked = await acquireLock(exactId);
          if (!current()) return;
          if (!locked)
            refuseExact("Local draft is already open.", "open-elsewhere");
          const snapshot = await store.read(exactId);
          if (!current()) return;
          if (!snapshot)
            return refuseExact("Selected local draft is unavailable.");
          sessionStorage.setItem(storageKey, exactId);
          removeSuspendedId(storageKey, exactId);
          if (!current()) return;
          idRef.current = exactId;
          freshRef.current = false;
          pendingOverrideRef.current = snapshot.pendingSend ?? null;
          restoreRef.current(snapshot);
          if (!current()) return;
          writableStoreRef.current = operationScope;
          setWritableKey(activeKey);
          setReadyKey(activeKey);
          return;
        }
        let id = freshRef.current ? null : sessionStorage.getItem(storageKey);
        let recovered: StoredMailComposeDraft | null | undefined;
        if (id && !(await acquireLock(id))) id = null;
        if (!id && recoverMissingRef.current && navigator.locks) {
          const markerlessReply =
            details.mode === "reply" && !details.contextDraftId;
          const tabSnapshot = markerlessReply
            ? readRecoverySnapshot(storageKey)
            : null;
          for (const candidate of await store.list()) {
            if (!current()) return;
            if (await acquireLock(candidate)) {
              const snapshot = await store.read(candidate);
              if (!current()) return;
              const matchesSelectedDraft = details.contextDraftId
                ? snapshot?.contextDraftId === details.contextDraftId
                : details.mode === "reply"
                  ? snapshot?.mode === "reply" &&
                    !!details.contextThreadId &&
                    (snapshot.threading?.threadId ??
                      snapshot.contextThreadId) === details.contextThreadId &&
                    !snapshot.contextDraftId &&
                    !snapshot.providerDraftId &&
                    !snapshot.pendingCreate
                  : details.mode !== "forward" ||
                    (snapshot != null && matchesForwardContext(snapshot));
              if (
                !snapshot ||
                belongsToThread(snapshot) ||
                !matchesForwardContext(snapshot) ||
                (markerlessReply &&
                  (snapshot.pendingSend ||
                    snapshot.providerMessageId ||
                    (tabSnapshot?.status === "ok" &&
                      tabSnapshot.snapshot.draftId === candidate &&
                      (tabSnapshot.snapshot.hasPendingSend ||
                        tabSnapshot.snapshot.providerMessageId)))) ||
                (!recoverExplicitlyRef.current && !matchesSelectedDraft)
              ) {
                releaseLock?.();
                releaseLock = undefined;
                continue;
              }
              id = candidate;
              recovered = snapshot;
              resumeAnyContextRef.current = true;
              break;
            }
          }
        }
        let generatedId = false;
        if (!id) {
          id = crypto.randomUUID();
          generatedId = true;
          if (!(await acquireLock(id)))
            throw new Error("Local draft is already open.");
        }
        if (!current()) return;
        sessionStorage.setItem(storageKey, id);
        freshRef.current = false;
        recoverMissingRef.current = false;
        recoverExplicitlyRef.current = false;
        idRef.current = id;
        const stored = recovered ?? (generatedId ? null : await store.read(id));
        if (!current()) return;
        const snapshotRead = readRecoverySnapshot(storageKey);
        if (snapshotRead.status === "unreadable") {
          clearRecoverySnapshot(storageKey);
          errorRef.current();
        }
        const snapshot =
          snapshotRead.status === "ok" ? snapshotRead.snapshot : null;
        const snapshotDraft =
          snapshot && snapshot.draftId === id
            ? snapshotToStoredDraft(snapshot, store.accountEmail, stored)
            : null;
        const saved =
          snapshotDraft &&
          snapshot &&
          (!stored ||
            (Number.isFinite(Date.parse(stored.updatedAt)) &&
              snapshot.savedAt >= Date.parse(stored.updatedAt)))
            ? snapshotDraft
            : stored;
        if (!saved && readSuspendedIds(storageKey).includes(id)) {
          removeSuspendedId(storageKey, id);
          errorRef.current();
          releaseLock?.();
          releaseLock = undefined;
          id = crypto.randomUUID();
          if (!(await acquireLock(id)))
            throw new Error("Local draft is already open.");
          idRef.current = id;
          sessionStorage.setItem(storageKey, id);
        }
        if (
          saved &&
          !(resumeAnyContextRef.current && belongsToThread(saved)) &&
          matchesForwardContext(saved) &&
          (resumeAnyContextRef.current ||
            (saved.contextDraftId ?? null) === (details.contextDraftId ?? null))
        ) {
          restoreRef.current(saved);
          removeSuspendedId(storageKey, id);
        } else if (saved) {
          releaseLock?.();
          releaseLock = undefined;
          idRef.current = crypto.randomUUID();
          if (!(await acquireLock(idRef.current)))
            throw new Error("Local draft is already open.");
          sessionStorage.setItem(storageKey, idRef.current);
        }
        if (!current()) return;
        resumeAnyContextRef.current = false;
        writableStoreRef.current = operationScope;
        setWritableKey(activeKey);
        setReadyKey(activeKey);
      } catch (err) {
        if (current()) {
          setFailed(true);
          errorRef.current();
          setReadyKey(activeKey);
        }
      }
    })();
    return () => {
      cancelled = true;
      void queueRef.current.finally(() => releaseLock?.());
    };
  }, [
    activeKey,
    storageKey,
    store.ready,
    store.read,
    store.list,
    liveScope,
    operationScope,
  ]);

  useEffect(() => {
    if (details.pendingSend) sawPendingRef.current = true;
    else if (sawPendingRef.current) {
      sawPendingRef.current = false;
      pendingOverrideRef.current = null;
    }
  }, [details.pendingSend]);

  useEffect(() => {
    if (
      !activeKey ||
      !storageKey ||
      readyKey !== activeKey ||
      !canSave ||
      !idRef.current
    ) {
      if (!activeKey && pendingSaveRef.current) {
        flushPendingSave();
      } else {
        cancelPendingSave();
      }
      return;
    }
    if (
      writableKey !== activeKey ||
      writableStoreRef.current !== operationScope
    ) {
      cancelPendingSave();
      return;
    }
    const attachmentsChanged =
      lastAttachmentsRef.current !== details.attachments;
    lastAttachmentsRef.current = details.attachments;
    writeRecoverySnapshot(storageKey, {
      draftId: idRef.current,
      scopeSignature: store.scopeSignature ?? "",
      to: draft.to,
      subject: draft.subject,
      body: draft.body,
      ...(draft.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
      cc: details.cc,
      bcc: details.bcc,
      mode: details.mode,
      replyAll: details.replyAll,
      contextDraftId: details.contextDraftId ?? null,
      contextThreadId: details.contextThreadId ?? null,
      providerDraftId: details.providerDraftId ?? null,
      providerMessageId: details.providerMessageId ?? null,
      threading: details.threading,
      pendingCreate: details.pendingCreate,
      pendingRecipients: details.pendingRecipients,
      hasAttachments: Boolean(details.attachments?.length),
      hasPendingSend: Boolean(details.pendingSend),
      providerUnsynced: Boolean(details.providerUnsynced),
      savedAt: Date.now(),
    });
    pendingSaveRef.current = {
      id: idRef.current,
      version: generationRef.current,
      storageKey,
      liveScope,
      operationScope,
      draft,
      details,
      save: store.save,
    };
    if (attachmentsChanged) {
      flushPendingSave();
      return;
    }
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      flushPendingSave();
    }, RECOVERY_SAVE_DEBOUNCE_MS);
  }, [
    activeKey,
    readyKey,
    writableKey,
    canSave,
    draft,
    details,
    storageKey,
    store.save,
    store.scopeSignature,
    liveScope,
    operationScope,
    cancelPendingSave,
    flushPendingSave,
  ]);

  const getOwner = useCallback(
    () => ({ generation: generationRef.current, draftId: idRef.current }),
    [],
  );

  return {
    getOwner,
    ready: Boolean(activeKey && readyKey === activeKey),
    recoveryPending: Boolean(
      activeKey && readyKey !== activeKey && !freshRef.current && !failed,
    ),
    failed,
    begin,
    reopenExact,
    clear,
    persistNow,
    persistNowIfReady,
    suspend,
  };
}
