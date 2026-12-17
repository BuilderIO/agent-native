const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);
const MAX_TRANSIENT_RETRIES = 8;
const MAX_NAMED_RETRY_AFTER_MS = 20_000;
const MAX_BACKOFF_MS = 12_000;

/**
 * Google answers a throttled read two different ways, and only one of them was recognised.
 *
 * - `429` is the ordinary rate-limit answer.
 * - **403 with `reason: rateLimitExceeded` (or userRateLimitExceeded / usageLimits / quotaExceeded /
 * dailyLimitExceeded) is also a throttle**, and it is the shape the served build actually gets: the
 * Labs reads climbed 1.4 → 4.9 → 13.1 redirects/min because a 403 throttle was treated as a plain
 * failure, so the read kept its normal refresh interval and kept retrying into the limit.
 *
 * Anything else that is 403 (forbidden, notFound) is NOT a throttle and must not be backed off as
 * one: that calendar needs to be marked unreadable, not retried on a timer.
 */
const RATE_LIMIT_403_REASONS = [
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "usageLimits",
  "quotaExceeded",
  "dailyLimitExceeded",
] as const;

/**
 * The four failure shapes a calendar read can end on, kept DISTINCT so a caller cannot treat one as
 * another. A rate-limit 403 and a plain 403 both arrive as 403, but only the first is a throttle:
 * backing the second off on a timer hides an unreadable calendar, and retrying it can never succeed.
 * `429` and a rate-limit `403` throttle the same way, so they share ONE cooldown.
 */
export type CalendarReadFailure =
  | { kind: "rateLimited429"; retryAfterMs?: number }
  | { kind: "rateLimited403"; reason: string; retryAfterMs?: number }
  | { kind: "forbidden"; reason?: string }
  | { kind: "transient"; status?: number; retryAfterMs?: number }
  | { kind: "terminal"; status?: number };

const RATE_LIMIT_403_REASON_PATTERN = new RegExp(
  `"?(${RATE_LIMIT_403_REASONS.join("|")})"?`,
);

function failureText(error: unknown): string {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : null;
  return [
    record?.reason,
    record?.errorCode,
    record?.details,
    typeof (error as Error)?.message === "string"
      ? (error as Error).message
      : "",
  ]
    .filter((value) => value !== undefined && value !== null)
    .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
    .join(" ");
}

function isCalendarReadTimeout(error: unknown): boolean {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : null;
  return (
    record?.errorCode === "calendar_event_read_timeout" ||
    record?.code === "calendar_event_read_timeout" ||
    record?.name === "AbortError" ||
    record?.name === "TimeoutError"
  );
}

/** Classify a calendar read failure. Never collapses a throttle into a plain 403. */
export function classifyCalendarReadFailure(
  error: unknown,
): CalendarReadFailure {
  const status = errorField(error, "status") ?? errorField(error, "statusCode");
  const retryAfterMs = errorField(error, "retryAfterMs");
  if (status === 429) {
    return {
      kind: "rateLimited429",
      ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    };
  }
  if (status === 403) {
    const match = RATE_LIMIT_403_REASON_PATTERN.exec(failureText(error));
    if (match) {
      return {
        kind: "rateLimited403",
        reason: match[1]!,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
      };
    }
    return {
      kind: "forbidden",
      ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    };
  }
  if (status !== undefined && TRANSIENT_STATUSES.has(status)) {
    return {
      kind: "transient",
      status,
      ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    };
  }
  if (status === undefined && isCalendarReadTimeout(error)) {
    return {
      kind: "transient",
      ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
    };
  }
  return { kind: "terminal", ...(status === undefined ? {} : { status }) };
}

/** ONE cooldown for every throttling shape; nothing for a forbidden or terminal failure. */
export function calendarReadCooldownMs(
  failure: CalendarReadFailure,
  failureCount = 0,
): number {
  if (failure.kind === "forbidden" || failure.kind === "terminal") return 0;
  const step = Math.min(1_000 * 2 ** failureCount, MAX_BACKOFF_MS);
  const backoff = Math.round(step / 2 + (Math.random() * step) / 2);
  const named = failure.retryAfterMs ?? 0;
  return Math.max(backoff, Math.min(named, MAX_NAMED_RETRY_AFTER_MS));
}

/**
 * Whether a calendar read failure means the CONNECTION needs attention (an auth failure), as opposed
 * to a transport or throttle failure that a Retry can clear. Row 588: the read-error panel offers
 * "Reconnect Google Calendar" whenever a reconnectable connection exists, so a blocked or throttled
 * read rendered a false reconnect. Only a connection-level failure should reach that action.
 */
