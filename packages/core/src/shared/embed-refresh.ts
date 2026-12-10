/**
 * The least time between two asks to a source app for a fresh copy of one
 * resource kept in a page (a chart, a screen, a slide): an hour.
 */
export const EMBED_COPY_REFRESH_INTERVAL_MS = 60 * 60_000;

/**
 * Whether a page should ask the source app again for a fresh copy of a
 * resource it keeps: the copy is at least `intervalMs` old, and nobody asked
 * for it within `intervalMs` either. An ask that left the copy as it was,
 * because nothing had changed or the source refused, still counts, so it
 * isn't repeated every time the page opens. A copy with no readable date is
 * due; an ask recorded later than `now`, as after a clock change, is ignored.
 */
export function isEmbedCopyDue(args: {
  copiedAt: string;
  lastAskedAt?: number | null;
  now: number;
  intervalMs?: number;
}): boolean {
  const {
    copiedAt,
    lastAskedAt = null,
    now,
    intervalMs = EMBED_COPY_REFRESH_INTERVAL_MS,
  } = args;
  if (
    lastAskedAt !== null &&
    lastAskedAt <= now &&
    now - lastAskedAt < intervalMs
  ) {
    return false;
  }
  const copied = Date.parse(copiedAt);
  return Number.isNaN(copied) || now - copied >= intervalMs;
}
