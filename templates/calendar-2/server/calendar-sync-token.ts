/**
 * Incremental calendar read state.
 *
 * Every refresh of a calendar used to be a full `Events.List` over the window, which is the
 * dominant upstream cost this app makes. An incremental read keeps the last `nextSyncToken` per
 * calendar and asks Google for only what changed since; the changed page is merged into the events
 * we already hold. Google answers `410 Gone` once a token expires, and that is the only case that
 * has to fall back to one full listing.
 *
 * This module is the pure part (what to keep, what to merge, when a full resync is required) so the
 * read path stays thin and the rules are testable without a provider.
 */

export type CalendarEventLike = Record<string, unknown> & {
  id?: unknown;
  status?: unknown;
};

export type CalendarSyncState = {
  /** Google's `nextSyncToken` for this calendar, absent until a full listing provided one. */
  token: string | null;
  /** Events currently held for the calendar window, keyed by event id. */
  events: Map<string, CalendarEventLike>;
};

export function emptyCalendarSyncState(): CalendarSyncState {
  return { token: null, events: new Map() };
}

/**
 * Whether this calendar can be refreshed incrementally. A read without a token must be a full
 * listing: Google rejects `syncToken` combined with `timeMin`/`timeMax`, so a token read carries no
 * window.
 */
export function canReadIncrementally(state: CalendarSyncState): boolean {
  return typeof state.token === "string" && state.token.length > 0;
}

/**
 * Whether a failed incremental read means the token is no longer usable. Google answers `410 Gone`
 * (status or error code) for an expired token; that is the single case that may fall back to one
 * full listing. Anything else is a real failure and must not silently become a full re-list.
 */
export function tokenExpired(error: unknown): boolean {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : null;
  const status = record?.status ?? record?.statusCode ?? record?.code;
  if (status === 410 || status === "410") return true;
  const message =
    typeof error === "string"
      ? error
      : typeof record?.message === "string"
        ? record.message
        : "";
  return (
    /\b410\b/.test(message) ||
    /sync token (?:is )?(?:invalid|expired)/i.test(message)
  );
}

/**
 * The query for one read. A full listing is bounded by the window; an incremental read passes only
 * the token, because Google rejects a window alongside it.
 */
export function calendarEventsQuery(input: {
  state: CalendarSyncState;
  from: string;
  to: string;
  maxResults: number;
}): Record<string, string | number | boolean | undefined> {
  if (canReadIncrementally(input.state)) {
    return {
      singleEvents: true,
      maxResults: input.maxResults,
      pageToken: undefined,
      syncToken: input.state.token ?? undefined,
    };
  }
  return {
    singleEvents: true,
    maxResults: input.maxResults,
    timeMin: input.from,
    timeMax: input.to,
  };
}

/**
 * Apply one response page.
 *
 * A full listing replaces what we hold; an incremental page merges by id and removes events the
 * provider reports as cancelled, which is how Google reports a deletion in an incremental read.
 * The new token is kept only when the page is the last one (`nextPageToken` absent) and it actually
 * carries a `nextSyncToken`.
 */
export function applyCalendarEventPage(
  state: CalendarSyncState,
  page: {
    items?: unknown;
    nextPageToken?: unknown;
    nextSyncToken?: unknown;
  },
  mode: "full" | "incremental" | "full-continuation",
): {
  state: CalendarSyncState;
  events: CalendarEventLike[];
  tokenUpdated: boolean;
} {
  const items = Array.isArray(page.items) ? page.items : [];
  const events =
    mode === "full"
      ? new Map<string, CalendarEventLike>()
      : new Map(state.events);
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const event = raw as CalendarEventLike;
    const id = typeof event.id === "string" ? event.id : null;
    if (!id) continue;
    if (event.status === "cancelled") events.delete(id);
    else events.set(id, event);
  }
  const lastPage =
    page.nextPageToken === undefined || page.nextPageToken === "";
  const tokenUpdated =
    lastPage &&
    typeof page.nextSyncToken === "string" &&
    page.nextSyncToken.length > 0;
  return {
    state: {
      token: tokenUpdated
        ? (page.nextSyncToken as string)
        : mode === "full"
          ? null
          : state.token,
      events,
    },
    events: [...events.values()],
    tokenUpdated,
  };
}

/**
 * Group calendars into the reads they actually need.
 *
 * Upstream cost per refresh is one `Events.List` per calendar, so the batch that carries them must
 * split: calendars that hold a token ask only for what changed since (no window — Google rejects a
 * window next to a token), and calendars without one still need the bounded full listing. Splitting
 * here keeps the request builder honest: a token read can never silently inherit a window, and a
 * calendar is never read twice in one refresh.
 */
export type CalendarReadPlan<T> = {
  full: T[];
  incremental: T[];
  query: {
    full: Record<string, string | number | boolean | undefined>;
    incremental: Record<string, string | number | boolean | undefined>;
  };
};

export function planCalendarReadBatch<T>(input: {
  calendars: readonly T[];
  stateFor: (calendar: T) => CalendarSyncState;
  from: string;
  to: string;
  maxResults: number;
}): CalendarReadPlan<T> {
  const plan: CalendarReadPlan<T> = {
    full: [],
    incremental: [],
    query: {
      full: calendarEventsQuery({
        state: emptyCalendarSyncState(),
        from: input.from,
        to: input.to,
        maxResults: input.maxResults,
      }),
      incremental: {},
    },
  };
  for (const calendar of input.calendars) {
    const state = input.stateFor(calendar);
    if (canReadIncrementally(state)) {
      plan.incremental.push(calendar);
      if (Object.keys(plan.query.incremental).length === 0) {
        plan.query.incremental = calendarEventsQuery({
          state,
          from: input.from,
          to: input.to,
          maxResults: input.maxResults,
        });
      }
    } else {
      plan.full.push(calendar);
    }
  }
  if (plan.incremental.length > 0 && !plan.query.incremental.syncToken) {
    // A token group with no token cannot happen through canReadIncrementally; keep the invariant
    // explicit so a future caller cannot batch a delta request without one.
    plan.full.push(...plan.incremental.splice(0));
    plan.query.incremental = {};
  }
  return plan;
}