export function isCalendarConnectionFailure(error: unknown): boolean {
  if (isCalendarConnectionRequiredError(error)) return true;
  const failure = classifyCalendarReadFailure(error);
  if (failure.kind === "forbidden") return true;
  return failure.kind === "terminal" && failure.status === 401;
}

export function isCalendarSessionError(error: unknown): boolean {
  const failure = classifyCalendarReadFailure(error);
  return failure.kind === "terminal" && failure.status === 401;
}

export function isCalendarRateLimitError(error: unknown): boolean {
  const kind = classifyCalendarReadFailure(error).kind;
  return kind === "rateLimited429" || kind === "rateLimited403";
}

export function calendarRateLimitRetryAt(
  error: unknown,
  failedAt: number,
): number | undefined {
  const failure = classifyCalendarReadFailure(error);
  if (failure.kind !== "rateLimited429" && failure.kind !== "rateLimited403")
    return undefined;
  const details = (
    error as { details?: { rateLimitSource?: unknown; retryAfterMs?: unknown } }
  ).details;
  const remaining = details?.retryAfterMs;
  if (
    failure.kind === "rateLimited429" &&
    details?.rateLimitSource === "calendar-cooldown" &&
    typeof remaining === "number" &&
    Number.isSafeInteger(remaining) &&
    remaining > 0
  )
    return failedAt + Math.max(remaining, failure.retryAfterMs ?? 0);
  return failedAt + Math.max(30_000, failure.retryAfterMs ?? 0);
}

export function calendarPayloadAfterReadFailure<T>(
  payload: T | undefined,
  paused: boolean,
  rateLimited: boolean,
): T | undefined {
  return paused && !rateLimited ? undefined : payload;
}

/** Whether a provider failure carries a Google rate-limit reason (in a field or its message). */
export function hasRateLimitReason(error: unknown): boolean {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : null;
  const candidates = [
    record?.reason,
    record?.errorCode,
    record?.details,
    typeof (error as Error)?.message === "string"
      ? (error as Error).message
      : "",
  ];
  const text = candidates
    .filter((value) => value !== undefined && value !== null)
    .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
    .join(" ");
  return RATE_LIMIT_403_REASONS.some((reason) =>
    new RegExp(`"?${reason}"?`).test(text),
  );
}

function errorField(
  error: unknown,
  key: "status" | "statusCode" | "retryAfterMs",
) {
  const record = error as Record<string, unknown> | null | undefined;
  const details = record?.details;
  const value =
    record?.[key] ??
    (details && typeof details === "object"
      ? (details as Record<string, unknown>)[key]
      : undefined);
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

export function shouldRetryCalendarEventRead(
  failureCount: number,
  error: unknown,
): boolean {
  if (isCalendarPausedError(error)) return false;
  if (isCalendarConnectionRequiredError(error)) return false;
  // A throttle is answered by backing off, not by an immediate re-poll.
  if (isCalendarRateLimitError(error)) return false;
  const status = errorField(error, "status") ?? errorField(error, "statusCode");
  const code =
    (error as { errorCode?: unknown; code?: unknown } | null)?.errorCode ??
    (error as { code?: unknown } | null)?.code;
  const retryableRead = code === "google_calendar_read_retryable";
  const timedOut = isCalendarReadTimeout(error);
  if (status === undefined && !retryableRead && !timedOut)
    return failureCount < 2;
  if (
    !retryableRead &&
    !timedOut &&
    (status === undefined || !TRANSIENT_STATUSES.has(status))
  )
    return false;
  const retryAfterMs = errorField(error, "retryAfterMs");
  if (retryAfterMs !== undefined && retryAfterMs > MAX_NAMED_RETRY_AFTER_MS) {
    return false;
  }
  return failureCount < MAX_TRANSIENT_RETRIES;
}

export function calendarEventReadRetryDelay(
  failureCount: number,
  error: unknown,
): number {
  const step = Math.min(1_000 * 2 ** failureCount, MAX_BACKOFF_MS);
  const backoff = Math.round(step / 2 + (Math.random() * step) / 2);
  return Math.max(
    backoff,
    Math.min(errorField(error, "retryAfterMs") ?? 0, MAX_NAMED_RETRY_AFTER_MS),
  );
}

export function isCalendarPausedError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (("errorCode" in error && error.errorCode === "google_calendar_paused") ||
      ("code" in error && error.code === "google_calendar_paused"))
  );
}

export function isCalendarConnectionRequiredError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (("errorCode" in error && error.errorCode === "connection_required") ||
      ("code" in error && error.code === "connection_required"))
  );
}
