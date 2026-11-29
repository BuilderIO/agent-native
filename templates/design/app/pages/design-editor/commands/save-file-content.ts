import { useActionMutation } from "@agent-native/core/client/hooks";
import {
  SAVE_ACTOR_CHANGED_ERROR_CODE,
  saveErrorCode,
} from "@shared/save-conflict";
import {
  sourceContentHash,
  sourceContentPatch,
} from "@shared/source-workspace";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { toast } from "sonner";

import {
  recordCanvasOutcome,
  runDetachedCanvasOperation,
  type CanvasOperationHandle,
  type CanvasOutcomeReason,
} from "@/lib/canvas-outcome-tracking";
import type { DesignSaveOutboxEntry } from "@/lib/design-save-outbox";
import { updateFileResultPersistedContent } from "@/lib/design-save-outbox";
import type { PatchProofState } from "@/pages/design-editor/command-types";
import type { FileContentSaveRequest } from "@/pages/design-editor/editor-state";
import {
  advanceLatestUnloadSaveBase,
  coalescePendingFileContentSave,
  prepareFileContentSaveKeepalive,
  shouldClearLatestUnloadSave,
} from "@/pages/design-editor/editor-state";
import {
  classifyDesignSaveFailure,
  designSaveErrorMessage,
  isContentPatchRejection,
  isDesignSaveSuccessConflict,
  patchProofStatusAfterPersistedSave,
  type DesignSaveFailureKind,
} from "@/pages/design-editor/save-failure";
import { mergeQueuedEdit } from "@/pages/design-editor/three-way-merge";

import { designMetadataQueryKey } from "../design-query-key";

const MAX_CONFLICT_MERGES = 3;
const KNOWN_SAVE_CONTENT_LIMIT = 24;
// A 409 means the server moved past the content this save was computed from.
// Merging needs that content back, and the request only carries its hash, so
// remember the contents this tab has sent or merged against, keyed by hash.
const knownSaveContents = new Map<string, string>();

function knownSaveContentKey(fileId: string, content: string): string {
  return `${fileId}\0${sourceContentHash(content)}`;
}

function rememberSaveContent(fileId: string, content: string): void {
  const key = knownSaveContentKey(fileId, content);
  knownSaveContents.delete(key);
  knownSaveContents.set(key, content);
  if (knownSaveContents.size > KNOWN_SAVE_CONTENT_LIMIT) {
    knownSaveContents.delete(knownSaveContents.keys().next().value!);
  }
}

/** Content this tab sent or merged against, by the hash a later save expects. */
export function knownSaveContentForHash(
  fileId: string,
  versionHash: string,
): string | undefined {
  return knownSaveContents.get(`${fileId}\0${versionHash}`);
}

export function __clearKnownSaveContentsForTests(): void {
  knownSaveContents.clear();
}

export interface SaveFileContentArgs {
  acknowledgeOutboxEntry: (entry: DesignSaveOutboxEntry) => Promise<void>;
  canEditDesignRef: RefObject<boolean>;
  createFileSaveOutboxEntry: (
    pending: FileContentSaveRequest,
  ) => DesignSaveOutboxEntry | null;
  designId?: string;
  fileSaveChainsRef: RefObject<Record<string, Promise<void>>>;
  fileSaveOutboxJournalPromisesRef?: RefObject<
    WeakMap<FileContentSaveRequest, Promise<boolean>>
  >;
  journalOutboxEntry: (entry: DesignSaveOutboxEntry) => Promise<boolean>;
  latestFileSaveForUnloadRef: RefObject<Record<string, FileContentSaveRequest>>;
  rollbackPendingLocalFileContent: (
    fileId: string,
    expectedContent: string,
  ) => void;
  markPendingLocalFileContent: (
    fileId: string,
    content: string,
    baseUpdatedAt?: string | null,
    identityMigrationSourceContent?: string,
    deferCollabReconcile?: boolean,
    identityMigrationRefused?: boolean,
  ) => void;
  /** The server content the file's first unsaved local edit was made from. */
  getPendingBaseContent?: (fileId: string) => string | undefined;
  /** Reads the file's current live content, the version a CAS write must match. */
  readLiveFileContent?: (fileId: string) => Promise<string>;
  onPersistedFileVersion?: (
    fileId: string,
    file: { content: string; updatedAt: string },
  ) => void;
  queryClient: QueryClient;
  setPatchProof: Dispatch<SetStateAction<PatchProofState | null>>;
  t: (key: string, options?: Record<string, unknown>) => string;
  updateFileMutation: Pick<
    ReturnType<typeof useActionMutation<undefined, undefined, "update-file">>,
    "mutateAsync"
  >;
  warnChangesWillRetry: () => void;
}

