/**
 * Per-connection, per-calendar incremental read state.
 *
 * Google's `nextSyncToken` is what makes a refresh cheap: instead of listing the whole window again,
 * the read asks for only what changed since. The token is per CALENDAR, so the read path cannot build
 * one shared query for a batch of calendars - it needs this map to decide which parts are incremental.
 *
 * Kept in memory and bounded: a token is a performance hint, never correctness data. Losing one costs
 * one full window listing, which is exactly what every read did before. A `410 Gone` from Google means
 * the token expired, and the only correct response is to drop it and re-list once.
 */

export type CalendarSyncEntry = {
  token: string;
  /** Epoch ms when the token was last confirmed usable. */
  updatedAt: number;
};

const MAX_ENTRIES = 512;
const entries = new Map<string, CalendarSyncEntry>();

const keyOf = (connectionId: string, calendarId: string) =>
  `${connectionId}::${calendarId}`;

export function getCalendarSyncToken(
  connectionId: string,
  calendarId: string,
): string | null {
  if (!connectionId || !calendarId) return null;
  const entry = entries.get(keyOf(connectionId, calendarId));
  return entry ? entry.token : null;
}

export function setCalendarSyncToken(
  connectionId: string,
  calendarId: string,
  token: unknown,
  now: number = Date.now(),
): boolean {
  if (!connectionId || !calendarId) return false;
  if (typeof token !== "string" || token.length === 0) return false;
  const key = keyOf(connectionId, calendarId);
  entries.delete(key);
  entries.set(key, { token, updatedAt: now });
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next();
    if (oldest.done) break;
    entries.delete(oldest.value);
  }
  return true;
}

export function clearCalendarSyncToken(
  connectionId: string,
  calendarId: string,
): boolean {
  if (!connectionId || !calendarId) return false;
  return entries.delete(keyOf(connectionId, calendarId));
}

/** The overrides a batch needs so each calendar with a token reads incrementally. */
export function incrementalBatchQuery(
  connectionId: string,
  calendarIds: readonly string[],
): Record<string, Record<string, string | number | boolean>> {
  const overrides: Record<
    string,
    Record<string, string | number | boolean>
  > = {};
  for (const calendarId of calendarIds) {
    const token = getCalendarSyncToken(connectionId, calendarId);
    // A token read carries no window: Google rejects syncToken with timeMin/timeMax.
    if (token) overrides[calendarId] = { syncToken: token };
  }
  return overrides;
}

/** Test-only reset so one spec cannot leak tokens into another. */
export function resetCalendarSyncStore(): void {
  entries.clear();
}
