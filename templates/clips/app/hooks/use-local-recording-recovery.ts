import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { createElement, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import {
  fetchServerUploadStatus,
  isProcessingStuck,
  trashStaleServerRecordings,
} from "@/lib/local-recording-upload";
import {
  claimRecordingBackupLock,
  claimRecordingBackupOwner,
  deleteRecordingBackup,
  getRecordingBackupMeta,
  listRecordingBackupMetas,
  liveRecordingBackupIds,
  recordingBackupAvailable,
  selectRecoverableRecordingBackups,
  updateRecordingBackupMeta,
  verifyServerCopy,
  type RecordingBackupMeta,
} from "@/lib/recording-backup";

const RECOVERY_TOAST_ID = "clips-local-recording-recovery";

function RecoveryMessage({ messageKey }: { messageKey: string }) {
  const t = useT();
  return t(messageKey);
}

function recoveryMessage(messageKey: string) {
  return createElement(RecoveryMessage, { messageKey });
}

/** Rechecks while a copy's server row is still processing; the last repeats. */
const PROCESSING_RECHECK_MS = [15_000, 30_000, 60_000, 120_000, 300_000];

/** "Remind me tomorrow" hides a copy's prompt this long; the copy stays. */
const REMIND_LATER_MS = 24 * 60 * 60_000;
const RETAINED_COPY_REMINDER_AGE_MS = 7 * 24 * 60 * 60_000;

export interface LocalRecordingScan {
  /** Copies to offer: unfinished, ownerless, or kept after an upload. */
  pending: RecordingBackupMeta[];
  /**
   * Copies to look at again soon: their server row is still processing, or
   * it is proven but another tab held the copy when this scan tried to
   * delete it.
   */
  waitingOnServer: number;
}

/**
 * Delete a copy the server has proven it holds in full. The copy's Web Lock
 * is taken first, so a copy another tab is still using is never deleted, and
 * without Web Locks nothing is deleted at all.
 */
async function deleteConfirmedCopy(
  meta: RecordingBackupMeta,
): Promise<"deleted" | "busy" | "unavailable"> {
  const claim = await claimRecordingBackupLock(meta.recordingId);
  if (claim.status !== "held") return claim.status;
  try {
    // coercion-ok: copies from before stale tracking have no superseded rows.
    await trashStaleServerRecordings(meta.staleServerRecordingIds ?? []);
    await deleteRecordingBackup(meta.recordingId);
    return "deleted";
  } finally {
    claim.release();
  }
}

/**
 * The local copies that still need the user. A copy the server proves it
 * holds in full (exact bytes, matching duration) is deleted here, including
 * one kept after an earlier unproven upload; one it is still processing is
 * counted so the caller rechecks, until it has processed too long and is
 * offered. A "ready" status with no proof, or a copy that was cut short, is
 * offered rather than deleted. An ownerless copy whose server row this account
 * can read is stamped; any other ownerless copy comes back unstamped for an
 * explicit claim. A copy whose check fails is still offered: a failure never
 * hides a recording. A copy the user snoozed is left out until its time.
 */
export async function findLocalRecordingsToFinish(
  ownerEmail: string,
  nowMs = Date.now(),
  includeOldRetainedCopies = false,
): Promise<LocalRecordingScan> {
  const [metas, liveIds] = await Promise.all([
    listRecordingBackupMetas(),
    // coercion-ok: null is "liveness unknown"; without locks nothing is uploaded or deleted unclaimed.
    liveRecordingBackupIds().catch(() => null),
  ]);
  const pending: RecordingBackupMeta[] = [];
  const readyRetainedIds = new Set<string>();
  let waitingOnServer = 0;
  for (const meta of selectRecoverableRecordingBackups(metas, {
    liveIds,
    ownerEmail,
  })) {
    try {
      const serverId =
        meta.serverRecordingId ?? (meta.localOnly ? null : meta.recordingId);
      if (!serverId) {
        pending.push(meta);
        continue;
      }
      // coercion-ok: null is "server unreachable" (unlike { found: false }); the copy is still offered.
      const server = await fetchServerUploadStatus(serverId).catch(() => null);
      if (server?.found && server.status === "processing") {
        if (isProcessingStuck(meta, nowMs)) pending.push(meta);
        else waitingOnServer += 1;
        continue;
      }
      if (server?.found && server.status === "ready") {
        const whole =
          !!meta.completedAt &&
          !meta.incomplete &&
          meta.keptAfterUpload !== "partial";
        const proof = verifyServerCopy(server, {
          bytes: meta.bytes,
          durationMs: meta.durationMs,
        });
        if (whole && proof === "verified") {
          // A copy that could not be deleted is never hidden: it stays
          // offered, and one another tab held is checked again soon.
          const deleted = await deleteConfirmedCopy(meta);
          if (deleted !== "deleted") pending.push(meta);
          if (deleted === "busy") waitingOnServer += 1;
          continue;
        }
        const kept = !whole
          ? "partial"
          : proof === "mismatch"
            ? "mismatch"
            : "unverified";
        const claim = await claimRecordingBackupLock(meta.recordingId);
        if (claim.status !== "held") {
          if (claim.status === "busy") waitingOnServer += 1;
          else pending.push(meta);
          continue;
        }
        try {
          const current = await getRecordingBackupMeta(meta.recordingId);
          if (!current) continue;
          if (
            current.state !== meta.state ||
            current.serverRecordingId !== meta.serverRecordingId ||
            current.keptAfterUpload !== meta.keptAfterUpload ||
            current.keptAfterUploadAt !== meta.keptAfterUploadAt ||
            current.uploadedAt !== meta.uploadedAt ||
            current.bytes !== meta.bytes ||
            current.chunkCount !== meta.chunkCount ||
            current.durationMs !== meta.durationMs ||
            current.completedAt !== meta.completedAt ||
            current.incomplete !== meta.incomplete
          ) {
            pending.push(current);
            waitingOnServer += 1;
            continue;
          }
          readyRetainedIds.add(current.recordingId);
          const keptAfterUploadAt =
            current.keptAfterUpload === kept
              ? (current.keptAfterUploadAt ??
                current.uploadedAt ??
                current.completedAt ??
                current.savedAt)
              : new Date(nowMs).toISOString();
          pending.push(
            await updateRecordingBackupMeta(meta.recordingId, {
              state: "uploaded",
              keptAfterUpload: kept,
              keptAfterUploadAt,
            }),
          );
        } finally {
          claim.release();
        }
        continue;
      }
      if (server?.found && !meta.ownerEmail) {
        // The status route is owner-scoped, so reading the row proves the
        // copy was recorded under this account.
        pending.push(
          await claimRecordingBackupOwner(meta.recordingId, ownerEmail),
        );
        continue;
      }
      pending.push(meta);
    } catch (err) {
      console.warn(
        `[clips] checking local recording ${meta.recordingId} failed:`,
        err,
      );
      pending.push(meta);
    }
  }
  return {
    pending: pending.filter((meta) => {
      if (Date.parse(meta.remindAfter ?? "") > nowMs) return false;
      if (
        includeOldRetainedCopies ||
        !readyRetainedIds.has(meta.recordingId) ||
        (meta.keptAfterUpload !== "unverified" &&
          meta.keptAfterUpload !== "mismatch")
      ) {
        return true;
      }
      const retainedAt =
        meta.keptAfterUploadAt ??
        meta.uploadedAt ??
        meta.completedAt ??
        meta.savedAt;
      const retainedAtMs = Date.parse(retainedAt);
      return (
        !Number.isFinite(retainedAtMs) ||
        nowMs - retainedAtMs < RETAINED_COPY_REMINDER_AGE_MS
      );
    }),
    waitingOnServer,
  };
}

/** Stop prompting about a copy until tomorrow; the copy itself is kept. */
export async function remindLaterAboutLocalRecording(
  recordingId: string,
  nowMs = Date.now(),
): Promise<void> {
  await updateRecordingBackupMeta(recordingId, {
    remindAfter: new Date(nowMs + REMIND_LATER_MS).toISOString(),
  });
}

/**
 * Scan now, again with backoff while any copy's server row is processing,
 * and again whenever the page becomes visible. `onError` receives a scan
 * that could not read the local copies at all, which is never "nothing to
 * recover".
 */
export function watchLocalRecordings(
  ownerEmail: string,
  handlers: {
    onResult: (scan: LocalRecordingScan) => void;
    onError: (error: unknown, retry: () => void) => void;
    onRetryAvailable?: (retry: () => void) => void;
  },
  delaysMs: readonly number[] = PROCESSING_RECHECK_MS,
  includeOldRetainedCopies = false,
): () => void {
  let stopped = false;
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scan = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    void findLocalRecordingsToFinish(
      ownerEmail,
      Date.now(),
      includeOldRetainedCopies,
    ).then(
      (result) => {
        if (stopped) return;
        handlers.onResult(result);
        if (result.waitingOnServer > 0) {
          const delay = delaysMs[Math.min(attempt, delaysMs.length - 1)];
          attempt += 1;
          timer = setTimeout(scan, delay);
        } else {
          attempt = 0;
        }
      },
      (error: unknown) => {
        if (!stopped) handlers.onError(error, scan);
      },
    );
  };
  const onVisible = () => {
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "visible"
    ) {
      attempt = 0;
      scan();
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisible);
  }
  handlers.onRetryAvailable?.(scan);
  scan();
  return () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}