export interface QueueFileContentSaveArgs {
  canEditDesignRef: RefObject<boolean>;
  createFileSaveOutboxEntry: (
    pending: FileContentSaveRequest,
  ) => DesignSaveOutboxEntry | null;
  fileSaveOperationRevisionRef: RefObject<Record<string, number>>;
  fileSaveOutboxJournalPromisesRef: RefObject<
    WeakMap<FileContentSaveRequest, Promise<boolean>>
  >;
  fileSaveTimersRef: RefObject<Record<string, number>>;
  journalOutboxEntry: (entry: DesignSaveOutboxEntry) => Promise<boolean>;
  latestFileSaveForUnloadRef: RefObject<Record<string, FileContentSaveRequest>>;
  markPendingLocalFileContent: (
    fileId: string,
    content: string,
    baseUpdatedAt?: string | null,
    identityMigrationSourceContent?: string,
    deferCollabReconcile?: boolean,
  ) => void;
  operationSource: string;
  saveScope?: FileContentSaveRequest["saveScope"];
  pendingFileSavesRef: RefObject<Record<string, FileContentSaveRequest>>;
  saveFileContent: (
    pending: FileContentSaveRequest,
    outboxJournalPromise?: Promise<boolean>,
    onPersistedContent?: (acceptedContent: string) => void,
  ) => Promise<FileContentSaveCompletion | false>;
  setTimer: (callback: () => void, delayMs: number) => number;
  clearTimer: (timerId: number) => void;
}

export interface QueueFileContentSaveOptions {
  expectedVersionHash: string;
  syncCollab?: boolean;
  immediate?: boolean;
  identityMigrationSourceContent?: string;
  deferCollabReconcile?: boolean;
  onPersistedContent?: (acceptedContent: string) => void;
}

type FileContentSaveKeepaliveAttempt =
  | { accepted: true; completion: Promise<unknown> }
  | { accepted: false; completion: null };

export type FileContentSaveCompletion =
  | "persisted"
  | "conflict"
  | "retryable"
  | "failed";

