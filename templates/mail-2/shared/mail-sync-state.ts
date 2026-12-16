import type { InboxCatchUp, InboxSyncMetadata } from "./inbox-threads.js";

export type MailSyncPhase =
  | "syncing"
  | "catching-up"
  | "stalled"
  | "ready"
  | "paused-retrying"
  | "error"
  | "needs-reauth";

export interface MailFailedWriteGroup {
  kind: string;
  count: number;
  oldestAt: number;
  uncertain: boolean;
}

export interface MailSyncState {
  accountEmail: string;
  phase: MailSyncPhase;
  /** Whether the mirror holds the whole mailbox or only the newest pages. */
  coverage: "recent" | "complete" | null;
  lastSyncedAt: number | null;
  /** Epoch ms when a paused sync tries again by itself. */
  retryAt: number | null;
  errorCode: string | null;
  /** Whether a "Retry" control helps (error or paused). */
  retryable: boolean;
  /** Queued or in-flight writes (archive, label, send...) not yet in Gmail. */
  pendingWrites: number;
  /** Writes that failed and need the person's attention. */
  failedWrites: number;
  failedWriteGroups: MailFailedWriteGroup[];
  catchUp: InboxCatchUp | null;
  /**
   * When the store last matched Gmail, once that is older than
   * MAIL_STORE_STALE_AFTER_MS while the phase still reads "ready"; otherwise
   * null. A store that old is saved mail, never presented as current.
   */
  staleSince: number | null;
  /**
   * Set while the first fill is still paging through the mailbox on its own
   * and healthy (not paused, failing or needing reauth). The banner shows the
   * count moving and offers no retry; null once the backfill is done or stuck.
   */
  backfill: { running: true; conversationsSynced: number } | null;
}

/** Past three missed one-minute polls the store is shown as saved mail. */
export const MAIL_STORE_STALE_AFTER_MS = 3 * 60_000;

export function deriveMailSyncState(input: {
  accountEmail: string;
  sync: InboxSyncMetadata;
  backoff: { remainingMs: number; code: string } | null;
  pendingWrites: number;
  failedWrites: number;
  failedWriteGroups?: MailFailedWriteGroup[];
  now?: number;
}): MailSyncState {
  const { sync, backoff } = input;
  const now = input.now ?? Date.now();
  const phase: MailSyncPhase =
    sync.status === "needs_reauth"
      ? "needs-reauth"
      : backoff
        ? "paused-retrying"
        : sync.status === "error"
          ? sync.errorCode === "gmail_rate_limited"
            ? "paused-retrying"
            : "error"
          : sync.catchUp
            ? sync.catchUp.state === "stalled"
              ? "stalled"
              : "catching-up"
            : sync.status === "initial" || sync.status === "syncing"
              ? "syncing"
              : "ready";
  return {
    accountEmail: input.accountEmail,
    phase,
    coverage: sync.coverage,
    lastSyncedAt: sync.lastSyncedAt,
    retryAt:
      backoff && phase === "paused-retrying" ? now + backoff.remainingMs : null,
    errorCode:
      phase === "paused-retrying"
        ? (backoff?.code ?? sync.errorCode ?? "gmail_rate_limited")
        : phase === "error" || phase === "needs-reauth"
          ? (sync.errorCode ?? "gmail_sync_failed")
          : null,
    retryable:
      phase === "error" || phase === "paused-retrying" || phase === "stalled",
    pendingWrites: input.pendingWrites,
    failedWrites: input.failedWrites,
    failedWriteGroups: input.failedWriteGroups ?? [],
    catchUp: sync.catchUp ?? null,
    staleSince:
      phase !== "error" &&
      phase !== "needs-reauth" &&
      sync.lastSyncedAt !== null &&
      now - sync.lastSyncedAt > MAIL_STORE_STALE_AFTER_MS
        ? sync.lastSyncedAt
        : null,
    backfill:
      sync.backfill && (phase === "ready" || phase === "syncing")
        ? {
            running: true,
            conversationsSynced: sync.backfill.conversationsSynced,
          }
        : null,
  };
}