/**
 * Offer one local copy for upload. The action re-checks the copy's Web Lock
 * when clicked, because the prompt can stay open while another tab takes the
 * copy. An ownerless copy always opens the recorder's explicit claim step.
 */
export function offerLocalRecording(options: {
  meta: Pick<
    RecordingBackupMeta,
    "recordingId" | "ownerEmail" | "keptAfterUpload" | "state"
  >;
  t: ReturnType<typeof useT>;
  navigate: (path: string) => unknown;
  onFinish?: (recordingId: string) => void;
}): void {
  const { meta, navigate, onFinish } = options;
  const unclaimed = !meta.ownerEmail;
  // Uploaded and kept, or still processing on the server.
  const kept = !!meta.keptAfterUpload || meta.state === "uploaded";
  toast.warning(
    unclaimed
      ? recoveryMessage("recordRoute.unclaimedRecording")
      : kept
        ? recoveryMessage("recordRoute.keptCopyWaiting")
        : recoveryMessage("recordRoute.unfinishedRecording"),
    {
      id: RECOVERY_TOAST_ID,
      duration: Infinity,
      closeButton: true,
      position: "bottom-center",
      cancel: {
        label: recoveryMessage("recordRoute.remindTomorrow"),
        onClick: () => {
          void remindLaterAboutLocalRecording(meta.recordingId).catch(
            (err: unknown) => {
              console.warn("[clips] could not snooze the reminder:", err);
            },
          );
        },
      },
      action: {
        label:
          unclaimed || kept
            ? recoveryMessage("recordRoute.reviewRecording")
            : recoveryMessage("recordRoute.finishUpload"),
        onClick: () => {
          void (async () => {
            // coercion-ok: null is "liveness unknown"; the recorder claims the lock before it acts.
            const live = await liveRecordingBackupIds().catch(() => null);
            if (live?.has(meta.recordingId)) {
              toast.info(
                recoveryMessage("recordRoute.localRecordingOpenElsewhere"),
              );
              return;
            }
            if (onFinish && !unclaimed) {
              onFinish(meta.recordingId);
              return;
            }
            void navigate(
              `/record?localRecording=${encodeURIComponent(meta.recordingId)}`,
            );
          })();
        },
      },
    },
  );
}