export function runQueueFileContentSave(
  args: QueueFileContentSaveArgs,
  fileId: string,
  content: string,
  options: QueueFileContentSaveOptions,
): Promise<FileContentSaveCompletion | false> | void {
  const {
    canEditDesignRef,
    createFileSaveOutboxEntry,
    fileSaveOperationRevisionRef,
    fileSaveOutboxJournalPromisesRef,
    fileSaveTimersRef,
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    markPendingLocalFileContent,
    operationSource,
    saveScope,
    pendingFileSavesRef,
    saveFileContent,
    setTimer,
    clearTimer,
  } = args;
  if (!canEditDesignRef.current) return Promise.resolve(false);

  const queuedIdentityMigration = pendingFileSavesRef.current[fileId];
  const latestIdentityMigration = latestFileSaveForUnloadRef.current[fileId];
  const identityMigrationIsInFlight =
    options.identityMigrationSourceContent === undefined &&
    queuedIdentityMigration === undefined &&
    latestIdentityMigration?.identityMigrationSourceContent !== undefined;
  const expectedVersionHash = identityMigrationIsInFlight
    ? sourceContentHash(latestIdentityMigration.content)
    : options.expectedVersionHash;
  const operationRevision =
    (fileSaveOperationRevisionRef.current[fileId] ?? 0) + 1;
  fileSaveOperationRevisionRef.current[fileId] = operationRevision;
  const nextPending = coalescePendingFileContentSave(
    {
      id: fileId,
      content,
      syncCollab: options.syncCollab ?? true,
      operationSource,
      operationRevision,
      expectedVersionHash,
      saveScope,
      identityMigrationSourceContent: options.identityMigrationSourceContent,
      deferCollabReconcile: options.deferCollabReconcile,
    },
    pendingFileSavesRef.current[fileId],
  );
  const pending = {
    ...nextPending,
    unloadExpectedVersionHash:
      pendingFileSavesRef.current[fileId]?.unloadExpectedVersionHash ??
      latestFileSaveForUnloadRef.current[fileId]?.unloadExpectedVersionHash ??
      nextPending.expectedVersionHash,
  };
  markPendingLocalFileContent(
    fileId,
    content,
    undefined,
    options.identityMigrationSourceContent,
    options.deferCollabReconcile,
  );
  latestFileSaveForUnloadRef.current[fileId] = pending;

  const outboxEntry = createFileSaveOutboxEntry(pending);
  const outboxJournalPromise = outboxEntry
    ? journalOutboxEntry(outboxEntry)
    : Promise.resolve(false);
  fileSaveOutboxJournalPromisesRef.current.set(pending, outboxJournalPromise);

  if (options.immediate) {
    const timer = fileSaveTimersRef.current[fileId];
    if (timer) {
      clearTimer(timer);
      delete fileSaveTimersRef.current[fileId];
    }
    delete pendingFileSavesRef.current[fileId];
    return saveFileContent(
      pending,
      outboxJournalPromise,
      options.onPersistedContent,
    );
  }

  if (options.onPersistedContent) {
    throw new Error("Accepted-content callbacks require an immediate save");
  }

  pendingFileSavesRef.current[fileId] = pending;
  const timer = fileSaveTimersRef.current[fileId];
  if (timer) clearTimer(timer);
  fileSaveTimersRef.current[fileId] = setTimer(() => {
    const queued = pendingFileSavesRef.current[fileId];
    delete pendingFileSavesRef.current[fileId];
    delete fileSaveTimersRef.current[fileId];
    if (!queued) return;
    saveFileContent(
      queued,
      fileSaveOutboxJournalPromisesRef.current.get(queued),
    );
  }, 400);
}

export interface SaveFileContentKeepaliveArgs {
  acknowledgeOutboxEntry: (entry: DesignSaveOutboxEntry) => Promise<void>;
  createFileSaveOutboxEntry: (
    pending: FileContentSaveRequest,
  ) => DesignSaveOutboxEntry | null;
  journalOutboxEntry: (entry: DesignSaveOutboxEntry) => Promise<boolean>;
  latestFileSaveForUnloadRef: RefObject<Record<string, FileContentSaveRequest>>;
  outboxJournalPromise?: Promise<boolean>;
  sendKeepalive: (
    payload: Record<string, unknown>,
  ) => FileContentSaveKeepaliveAttempt;
}

export function runFileContentSaveKeepalive(
  {
    acknowledgeOutboxEntry,
    createFileSaveOutboxEntry,
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    outboxJournalPromise,
    sendKeepalive,
  }: SaveFileContentKeepaliveArgs,
  pending: FileContentSaveRequest,
) {
  const durableEntry = createFileSaveOutboxEntry(pending);
  const keepaliveEntry = createFileSaveOutboxEntry(
    prepareFileContentSaveKeepalive(pending),
  );
  if (!durableEntry || !keepaliveEntry) return;
  const journalPromise =
    outboxJournalPromise ?? journalOutboxEntry(durableEntry);
  (window as any).__saveTrace?.("explicit-keepalive",pending.id,pending.operationRevision);
  const attempt = sendKeepalive(keepaliveEntry.payload);
  if (!attempt.accepted) {
    void journalPromise.catch(() => {});
    return;
  }
  void attempt.completion
    .then(async (result: unknown) => {
      await journalPromise;
      const persistedContentMatches = updateFileResultPersistedContent(
        result,
        pending.content,
      );
      if (!persistedContentMatches) return;
      const resultInfo = result as { versionHash?: string } | undefined;
      const latest = latestFileSaveForUnloadRef.current[pending.id];
      if (shouldClearLatestUnloadSave(latest, pending)) {
        await acknowledgeOutboxEntry(durableEntry);
        delete latestFileSaveForUnloadRef.current[pending.id];
        return;
      }
      if (
        advanceLatestUnloadSaveBase(
          latest,
          pending,
          resultInfo?.versionHash ?? sourceContentHash(pending.content),
        )
      ) {
        const advancedOutboxEntry = latest
          ? createFileSaveOutboxEntry(latest)
          : null;
        if (advancedOutboxEntry) {
          await journalOutboxEntry(advancedOutboxEntry);
        }
      }
      await acknowledgeOutboxEntry(durableEntry);
    })
    .catch(() => {});
}

