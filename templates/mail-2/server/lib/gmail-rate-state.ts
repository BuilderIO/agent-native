/**
 * Per-mailbox Gmail quota state, keyed by `gmailThreadConcurrencyKey`.
 *
 * Two independent pieces, both in process memory (a cold start forgets them,
 * which only costs one more attempt):
 * - `lastExceededQuotaAt`: the next sync fans out serially until a sync
 *   finishes without a quota error.
 * - the rate breaker: while open, background Gmail calls are refused before
 *   any network request. Foreground calls never consult it.
 */
// Original: A:136395 runSerially after quota; A:132185 RATE_LIMITING breaker.
export const GMAIL_BREAKER_MIN_MS = 5_000;
export const GMAIL_BREAKER_JITTER_MS = 5_000;
export const GMAIL_BREAKER_CAP_MS = 60_000;

type RateState = { lastExceededQuotaAt?: number; breakerUntil?: number };

const states = new Map<string, RateState>();
const clock = {
  now: (): number => Date.now(),
  random: (): number => Math.random(),
};

/** Test seam: replaces the clock and jitter source; call with no argument to restore. */
export function setGmailRateClockForTest(
  overrides: Partial<typeof clock> = {},
): void {
  clock.now = overrides.now ?? (() => Date.now());
  clock.random = overrides.random ?? (() => Math.random());
  states.clear();
}

/** A background call exhausted its attempts on a quota error: trip the breaker. */
export function recordGmailQuotaExceeded(
  key: string,
  retryAfterMs?: number,
): void {
  const now = clock.now();
  const wait =
    retryAfterMs && retryAfterMs > 0
      ? retryAfterMs
      : GMAIL_BREAKER_MIN_MS + clock.random() * GMAIL_BREAKER_JITTER_MS;
  const state = states.get(key) ?? {};
  state.lastExceededQuotaAt = now;
  state.breakerUntil = Math.max(
    state.breakerUntil ?? 0,
    now + Math.min(wait, GMAIL_BREAKER_CAP_MS),
  );
  states.set(key, state);
}

/** A sync failed on a quota error; the next one runs serially. Does not touch the breaker. */
export function markGmailQuotaExceeded(key: string): void {
  const state = states.get(key) ?? {};
  state.lastExceededQuotaAt = clock.now();
  states.set(key, state);
}

/** Milliseconds the breaker stays open, or undefined when background calls may go out. */
export function gmailBreakerRemainingMs(key: string): number | undefined {
  const state = states.get(key);
  if (state?.breakerUntil === undefined) return undefined;
  const remaining = state.breakerUntil - clock.now();
  if (remaining > 0) return remaining;
  delete state.breakerUntil;
  return undefined;
}

/** True when the last sync hit a quota error and has not been followed by a clean one. */
export function gmailSyncRunsSerially(key: string): boolean {
  return states.get(key)?.lastExceededQuotaAt !== undefined;
}

/** A sync finished without a quota error. */
export function clearGmailQuotaExceeded(key: string): void {
  const state = states.get(key);
  if (state) delete state.lastExceededQuotaAt;
}
