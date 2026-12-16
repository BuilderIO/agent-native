import type {
  InboxPushWatch,
  InboxSyncMetadata,
} from "../../shared/inbox-threads.js";
import { INBOX_SYNC_POLL_MS } from "../../shared/inbox-threads.js";

/**
 * Gmail watch renewals run every 6h (`WATCH_RENEW_INTERVAL_MS` in mail-jobs).
 * Two missed renewals mean the watch is no longer being kept alive, so the
 * account falls back to the short poll instead of going stale silently.
 */
const PUSH_WATCH_STALE_MS = 12 * 60 * 60_000;

type WatchRow = {
  lastWatchRenewedAt: number | null;
  /**
   * The push generation the last completed sync observed. A watch can be
   * renewed while nothing ever arrives (no Pub/Sub subscription, or a
   * subscription pointed at the wrong URL), so renewal alone is not evidence
   * that pushes are being delivered.
   */
  lastPushGeneration?: number | null;
};

/**
 * `lastWatchRenewedAt` is only ever written when push is configured, so a
 * null value covers both "no push configured" and "never renewed".
 *
 * A renewed watch only counts as active once a push has actually reached the
 * account (`lastPushGeneration > 0`). Treating a renewal as an active watch
 * when no push ever arrives slowed the inbox poll to 60 s while nothing was
 * delivering invalidations, so new mail and settled archives both waited on
 * that window instead of the 20 s fallback.
 */
export function pushWatchState(row: WatchRow, now: number): InboxPushWatch {
  const renewed =
    row.lastWatchRenewedAt != null &&
    now - row.lastWatchRenewedAt < PUSH_WATCH_STALE_MS;
  const delivered = (row.lastPushGeneration ?? 0) > 0;
  return renewed && delivered ? "active" : "fallback";
}

/** How old a steady account's last sync may be before a poll syncs it again. */
export function steadyPollMaxAgeMs(row: WatchRow, now: number): number {
  return pushWatchState(row, now) === "active"
    ? INBOX_SYNC_POLL_MS.pushActive
    : INBOX_SYNC_POLL_MS.fallback;
}

/** Add the push-watch state to the sync metadata returned to the client. */
export function withPushWatch(
  metadata: InboxSyncMetadata,
  row: WatchRow,
  now: number,
): InboxSyncMetadata {
  return { ...metadata, pushWatch: pushWatchState(row, now) };
}
