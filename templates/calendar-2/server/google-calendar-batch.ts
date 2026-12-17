import {
  calendarRetryDelay,
  parseCalendarRetryAfter,
} from "./calendar-throttle-cooldown.js";

// A read that has to finish inside one a2a call can't wait out Google's quota,
// so retries stop once the next wait would overrun this.
const BATCH_RETRY_BUDGET_MS = 15_000;

export class CalendarBatchRateLimitError extends Error {
  readonly retryAfterMs: number | undefined;
  readonly rateLimitSource:
    | "calendar-cooldown"
    | "provider-governor"
    | "provider-response"
    | "provider-batch-part";
  // False when the provider runtime already retried to its own bound; asking
  // again would multiply its attempts instead of waiting out the limit.
  readonly retryable: boolean;
  readonly partial:
    | { parsed: EventBatchParse; throttled: number[] }
    | undefined;

  constructor(
    options: {
      retryAfterMs?: number | undefined;
      rateLimitSource?: CalendarBatchRateLimitError["rateLimitSource"];
      retryable?: boolean;
      partial?: { parsed: EventBatchParse; throttled: number[] } | undefined;
    } = {},
  ) {
    super("Calendar event batch was rate limited.");
    this.retryAfterMs = options.retryAfterMs;
    this.rateLimitSource = options.rateLimitSource ?? "provider-batch-part";
    this.retryable = options.retryable ?? true;
    this.partial = options.partial;
  }
}