function isAccessRefusal(error: unknown): boolean {
  const status =
    error && typeof error === "object"
      ? (error as { status?: unknown }).status
      : undefined;
  return status === 401 || status === 403;
}

const SAVE_FAILURE_REASONS: Record<DesignSaveFailureKind, CanvasOutcomeReason> =
  {
    conflict: "conflict",
    "intentional-abort": "aborted",
    "invalid-html": "invalid_html",
    offline: "offline",
    unverified: "unverified",
    other: "error",
  };

export function runSaveFileContent(
  {
    acknowledgeOutboxEntry,
    canEditDesignRef,
    createFileSaveOutboxEntry,
    designId,
    fileSaveChainsRef,
    fileSaveOutboxJournalPromisesRef,
    journalOutboxEntry,
    latestFileSaveForUnloadRef,
    rollbackPendingLocalFileContent,
    markPendingLocalFileContent,
    getPendingBaseContent,
    readLiveFileContent,
    onPersistedFileVersion,
    queryClient,
    setPatchProof,
    t,
    updateFileMutation,
    warnChangesWillRetry,
  }: SaveFileContentArgs,
  pending: FileContentSaveRequest,
  outboxJournalPromise?: Promise<boolean>,
  onPersistedContent?: (acceptedContent: string) => void,
): Promise<FileContentSaveCompletion> {
  (window as any).__saveTrace?.("normal-save-start",pending.id,pending.operationRevision);
  if (!canEditDesignRef.current) {
    recordCanvasOutcome("save", "skipped", "no_edit_rights", { designId });
    return Promise.resolve("failed");
  }
  markPendingLocalFileContent(
    pending.id,
    pending.content,
    undefined,
    pending.identityMigrationSourceContent,
    pending.deferCollabReconcile,
  );
  latestFileSaveForUnloadRef.current[pending.id] = pending;
  const queuedOutboxEntry = createFileSaveOutboxEntry(pending);
  const durableOutboxJournal =
    outboxJournalPromise ??
    fileSaveOutboxJournalPromisesRef?.current.get(pending) ??
    (queuedOutboxEntry
      ? journalOutboxEntry(queuedOutboxEntry)
      : Promise.resolve(false));
  let outboxEntryJournaled = false;
  const knownBaseContent = (
    request: FileContentSaveRequest,
  ): string | undefined => {
    const remembered = knownSaveContents.get(
      `${request.id}\0${request.expectedVersionHash}`,
    );
    if (remembered !== undefined) return remembered;
    const pendingBase = getPendingBaseContent?.(request.id);
    return pendingBase !== undefined &&
      sourceContentHash(pendingBase) === request.expectedVersionHash
      ? pendingBase
      : undefined;
  };
  // Re-applies the edit this save carries onto the content the server holds
  // now. Null means it could not be merged exactly, which the caller must
  // surface as a conflict.
  const mergeIntoLiveContent = async (
    request: FileContentSaveRequest,
  ): Promise<FileContentSaveRequest | null> => {
    if (!readLiveFileContent) return null;
    const base = knownBaseContent(request);
    if (base === undefined) return null;
    let theirs: string;
    try {
      theirs = await readLiveFileContent(request.id);
      // coercion-ok: null is not success; the caller still rolls back and shows the save-conflict toast.
    } catch {
      return null;
    }
    rememberSaveContent(request.id, base);
    rememberSaveContent(request.id, theirs);
    const merged = mergeQueuedEdit({ base, mine: request.content, theirs });
    if (merged === null) return null;
    const theirsHash = sourceContentHash(theirs);
    const mergedRequest: FileContentSaveRequest = {
      ...request,
      content: merged,
      expectedVersionHash: theirsHash,
      unloadExpectedVersionHash: theirsHash,
    };
    if (latestFileSaveForUnloadRef.current[request.id] === request) {
      latestFileSaveForUnloadRef.current[request.id] = mergedRequest;
      markPendingLocalFileContent(
        request.id,
        merged,
        undefined,
        request.identityMigrationSourceContent,
        request.deferCollabReconcile,
      );
      const mergedOutboxEntry = createFileSaveOutboxEntry(mergedRequest);
      if (mergedOutboxEntry) {
        outboxEntryJournaled = await journalOutboxEntry(mergedOutboxEntry);
      }
    }
    return mergedRequest;
  };
  const attempt = async (
    pending: FileContentSaveRequest,
    mergesLeft: number,
    op: CanvasOperationHandle,
  ): Promise<FileContentSaveCompletion> => {
    // An identity migration is disposable. Never send a queued old snapshot
    // after a newer source publication or user edit has replaced it.
    if (
      pending.identityMigrationSourceContent !== undefined &&
      latestFileSaveForUnloadRef.current[pending.id] !== pending
    ) {
      if (queuedOutboxEntry)
        void acknowledgeOutboxEntry(queuedOutboxEntry).catch(() => {});
      op.skip("superseded");
      return "failed";
    }
    try {
      outboxEntryJournaled = await durableOutboxJournal;
      const expectedVersionHash = pending.expectedVersionHash;
      const outboxEntry = createFileSaveOutboxEntry(pending);
      // A mirror-only write sends the document: a patch on a moved base is a
      // 409, where the server skips a stale mirror instead.
      const patchBase =
        pending.syncCollab &&
        pending.identityMigrationSourceContent === undefined
          ? knownBaseContent(pending)
          : undefined;
      rememberSaveContent(pending.id, pending.content);
      (window as any).__saveTrace?.("normal-send",pending.id,pending.operationRevision);
      const request = {
        id: pending.id,
        expectedActorEmail: pending.saveScope?.actorEmail,
        syncCollab: pending.syncCollab,
        operationSource: pending.operationSource,
        operationRevision: pending.operationRevision,
        expectedVersionHash,
        ...(pending.identityMigrationSourceContent !== undefined
          ? { identityOnly: true }
          : {}),
      };
      const contentPatch =
        patchBase !== undefined
          ? sourceContentPatch(patchBase, pending.content)
          : undefined;
      // A server without contentPatch drops it and saves nothing, and a base
      // matched by a colliding hash gets a 422, so neither result is final.
      let result: unknown = contentPatch
        ? await updateFileMutation
            .mutateAsync({ ...request, contentPatch } as any)
            .catch((error: unknown) => {
              if (isContentPatchRejection(error)) return undefined;
              throw error;
            })
        : undefined;
      const patchResult = result as
        | { versionHash?: unknown; skippedStaleOperation?: boolean }
        | undefined;
      if (
        contentPatch === undefined ||
        (!patchResult?.skippedStaleOperation &&
          patchResult?.versionHash !== contentPatch.resultHash)
      ) {
        result = await updateFileMutation.mutateAsync({
          ...request,
          content: pending.content,
        } as any);
      }
      if (
        pending.identityMigrationSourceContent !== undefined &&
        latestFileSaveForUnloadRef.current[pending.id] !== pending
      ) {
        if (outboxEntry)
          void acknowledgeOutboxEntry(outboxEntry).catch(() => {});
        op.skip("superseded");
        return "failed";
      }
      const resultInfo = result as
        | {
            updated?: unknown;
            skippedStaleMirror?: boolean;
            skippedStaleOperation?: boolean;
            operationAlreadyApplied?: boolean;
            versionHash?: string;
            updatedAt?: unknown;
          }
        | undefined;
      // The file took this save earlier and has moved on since, so its hash is
      // not this content's. Nothing was lost; the editor drops its stale copy
      // and shows the file as it is now, with no conflict to report.
      if (
        resultInfo?.updated === true &&
        resultInfo.operationAlreadyApplied === true
      ) {
        if (outboxEntry)
          void acknowledgeOutboxEntry(outboxEntry).catch(() => {});
        rollbackPendingLocalFileContent(pending.id, pending.content);
        if (
          shouldClearLatestUnloadSave(
            latestFileSaveForUnloadRef.current[pending.id],
            pending,
          )
        ) {
          delete latestFileSaveForUnloadRef.current[pending.id];
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
        setPatchProof((prev) =>
          prev && prev.fileId === pending.id && prev.status === "queued"
            ? { ...prev, status: patchProofStatusAfterPersistedSave(true) }
            : prev,
        );
        op.succeed();
        return "persisted";
      }
      const persistedContentMatches = updateFileResultPersistedContent(
        resultInfo,
        pending.content,
        t("common.genericError"),
      );
      const latest = latestFileSaveForUnloadRef.current[pending.id];
      if (
        persistedContentMatches &&
        advanceLatestUnloadSaveBase(
          latest,
          pending,
          resultInfo?.versionHash ?? sourceContentHash(pending.content),
        )
      ) {
        const advancedOutboxEntry = latest
          ? createFileSaveOutboxEntry(latest)
          : null;
        if (advancedOutboxEntry) await journalOutboxEntry(advancedOutboxEntry);
      }
      if (
        persistedContentMatches &&
        pending.identityMigrationSourceContent !== undefined &&
        latestFileSaveForUnloadRef.current[pending.id] === pending
      ) {
        markPendingLocalFileContent(pending.id, pending.content);
      }
      // A save the server answered is settled even when it was rejected; a replay gets the same answer.
      if (outboxEntry) void acknowledgeOutboxEntry(outboxEntry).catch(() => {});
      if (persistedContentMatches && designId) {
        const designQueryKey = designMetadataQueryKey(designId);
        const persistedUpdatedAt =
          typeof resultInfo?.updatedAt === "string"
            ? resultInfo.updatedAt
            : undefined;
        if (persistedUpdatedAt !== undefined) {
          onPersistedFileVersion?.(pending.id, {
            content: pending.content,
            updatedAt: persistedUpdatedAt,
          });
        }
        queryClient.setQueryData(designQueryKey, (old: any) => {
          if (!old || typeof old !== "object" || !Array.isArray(old.files)) {
            return old;
          }
          return {
            ...old,
            files: old.files.map((file: { id?: unknown }) =>
              file.id === pending.id
                ? {
                    ...file,
                    contentBytes: new TextEncoder().encode(pending.content)
                      .byteLength,
                    ...(persistedUpdatedAt !== undefined
                      ? { updatedAt: persistedUpdatedAt }
                      : {}),
                  }
                : file,
            ),
          };
        });
        if (
          persistedUpdatedAt === undefined ||
          queryClient.isFetching({ queryKey: designQueryKey }) > 0
        ) {
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-design"],
          });
        }
      } else if (!persistedContentMatches) {
        rollbackPendingLocalFileContent(pending.id, pending.content);
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
      }
      if (isDesignSaveSuccessConflict(persistedContentMatches)) {
        toast.error(t("designEditor.toasts.saveConflict"), {
          id: `design-save-conflict:${pending.id}`,
          duration: 4000,
        });
      }
      if (
        persistedContentMatches &&
        onPersistedContent &&
        latestFileSaveForUnloadRef.current[pending.id] === pending
      ) {
        try {
          onPersistedContent(pending.content);
        } catch (error) {
          console.error("Accepted source publication callback failed", error);
        }
      }
      if (
        shouldClearLatestUnloadSave(
          latestFileSaveForUnloadRef.current[pending.id],
          pending,
        )
      ) {
        delete latestFileSaveForUnloadRef.current[pending.id];
      }
      setPatchProof((prev) => {
        if (!(prev && prev.fileId === pending.id && prev.status === "queued")) {
          return prev;
        }
        const status = patchProofStatusAfterPersistedSave(
          persistedContentMatches,
        );
        return status === "failed"
          ? {
              ...prev,
              status,
              error: t("designEditor.toasts.saveConflict"),
            }
          : { ...prev, status };
      });
      if (persistedContentMatches) op.succeed();
      else op.fail("stale_mirror");
      return persistedContentMatches ? "persisted" : "conflict";
    } catch (error) {
      if (saveErrorCode(error) === SAVE_ACTOR_CHANGED_ERROR_CODE) {
        op.skip("aborted");
        return outboxEntryJournaled ? "retryable" : "failed";
      }
      if (
        pending.identityMigrationSourceContent !== undefined &&
        latestFileSaveForUnloadRef.current[pending.id] !== pending
      ) {
        if (queuedOutboxEntry)
          void acknowledgeOutboxEntry(queuedOutboxEntry).catch(() => {});
        op.skip("superseded");
        return "failed";
      }
      // An identity migration carries no user edit; a refused one is dropped
      // quietly, and its marked pending entry stops the same source re-queuing.
      if (
        pending.identityMigrationSourceContent !== undefined &&
        isAccessRefusal(error)
      ) {
        markPendingLocalFileContent(
          pending.id,
          pending.content,
          undefined,
          pending.identityMigrationSourceContent,
          pending.deferCollabReconcile,
          true,
        );
        if (queuedOutboxEntry)
          void acknowledgeOutboxEntry(queuedOutboxEntry).catch(() => {});
        if (latestFileSaveForUnloadRef.current[pending.id] === pending) {
          delete latestFileSaveForUnloadRef.current[pending.id];
        }
        void queryClient.invalidateQueries({
          queryKey: ["action", "get-design"],
        });
        op.skip("no_edit_rights");
        return "failed";
      }
      const failureKind = classifyDesignSaveFailure(error, navigator.onLine);
      if (
        failureKind === "conflict" &&
        mergesLeft > 0 &&
        pending.identityMigrationSourceContent === undefined
      ) {
        const mergedRequest = await mergeIntoLiveContent(pending);
        if (mergedRequest) return attempt(mergedRequest, mergesLeft - 1, op);
      }
      if (failureKind === "conflict") {
        rollbackPendingLocalFileContent(pending.id, pending.content);
        if (latestFileSaveForUnloadRef.current[pending.id] === pending) {
          delete latestFileSaveForUnloadRef.current[pending.id];
        }
        const rejectedOutboxEntry = createFileSaveOutboxEntry(pending);
        if (rejectedOutboxEntry)
          void acknowledgeOutboxEntry(rejectedOutboxEntry).catch(() => {});
      }
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-design"],
      });
      if (failureKind === "offline" && outboxEntryJournaled) {
        warnChangesWillRetry();
      } else if (failureKind === "unverified" && outboxEntryJournaled) {
        toast.warning(t("visualEditor.saveRetrying"), {
          id: "design-save-outbox-warning",
        });
      } else if (failureKind === "offline") {
        toast.error(t("common.genericError"), {
          id: `design-save-error:${pending.id}`,
        });
      } else if (failureKind === "conflict") {
        toast.error(t("designEditor.toasts.saveConflict"), {
          id: `design-save-conflict:${pending.id}`,
        });
      } else if (failureKind !== "intentional-abort") {
        toast.error(designSaveErrorMessage(error) ?? t("common.genericError"), {
          id: `design-save-error:${pending.id}`,
        });
      }
      setPatchProof((prev) =>
        prev && prev.fileId === pending.id && prev.status === "queued"
          ? {
              ...prev,
              status: "failed",
              error:
                error instanceof Error
                  ? error.message
                  : t("common.genericError"),
            }
          : prev,
      );
      const keptForRetry =
        outboxEntryJournaled &&
        (failureKind === "offline" || failureKind === "unverified");
      if (failureKind === "intentional-abort") op.skip("aborted");
      else if (keptForRetry) {
        op.defer(
          failureKind === "unverified" ? "unverified" : "offline_queued",
        );
      } else op.fail(SAVE_FAILURE_REASONS[failureKind]);
      return keptForRetry
        ? "retryable"
        : failureKind === "conflict"
          ? "conflict"
          : "failed";
    }
  };
  const previous = fileSaveChainsRef.current[pending.id] ?? Promise.resolve();
  const current = previous
    .catch(() => {})
    .then(() =>
      runDetachedCanvasOperation(
        "save",
        (op) => attempt(pending, MAX_CONFLICT_MERGES, op),
        { designId },
      ),
    );
  const chain = current.then(() => {});
  fileSaveChainsRef.current[pending.id] = chain;
  void current.finally(() => {
    if (fileSaveChainsRef.current[pending.id] === chain) {
      delete fileSaveChainsRef.current[pending.id];
    }
  });
  return current;
}
