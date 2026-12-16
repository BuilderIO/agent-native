/**
 * A row Gmail refused with a retryable error (queued again with a retry time,
 * or claimed by a flush that has not finished) is a pending change, not a
 * failure: the caller keeps the optimistic state and re-flushes at
 * `nextAttemptAt`. A row that was never attempted (held behind an earlier
 * operation) has no error code and is not reported as retrying.
 */
export function pendingOutboxRetry(
  item:
    | {
        status: string;
        nextAttemptAt?: number | undefined;
        lastErrorCode?: string | undefined;
      }
    | undefined,
  now: number = Date.now(),
): { nextAttemptAt: number } | null {
  if (
    !item ||
    !item.lastErrorCode ||
    (item.status !== "queued" && item.status !== "processing")
  )
    return null;
  return { nextAttemptAt: Math.max(item.nextAttemptAt ?? 0, now) };
}
