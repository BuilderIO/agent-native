import { calendarSyncUnavailable } from "./calendar-sync-flight.js";
import { createSyncLeaseBackend } from "./calendar-sync-state-store.js";


/** How long an owner is left alone after a throttle when the provider gives no Retry-After. */
export const CALENDAR_THROTTLE_COOLDOWN_MS = 30_000;

/**
 * The longest the in-request backoff waits before retrying. The cooldown above is
 * for the reads that come after; a visible load cannot sit for 30 seconds, so the
 * retry itself is a short step out of the burst.
 */
export const CALENDAR_THROTTLE_RETRY_MAX_MS = 2_000;

type CooldownEntry = { until: number; confirmedUntil?: number };

const cooldowns = new Map<string, CooldownEntry>();

// Short in-request pacing uses the same lease. Only a full throttle observed
// here proves that a waiting reader has already served part of the minimum.
export function hasConfirmedCalendarThrottle(
  owner: string,
  now = Date.now(),
): boolean {
  return (cooldowns.get(owner)?.confirmedUntil ?? 0) > now;
}

export function noteCalendarThrottle(
  owner: string,
  retryAfterMs?: number | undefined,
  now = Date.now(),
): number {
  const requested =
    typeof retryAfterMs === "number" && Number.isFinite(retryAfterMs)
      ? Math.max(0, retryAfterMs)
      : CALENDAR_THROTTLE_COOLDOWN_MS;
  const duration = Math.max(requested, CALENDAR_THROTTLE_COOLDOWN_MS);
  const previous = cooldowns.get(owner);
  const until = Math.max(previous?.until ?? 0, now + duration);
  cooldowns.set(owner, {
    until,
    confirmedUntil: Math.max(previous?.confirmedUntil ?? 0, now + duration),
  });
  return until - now;
}

/** Milliseconds left before this owner may be read again; 0 when it may be read now. */
export function calendarThrottleRemaining(
  owner: string,
  now = Date.now(),
): number {
  const entry = cooldowns.get(owner);
  if (!entry) return 0;
  const remaining = entry.until - now;
  if (remaining <= 0) {
    cooldowns.delete(owner);
    return 0;
  }
  return remaining;
}

/** A cooldown that has run out is forgotten, so a long-lived instance does not keep stale owners. */
export function clearExpiredCalendarThrottles(now = Date.now()): void {
  for (const [owner, entry] of cooldowns)
    if (entry.until <= now) cooldowns.delete(owner);
}

export function resetCalendarThrottlesForTests(): void {
  cooldowns.clear();
}

const cooldownRecord = (connectionId: string) => ({
  ownerEmail: "",
  connectionId,
  calendarId: "account",
});

export function parseCalendarRetryAfter(
  value: unknown,
  now = Date.now(),
): number | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const seconds = Number(value);
  const delayMs = Number.isFinite(seconds)
    ? seconds * 1000
    : Date.parse(value) - now;
  return Number.isSafeInteger(Math.ceil(delayMs))
    ? Math.max(0, delayMs)
    : undefined;
}

export function calendarRetryDelay(
  retryAfterMs: number | undefined,
  attempt: number,
  baseMs: number,
): number {
  return Math.ceil(
    Math.max(retryAfterMs ?? 0, baseMs * 2 ** attempt) + Math.random() * baseMs,
  );
}

export async function paceCalendarThrottle(
  owner: string,
  durationMs: number,
): Promise<number> {
  const startedAt = Date.now();
  const until = Math.max(
    cooldowns.get(owner)?.until ?? 0,
    startedAt + durationMs,
  );
  cooldowns.set(owner, { ...cooldowns.get(owner), until });
  const backend = await createSyncLeaseBackend().catch(calendarSyncUnavailable);
  const remaining = await backend
    .noteCooldown(cooldownRecord(owner), durationMs)
    .catch(calendarSyncUnavailable);
  const durableUntil = Date.now() + remaining;
  const currentUntil = Math.max(cooldowns.get(owner)?.until ?? 0, durableUntil);
  cooldowns.set(owner, { ...cooldowns.get(owner), until: currentUntil });
  return Math.max(remaining, currentUntil - Date.now()) + 1;
}

export async function persistCalendarThrottle(
  owner: string,
  now = Date.now(),
): Promise<number> {
  const remaining = calendarThrottleRemaining(owner, now);
  return remaining > 0 ? paceCalendarThrottle(owner, Math.ceil(remaining)) : 0;
}

export async function calendarThrottleRemainingDurable(
  owner: string,
  now = Date.now(),
): Promise<number> {
  const backend = await createSyncLeaseBackend().catch(calendarSyncUnavailable);
  const remaining = await backend
    .remainingCooldown(cooldownRecord(owner))
    .catch(calendarSyncUnavailable);
  const current = calendarThrottleRemaining(owner, now);
  if (remaining <= current) return current;
  cooldowns.set(owner, { ...cooldowns.get(owner), until: now + remaining });
  return remaining;
}
