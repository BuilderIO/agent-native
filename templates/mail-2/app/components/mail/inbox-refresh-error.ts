import { actionErrorCode } from "@agent-native/core/client/hooks";
import { useEffect, useRef, useState } from "react";

import { isMailReadCancelled } from "../../lib/mail-read-cancellation";

/**
 * How long a retryable refresh failure must last, while rows are on screen,
 * before the list says it is showing saved mail. The local store retries these
 * by itself every poll, so one failed poll between two good ones is not a
 * state the reader should see: flipping the banner on every poll is the
 * flashing "Showing saved mail" bar. How old the mail actually is comes from
 * the server's sync state (MailSyncState.staleSince), not from one request.
 */
export const TRANSIENT_REFRESH_SETTLE_MS = 2 * 60_000;

const TRANSIENT_CODES = new Set([
  "gmail_background_deferred",
  "gmail_sync_pending",
  "gmail_rate_limited",
  "gmail_unavailable",
]);

/** A refresh failure the store retries on its own (store busy, 429, 5xx, network). */
export function isTransientRefreshError(error: unknown): boolean {
  if (!error) return false;
  const code = actionErrorCode(error);
  if (code && TRANSIENT_CODES.has(code)) return true;
  if (typeof error !== "object") return false;
  const record = error as { status?: unknown; statusCode?: unknown };
  const status = Number(record.status ?? record.statusCode);
  if (Number.isFinite(status)) {
    return status === 0 || status === 429 || status >= 500;
  }
  // A dropped connection or an aborted fetch carries no status.
  const name = (error as { name?: unknown }).name;
  return (
    !code &&
    (name === "TypeError" ||
      name === "AbortError" ||
      name === "ModifyError" ||
      name === "UnknownError" ||
      name === "TransactionInactiveError")
  );
}

/**
 * Decides whether a refresh failure is shown, given when its failure streak
 * started. Non-transient failures, and any failure with no rows to fall back
 * on, show at once; a transient one shows only after it has lasted
 * TRANSIENT_REFRESH_SETTLE_MS.
 */
export function settledRefreshError<E>(
  error: E | null | undefined,
  input: {
    hasRows: boolean;
    streakStartedAt: number | null;
    now: number;
    /**
     * Whether a retryable failure waits out the settle window. The inbox has an
     * interval poll that retries behind the reader, so one failed poll stays
     * hidden; a folder read has no interval poll behind it, so its failure is
     * shown right away instead of leaving cached rows looking live.
     */
    deferTransient?: boolean;
  },
): E | null {
  if (!error || isMailReadCancelled(error)) return null;
  if (
    !input.hasRows ||
    !isTransientRefreshError(error) ||
    input.deferTransient === false
  )
    return error;
  if (input.streakStartedAt === null) return null;
  return input.now - input.streakStartedAt >= TRANSIENT_REFRESH_SETTLE_MS
    ? error
    : null;
}

/**
 * The refresh error the list banners use. The streak survives error objects
 * being replaced on each failed poll and ends on the first success.
 */
export function useSettledRefreshError<E>(
  error: E | null | undefined,
  hasRows: boolean,
  scopeKey?: string,
  options?: { deferTransient?: boolean },
): E | null {
  const refreshError = isMailReadCancelled(error) ? null : error;
  const deferTransient = options?.deferTransient !== false;
  const streak = useRef<{
    scope: string | undefined;
    startedAt: number | null;
  }>({
    scope: scopeKey,
    startedAt: null,
  });
  const [, rerender] = useState(0);
  if (streak.current.scope !== scopeKey) {
    streak.current = { scope: scopeKey, startedAt: null };
  }
  if (!refreshError) streak.current.startedAt = null;
  else if (streak.current.startedAt === null)
    streak.current.startedAt = Date.now();
  const shown = settledRefreshError(refreshError, {
    hasRows,
    streakStartedAt: streak.current.startedAt,
    now: Date.now(),
    deferTransient,
  });
  const waiting = deferTransient && Boolean(refreshError) && !shown;
  useEffect(() => {
    if (!waiting || streak.current.startedAt === null) return;
    const remaining =
      streak.current.startedAt + TRANSIENT_REFRESH_SETTLE_MS - Date.now() + 50;
    const timer = setTimeout(
      () => rerender((value) => value + 1),
      Math.max(0, remaining),
    );
    return () => clearTimeout(timer);
  }, [waiting, scopeKey]);
  return shown;
}

const LIST_BLOCKING_CODES = new Set([
  "gmail_paused",
  "gmail_reconnect_required",
]);

export function inboxQueryErrorBlocksList(
  failed: boolean,
  error: unknown,
  hasRows: boolean,
): boolean {
  if (!failed) return false;
  if (isMailReadCancelled(error)) return false;
  if (!hasRows) return true;
  const code = actionErrorCode(error);
  return code !== undefined && LIST_BLOCKING_CODES.has(code);
}

export function localInboxErrorBlocksList(
  error: unknown,
  hasRows: boolean,
  listSettled: boolean,
  storeMayHoldRows = false,
): boolean {
  if (!error || hasRows) return false;
  if (isMailReadCancelled(error)) return false;
  return !((listSettled || storeMayHoldRows) && isTransientRefreshError(error));
}
