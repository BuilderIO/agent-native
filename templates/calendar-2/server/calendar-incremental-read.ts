/**
 * One calendar's event read, incremental when a sync token is held.
 *
 * The pure rules live in `calendar-sync-token.ts`; this is the piece that holds the state between
 * reads and drives a provider call, so the read path only has to ask for a calendar's events instead
 * of assembling the query, deciding whether it may be incremental, merging the page and handling an
 * expired token itself.
 *
 * The protocol, in order:
 * - no state: list the window (full), keep the events and the token the last page returns;
 * - state with a token: ask for changes only - Google rejects a window alongside a token - merge them
 * by id, drop what the provider reports cancelled, and keep the token from the last page;
 * - `410` (or an expired-token message): drop the state and do exactly one full listing, so the next
 * read can be incremental again. Any other failure propagates: a broken read must never be reported
 * as an empty calendar.
 *
 * The events handed back are always FILTERED to the requested window: a token read returns changes
 * since the token, which may sit far outside the window the caller is painting, and painting those
 * would put events on a day the user is not looking at.
 */
import {
  applyCalendarEventPage,
  calendarEventsQuery,
  emptyCalendarSyncState,
  tokenExpired,
  type CalendarEventLike,
  type CalendarSyncState,
} from "./calendar-sync-token.js";

export type CalendarReadPage = {
  items?: unknown;
  nextPageToken?: unknown;
  nextSyncToken?: unknown;
};

export type CalendarIncrementalReader = {
  get(connectionId: string, calendarId: string): CalendarSyncState | undefined;
  set(connectionId: string, calendarId: string, state: CalendarSyncState): void;
  clear(connectionId: string, calendarId: string): void;
  /** Drop every held state. Used by specs so one case's token cannot seed the next. */
  clearAll(): void;
};

export function createMemoryIncrementalReader(): CalendarIncrementalReader {
  const states = new Map<string, CalendarSyncState>();
  const key = (connectionId: string, calendarId: string) =>
    `${connectionId}::${calendarId}`;
  return {
    get: (connectionId, calendarId) =>
      states.get(key(connectionId, calendarId)),
    set: (connectionId, calendarId, state) => {
      states.set(key(connectionId, calendarId), state);
    },
    clear: (connectionId, calendarId) => {
      states.delete(key(connectionId, calendarId));
    },
    clearAll: () => {
      states.clear();
    },
  };
}

type ProviderTime = { dateTime?: unknown; date?: unknown };

/**
 * An event's span, read from EITHER shape it can arrive in.
 *
 * The normalized app shape is flat (`startAt`/`endAt`); the provider's own shape is nested
 * (`start.dateTime` for a timed event, `start.date` for an all-day one). Reading only the flat shape
 * made window filtering a silent no-op on the batch path - every event looked undatable and nothing
 * was ever filtered, so an incremental part's out-of-window changes could reach the payload.
 */
const timeOf = (
  event: CalendarEventLike,
): { start: number; end: number } | null => {
  const nested = (key: "start" | "end"): ProviderTime | null => {
    const value = event[key];
    return value && typeof value === "object" ? (value as ProviderTime) : null;
  };
  const read = (flat: unknown, nestedValue: ProviderTime | null): number => {
    if (typeof flat === "string") {
      const parsed = Date.parse(flat);
      if (Number.isFinite(parsed)) return parsed;
    }
    if (nestedValue) {
      for (const candidate of [nestedValue.dateTime, nestedValue.date]) {
        if (typeof candidate === "string") {
          const parsed = Date.parse(candidate);
          if (Number.isFinite(parsed)) return parsed;
        }
      }
    }
    return NaN;
  };
  const start = read(event.startAt, nested("start"));
  const end = read(event.endAt, nested("end"));
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return { start, end };
};

export function eventsInWindow(
  events: readonly CalendarEventLike[],
  fromIso: string,
  toIso: string,
): CalendarEventLike[] {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return [...events];
  return events.filter((event) => {
    if (event.status === "cancelled") return false;
    const span = timeOf(event);
    if (!span) return true;
    return span.start < to && span.end > from;
  });
}

/**
 * Read one calendar. `fetchPage` performs the provider call for the given query and returns the
 * parsed page; it may throw, including with a `410` for an expired token.
 */
export async function readCalendarIncrementally(input: {
  reader: CalendarIncrementalReader;
  connectionId: string;
  calendarId: string;
  from: string;
  to: string;
  maxResults: number;
  fetchPage: (
    query: Record<string, string | number | boolean | undefined>,
    mode: "full" | "incremental" | "full-continuation",
  ) => Promise<CalendarReadPage>;
  now?: number;
}): Promise<{ events: CalendarEventLike[]; incremental: boolean }> {
  const { reader, connectionId, calendarId, from, to, maxResults, fetchPage } =
    input;
  let state = reader.get(connectionId, calendarId) ?? emptyCalendarSyncState();
  let incremental = state.token !== null && state.token.length > 0;
  const mode = incremental ? "incremental" : "full";

  const page = await (async () => {
    try {
      return await fetchPage(
        calendarEventsQuery({ state, from, to, maxResults }),
        mode,
      );
    } catch (error) {
      if (!tokenExpired(error)) throw error;
      // The token expired: forget it and re-list once. This is the only case allowed to fall back.
      reader.clear(connectionId, calendarId);
      state = emptyCalendarSyncState();
      incremental = false;
      return fetchPage(
        calendarEventsQuery({ state, from, to, maxResults }),
        "full",
      );
    }
  })();

  const applied = applyCalendarEventPage(
    state,
    page,
    incremental ? "incremental" : "full",
  );
  reader.set(connectionId, calendarId, applied.state);
  return { events: eventsInWindow(applied.events, from, to), incremental };
}