/**
 * While the app shell or an idle recorder is mounted, offer to finish any
 * recording left in this browser. The toast id keeps it to one prompt.
 */
export function useLocalRecordingRecovery(
  enabled = true,
  /** Finish in place; the recorder uses this so no route load is needed. */
  onFinish?: (recordingId: string) => void,
  includeOldRetainedCopies = false,
) {
  const t = useT();
  const navigate = useNavigate();
  const { session } = useSession();
  const ownerEmail = session?.email ?? null;
  const retryRef = useRef<(() => void) | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (!enabled) {
      toast.dismiss(RECOVERY_TOAST_ID);
      return;
    }
    if (!ownerEmail || !recordingBackupAvailable()) return;
    const stop = watchLocalRecordings(
      ownerEmail,
      {
        onRetryAvailable: (retry) => {
          retryRef.current = retry;
        },
        onResult: ({ pending }) => {
          const newest = pending.length > 0 ? pending[0] : undefined;
          if (newest === undefined) {
            toast.dismiss(RECOVERY_TOAST_ID);
            return;
          }
          offerLocalRecording({
            meta: newest,
            t,
            navigate,
            ...(onFinishRef.current
              ? {
                  onFinish: (recordingId: string) =>
                    onFinishRef.current?.(recordingId),
                }
              : {}),
          });
        },
        onError: (error) => {
          console.warn("[clips] local recording recovery scan failed:", error);
          toast.error(
            recoveryMessage("recordRoute.savedRecordingsUnreadable"),
            {
              id: RECOVERY_TOAST_ID,
              duration: Infinity,
              closeButton: true,
              cancel: undefined,
              action: {
                label: recoveryMessage("recordRoute.tryAgain"),
                onClick: () => retryRef.current?.(),
              },
            },
          );
        },
      },
      PROCESSING_RECHECK_MS,
      includeOldRetainedCopies,
    );
    return () => {
      retryRef.current = null;
      stop();
    };
  }, [enabled, includeOldRetainedCopies, navigate, ownerEmail, t]);
}