export async function retryCalendarBatch<T>(
  read: () => Promise<T>,
  budgetMs = BATCH_RETRY_BUDGET_MS,
  pace?: (delayMs: number) => Promise<number>,
): Promise<T> {
  const startedAt = Date.now();
  for (let attempt = 0; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      // A throttle that came from the provider's own response is never re-polled here. Retrying it a
      // second later IS the immediate re-poll: while 403s climbed it multiplied Events.List (3 calls
      // per throttle, 200.2/min on 353f88f). The read path owns ONE cooldown for every throttling
      // shape, so this ladder must let the failure out instead of spending its own attempt.
      if (
        !(error instanceof CalendarBatchRateLimitError) ||
        !error.retryable ||
        error.rateLimitSource === "provider-response" ||
        attempt >= 2
      )
        throw error;
      let delay = calendarRetryDelay(error.retryAfterMs, attempt, 1000);
      if (Date.now() - startedAt + delay > budgetMs) throw error;
      if (pace) delay = await pace(delay);
      if (Date.now() - startedAt + delay > budgetMs) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function partRetryAfterMs(part: string): number | undefined {
  const raw = /(?:^|\r?\n)Retry-After:\s*([^\r\n]+)/i.exec(part)?.[1]?.trim();
  return parseCalendarRetryAfter(raw);
}

export function calendarLimitReason(reason: unknown) {
  if (typeof reason !== "string") return;
  if (/^(?:quotaExceeded|dailyLimitExceeded)$/i.test(reason)) return "quota";
  if (/^(?:userRateLimitExceeded|rateLimitExceeded)$/i.test(reason))
    return "rate";
  return undefined;
}

// Only the reason identifies a limit. A usageLimits domain or a message
// mentioning quotas does not override an actual permission denial.
export function calendarResponseLimit(text: string) {
  let rate: "rate" | undefined;
  for (const [, reason] of text.matchAll(/"reason"\s*:\s*"([^"]*)"/gi)) {
    const limit = calendarLimitReason(reason);
    if (limit === "quota") return limit;
    if (limit) rate = limit;
  }
  return rate;
}

export function hasInvalidCalendarSyncToken(text: string): boolean {
  return /invalidSyncToken|fullSyncRequired|\binvalid sync token\b|\bsync token (?:is )?(?:invalid|expired)\b/i.test(
    text,
  );
}

function formEncode(
  query: Record<string, string | number | boolean | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return params.toString();
}

export function createEventBatch(
  calendarIds: string[],
  query: Record<string, string | number | boolean | undefined>,
  boundary: string,
  /**
 * Per-calendar query overrides. An incremental read needs a different request per calendar - one
 * that carries `syncToken` instead of the shared window - so the batch can no longer assume every
 * part shares one query. Google rejects `syncToken` combined with `timeMin`/`timeMax`, so a
 * calendar with an override gets exactly the override's params and nothing from the shared query.
 */
  overrides?: Record<
    string,
    Record<string, string | number | boolean | undefined>
  >,
): string {
  const shared = formEncode(query);
  return (
    calendarIds
      .map((id, index) => {
        const override = overrides?.[id];
        const params = override ? formEncode(override) : shared;
        return [
          `--${boundary}`,
          "Content-Type: application/http",
          `Content-ID: <${index}>`,
          "",
          `GET /calendar/v3/calendars/${encodeURIComponent(id)}/events?${params} HTTP/1.1`,
          "",
          "",
        ].join("\r\n");
      })
      .join("") + `--${boundary}--\r\n`
  );
}

/**
 * One batch answers up to 32 calendars, and three different things can happen to a part. Keeping
 * them apart is what stops the caller re-fetching a calendar one-by-one:
 *
 * - `results` — a 2xx part, page 1 included. A paginated part keeps its page 1 HERE, next to the
 * token, so the continuation reads page 2 onward instead of re-reading page 1.
 * - `failures` — a permanent non-2xx part (forbidden, notFound, 5xx). Typed and terminal: the
 * calendar is unreadable for this refresh, not "not fetched yet", so it is never re-polled.
 * - `continuations` — the token to continue from, with the items that came before it.
 *
 * A rate-limited part still throws `CalendarBatchRateLimitError`: a throttle is not a failure and
 * must not be reported as an unreadable calendar.
 */
export type EventBatchParse = {
  results: Array<unknown[] | undefined>;
  failures: Array<{
    index: number;
    status: number;
    reason: string | undefined;
  }>;
  continuations: Array<{
    index: number;
    items: unknown[];
    nextPageToken: string;
  }>;
  /**
 * The `nextSyncToken` each 2xx part returned, by part index. A batch part is a whole page run of
 * one calendar's list, so the token that makes the NEXT read incremental is per part, not per batch;
 * without it here the caller can never persist one and every read stays a full window listing.
 */
  syncTokens: Array<string | undefined>;
  /**
 * Parts whose sync token Google rejected as expired (410). This is NOT a failure: it means the
 * calendar must be listed in full once more. Reporting it as a failure turned an expired token into
 * an unreadable calendar that stayed empty, which is the worst possible answer.
 */
  expired: number[];
};

export function parseEventBatch(
  contentType: string,
  body: string,
  count: number,
  incrementalParts: readonly boolean[] = [],
): EventBatchParse | undefined {
  const boundary = /(?:^|;)\s*boundary=(?:"([^"\r\n]+)"|([^;\s]+))/i.exec(
    contentType,
  );
  if (!/^multipart\/mixed\b/i.test(contentType) || !boundary) return undefined;
  const parts = body.split(`--${boundary[1] ?? boundary[2]}`);
  if (!parts[parts.length - 1]?.trim().startsWith("--")) return undefined;
  const results: Array<unknown[] | undefined> = Array(count).fill(undefined);
  const failures: EventBatchParse["failures"] = [];
  const continuations: EventBatchParse["continuations"] = [];
  const seen = new Set<number>();
  const throttled: number[] = [];
  const syncTokens: Array<string | undefined> = Array(count).fill(undefined);
  const expired: number[] = [];
  let retryAfterMs: number | undefined;
  let quotaExceeded = false;
  for (const part of parts.slice(1, -1)) {
    const id = /(?:^|\r?\n)Content-ID:\s*<response-(\d+)>/i.exec(part);
    const status = /(?:^|\r?\n)HTTP\/\d(?:\.\d)?\s+(\d{3})[^\r\n]*\r?\n/i.exec(
      part,
    );
    if (!id || !status) return undefined;
    const index = Number(id[1]);
    if (
      !Number.isSafeInteger(index) ||
      index < 0 ||
      index >= count ||
      seen.has(index)
    )
      return undefined;
    seen.add(index);
    const limit = Number(status[1]) === 403 && calendarResponseLimit(part);
    if (Number(status[1]) === 429 || limit) {
      if (limit === "quota") quotaExceeded = true;
      throttled.push(index);
      const delay = partRetryAfterMs(part);
      if (delay !== undefined)
        retryAfterMs = Math.max(retryAfterMs ?? 0, delay);
      continue;
    }
    if (Number(status[1]) === 410) {
      expired.push(index);
      continue;
    }
    if (Number(status[1]) < 200 || Number(status[1]) >= 300) {
      // Terminal for this refresh. Recorded so the caller marks the calendar unreadable instead of
      // re-fetching it individually, which is the extra Events.List traffic row 572 tracks.
      const reason =
        Number(status[1]) === 400 && hasInvalidCalendarSyncToken(part)
          ? "invalidSyncToken"
          : /"reason"\s*:\s*"([^"]+)"/.exec(part)?.[1];
      failures.push({ index, status: Number(status[1]), reason });
      continue;
    }
    const afterStatus = part.slice(status.index + status[0].length);
    const separator = /\r?\n\r?\n/.exec(afterStatus);
    if (!separator) return undefined;
    let data: unknown;
    try {
      data = JSON.parse(
        afterStatus.slice(separator.index + separator[0].length),
      );
    } catch {
      failures.push({
        index,
        status: Number(status[1]),
        reason: "unreadable-response",
      });
      continue;
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      failures.push({
        index,
        status: Number(status[1]),
        reason: "unreadable-response",
      });
      continue;
    }
    const page = data as Record<string, unknown>;
    const validToken = (token: unknown) =>
      token === undefined || (typeof token === "string" && token.length > 0);
    if (!validToken(page.nextPageToken) || !validToken(page.nextSyncToken)) {
      failures.push({
        index,
        status: Number(status[1]),
        reason: "unreadable-response",
      });
      continue;
    }
    if (!("items" in page) && !incrementalParts[index]) continue;
    const items = "items" in page ? page.items : [];
    if (
      !Array.isArray(items) ||
      !items.every(
        (item: unknown) =>
          item !== null &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          typeof (item as Record<string, unknown>).id === "string" &&
          Boolean((item as Record<string, unknown>).id),
      )
    ) {
      failures.push({
        index,
        status: Number(status[1]),
        reason: "unreadable-response",
      });
      continue;
    }
    results[index] = items;
    if (typeof page.nextSyncToken === "string")
      syncTokens[index] = page.nextSyncToken;
    if (typeof page.nextPageToken === "string")
      continuations.push({
        index,
        items,
        nextPageToken: page.nextPageToken,
      });
  }
  if (throttled.length) {
    throw new CalendarBatchRateLimitError({
      retryAfterMs,
      // Account quotas cannot recover on the short per-part retry ladder.
      retryable: !quotaExceeded && seen.size === count,
      partial:
        seen.size === count
          ? {
              parsed: { results, failures, continuations, syncTokens, expired },
              throttled,
            }
          : undefined,
    });
  }
  return seen.size === count
    ? { results, failures, continuations, syncTokens, expired }
    : undefined;
}
