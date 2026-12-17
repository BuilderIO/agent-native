export const MAIL_READ_FRESHNESS_MS = 60_000;

/**
 * The mirror's completion stamp as epoch milliseconds.
 *
 * `mail2_sync_accounts.last_synced_at` is a `bigint` in number mode, so the
 * driver hands back a number. Coercing it with `new Date(String(stamp))` — what
 * this file did first — produces an Invalid Date, so the gate never opened and
 * every read still synced. A string is only accepted when it parses; anything
 * else means "unknown", which is never fresh.
 */
export function freshnessStampFromRow(stamp: unknown): number | null {
  if (stamp === null || stamp === undefined) return null;
  if (typeof stamp === "number") return Number.isFinite(stamp) ? stamp : null;
  if (stamp instanceof Date) {
    const ms = stamp.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof stamp === "string") {
    const trimmed = stamp.trim();
    // A numeric string is epoch milliseconds, not a date string.
    if (/^-?\d+$/u.test(trimmed)) {
      const ms = Number(trimmed);
      return Number.isFinite(ms) ? ms : null;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** True when the mirror was refreshed inside the window and can serve a read. */
export function isMirrorFresh(
  lastSyncedAt: unknown,
  now: number = Date.now(),
  windowMs: number = MAIL_READ_FRESHNESS_MS,
): boolean {
  const stamp = freshnessStampFromRow(lastSyncedAt);
  if (stamp === null) return false;
  const age = now - stamp;
  // A stamp in the future means a clock skew or a bad row; do not trust it.
  if (age < 0) return false;
  return age < windowMs;
}
