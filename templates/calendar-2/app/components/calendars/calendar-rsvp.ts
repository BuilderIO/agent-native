import type {
  CalendarEvent,
  CalendarEventAttendee,
  CalendarEventResponseStatus,
  CalendarPayload,
} from "@shared/types";
import {
  hashKey,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

type Response = "accepted" | "declined" | "tentative";

export function shouldUpdateRsvp(
  current: CalendarEvent["responseStatus"],
  next: Response,
) {
  return current !== next;
}

/**
 * The series parent of a recurring occurrence: the event that carries the recurrence rule, found
 * among the events already loaded for this calendar.
 */
export function seriesParentForResponse(
  events: CalendarEvent[],
  event: CalendarEvent,
): CalendarEvent | undefined {
  if (!event.recurringEventId) return undefined;
  return events.find(
    (candidate) =>
      !candidate.recurringEventId &&
      candidate.calendarId === event.calendarId &&
      candidate.providerEventId !== undefined &&
      candidate.providerEventId === event.recurringEventId,
  );
}

/**
 * Whether the event belongs to a repeating series at all: an occurrence carries the parent's id,
 * and a series parent carries its own rule. Checking only the occurrence id hid every series
 * control on a parent (a freshly created recurring event opens on the parent's id), which is the
 * state both the recurrence row's previous/next pair and the RSVP edit dialog were written for.
 */
export function isRepeatEvent(event: CalendarEvent): boolean {
  return Boolean(event.recurringEventId || event.recurrence?.length);
}

/**
 * Whether an answer has to ask where it applies before it is written. The
 * source commits straight through unless the answer is coming with a note (the
 * reader is writing to the organizer) or the answer being given differs from
 * the series' answer, which is the case the dialog exists for.
 */
export function shouldAskWhereResponseApplies(
  events: CalendarEvent[],
  event: CalendarEvent,
  hasNote: boolean,
  source: "respond" | "edit-note" = "respond",
  answer: RsvpResponseAnswer = event.responseStatus as RsvpResponseAnswer,
): boolean {
  if (source === "edit-note") return true;
  if (hasNote) return true;
  if (!event.recurringEventId) return false;
  // The series parent is not among the expanded occurrences the calendar loads, and an occurrence
  // inherits the series' answer until it is answered on its own, so its current answer stands in.
  const seriesAnswer =
    seriesParentForResponse(events, event)?.responseStatus ??
    event.responseStatus;
  return seriesAnswer !== answer;
}

export type RsvpResponseAnswer = "accepted" | "declined" | "tentative";
export type RsvpResponseScope = "single" | "all";

export function isGoogleCalendarInvite(
  event: Pick<CalendarEvent, "provider" | "id">,
): boolean {
  return (
    event.provider === "google_calendar" || event.id.startsWith("gcal_event_")
  );
}

/**
 * The write a confirmed answer commits. Both entry points that end in the
 * dialog — the popover/grid/context menu (`respondToEvent`) and the editor
 * (`saveRsvpResponse`) — produce their payload here, so the scope, the note and
 * the email notification the dialog promises cannot drift apart again.
 *
 * The note is sent whenever it differs from the one already saved, including
 * when the reader cleared it (an omitted field means "keep the saved note" to
 * the provider, which would silently restore what they just deleted).
 */
export function confirmedRsvpResponseWrite({
  status,
  scope,
  note,
  savedComment,
  googleEvent,
}: {
  status?: RsvpResponseAnswer | undefined;
  scope: RsvpResponseScope;
  note: string;
  savedComment?: string | undefined;
  /** The invite is on Google Calendar, so the update can be emailed and scoped to the series. */
  googleEvent: boolean;
}): {
  selfResponseStatus?: RsvpResponseAnswer;
  responseScope?: "all";
  selfResponseComment?: string;
  sendUpdates: "all" | "none";
} {
  const trimmedNote = note.trim();
  const trimmedSaved = (savedComment ?? "").trim();
  return {
    ...(status !== undefined ? { selfResponseStatus: status } : {}),
    ...(scope === "all" && googleEvent
      ? { responseScope: "all" as const }
      : {}),
    // `?? ""` and not a length check: an emptied field must reach the provider
    // as an empty string so it clears the saved note.
    ...(trimmedNote !== trimmedSaved
      ? { selfResponseComment: trimmedNote }
      : {}),
    sendUpdates: googleEvent ? "all" : "none",
  };
}

/**
 * The mutation the studio's confirmation callback sends for an answer that came
 * from the popover, the grid or the context menu: the answer on the event the
 * reader opened, the scope the dialog confirmed and the note they left.
 */
export function confirmedRsvpResponseInput(
  event: CalendarEvent,
  {
    status,
    scope,
    note,
  }: { status: RsvpResponseAnswer; scope: RsvpResponseScope; note: string },
): { operation: "update"; eventId: string } & ReturnType<
  typeof confirmedRsvpResponseWrite
> {
  const savedComment = event.attendees?.find(
    (attendee) => attendee.self,
  )?.comment;
  return {
    operation: "update",
    eventId: event.id,
    ...confirmedRsvpResponseWrite({
      status,
      scope,
      note,
      savedComment,
      googleEvent: isGoogleCalendarInvite(event),
    }),
  };
}

function withResponseStatus(
  attendee: CalendarEventAttendee,
  status: CalendarEventResponseStatus | undefined,
): CalendarEventAttendee {
  const { responseStatus: _current, ...rest } = attendee;
  return status === undefined ? rest : { ...rest, responseStatus: status };
}

function withResponse(event: CalendarEvent, status: Response): CalendarEvent {
  return {
    ...event,
    responseStatus: status,
    attendees: event.attendees?.map((attendee) =>
      attendee.self ? withResponseStatus(attendee, status) : attendee,
    ),
  };
}

const LIST_EVENTS_QUERY_KEY = ["action", "list-events"] as const;

interface BaselineRsvpStatus {
  responseStatus: CalendarEventResponseStatus | undefined;
  selfResponseStatus: CalendarEventResponseStatus | undefined;
}

interface PendingRsvpWrite {
  token: symbol;
  status: Response;
}

interface EventRsvpOverlayState {
  baselines: Map<string, BaselineRsvpStatus>;
  optimisticEvents: Map<string, CalendarEvent>;
  expectedUpdateCounts: Map<string, number>;
  pending: PendingRsvpWrite[];
}

const pendingRsvpByClient = new WeakMap<
  QueryClient,
  Map<string, EventRsvpOverlayState>
>();

function queryDataUpdateCount(client: QueryClient, queryKey: QueryKey): number {
  return (
    client.getQueryCache().find({ queryKey, exact: true })?.state
      .dataUpdateCount ?? 0
  );
}

function recordInternalQueryUpdate(client: QueryClient, queryKey: QueryKey) {
  const map = pendingRsvpByClient.get(client);
  if (!map) return;
  const keyHash = hashKey(queryKey);
  const count = queryDataUpdateCount(client, queryKey);
  for (const state of map.values()) {
    if (state.expectedUpdateCounts.has(keyHash)) {
      state.expectedUpdateCounts.set(keyHash, count);
    }
  }
}

function isCalendarPayloadWithEvents(value: unknown): value is CalendarPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "events" in value &&
    Array.isArray((value as { events?: unknown }).events)
  );
}

function withRsvpState(
  event: CalendarEvent,
  responseStatus: CalendarEventResponseStatus | undefined,
  selfResponseStatus: CalendarEventResponseStatus | undefined,
): CalendarEvent {
  const { responseStatus: _current, ...rest } = event;
  return {
    ...rest,
    ...(responseStatus !== undefined ? { responseStatus } : {}),
    attendees: event.attendees?.map((attendee) =>
      attendee.self
        ? withResponseStatus(attendee, selfResponseStatus)
        : attendee,
    ),
  };
}

function getClientRsvpMap(client: QueryClient) {
  let map = pendingRsvpByClient.get(client);
  if (!map) {
    map = new Map<string, EventRsvpOverlayState>();
    pendingRsvpByClient.set(client, map);
  }
  return map;
}

function getActiveRsvpOverlay(
  client: QueryClient,
  eventId: string,
): EventRsvpOverlayState | undefined {
  const map = pendingRsvpByClient.get(client);
  const state = map?.get(eventId);
  if (!state || state.pending.length === 0) {
    map?.delete(eventId);
    return undefined;
  }
  for (const [key, data] of client.getQueriesData<CalendarPayload>({
    queryKey: LIST_EVENTS_QUERY_KEY,
  })) {
    const keyHash = hashKey(key);
    const expected = state.optimisticEvents.get(keyHash);
    const expectedCount = state.expectedUpdateCounts.get(keyHash);
    if (!expected || !isCalendarPayloadWithEvents(data)) continue;
    const current = data.events.find((event) => event.id === eventId);
    if (
      (current && current !== expected) ||
      (expectedCount !== undefined &&
        queryDataUpdateCount(client, key) !== expectedCount)
    ) {
      map?.delete(eventId);
      return undefined;
    }
  }
  return state;
}

export function stripOptimisticRsvpFromPayload(
  client: QueryClient,
  queryKey: QueryKey,
  data: unknown,
): unknown {
  if (!isCalendarPayloadWithEvents(data)) return data;
  const map = pendingRsvpByClient.get(client);
  if (!map || map.size === 0) return data;
  const keyHash = hashKey(queryKey);
  let changed = false;
  const events = data.events.map((event) => {
    const state = getActiveRsvpOverlay(client, event.id);
    const baseline = state?.baselines.get(keyHash);
    if (!baseline) return event;
    changed = true;
    return withRsvpState(
      event,
      baseline.responseStatus,
      baseline.selfResponseStatus,
    );
  });
  return changed ? { ...data, events } : data;
}

export function reapplyOptimisticRsvpToPayload(
  client: QueryClient,
  queryKey: QueryKey,
  data: unknown,
): { payload: unknown; syncedEventIds: string[] } {
  if (!isCalendarPayloadWithEvents(data)) {
    return { payload: data, syncedEventIds: [] };
  }
  const map = pendingRsvpByClient.get(client);
  if (!map || map.size === 0) return { payload: data, syncedEventIds: [] };
  const syncedEventIds: string[] = [];
  const events = data.events.map((event) => {
    const state = getActiveRsvpOverlay(client, event.id);
    const latest = state?.pending[state.pending.length - 1];
    if (!state || !latest) return event;
    syncedEventIds.push(event.id);
    return withResponse(event, latest.status);
  });
  return syncedEventIds.length > 0
    ? { payload: { ...data, events }, syncedEventIds }
    : { payload: data, syncedEventIds: [] };
}

export function syncOptimisticRsvpReferences(
  client: QueryClient,
  queryKey: QueryKey,
  eventIds: readonly string[],
) {
  if (eventIds.length === 0) return;
  const map = pendingRsvpByClient.get(client);
  if (!map) return;
  const stored = client.getQueryData<CalendarPayload>(queryKey);
  if (!isCalendarPayloadWithEvents(stored)) return;
  const keyHash = hashKey(queryKey);
  const count = queryDataUpdateCount(client, queryKey);
  for (const eventId of eventIds) {
    const state = map.get(eventId);
    const storedEvent = stored.events.find((event) => event.id === eventId);
    if (state && storedEvent) {
      state.optimisticEvents.set(keyHash, storedEvent);
      state.expectedUpdateCounts.set(keyHash, count);
    }
  }
  recordInternalQueryUpdate(client, queryKey);
}

export type RsvpOverlayHandle = (() => void) & { commit: () => void };

export async function updateCachedRsvp(
  client: QueryClient,
  eventId: string,
  status: Response,
  scope: "single" | "all" = "single",
): Promise<RsvpOverlayHandle> {
  if (scope === "all") {
    const queries = client.getQueriesData<CalendarPayload>({
      queryKey: LIST_EVENTS_QUERY_KEY,
    });
    const target = queries
      .flatMap(([, data]) =>
        isCalendarPayloadWithEvents(data) ? data.events : [],
      )
      .find((event) => event.id === eventId);
    const seriesId = target?.recurringEventId ?? target?.id;
    const eventIds = [
      ...new Set(
        queries.flatMap(([, data]) =>
          isCalendarPayloadWithEvents(data)
            ? data.events
                .filter(
                  (event) =>
                    event.id === eventId ||
                    (target &&
                      event.calendarId === target.calendarId &&
                      (event.recurringEventId ?? event.id) === seriesId),
                )
                .map((event) => event.id)
            : [],
        ),
      ),
    ];
    const handles = await Promise.all(
      eventIds.map((id) => updateCachedRsvp(client, id, status)),
    );
    const rollback = (() =>
      handles.forEach((handle) => handle())) as RsvpOverlayHandle;
    rollback.commit = () => handles.forEach((handle) => handle.commit());
    return rollback;
  }
  void client.cancelQueries({ queryKey: LIST_EVENTS_QUERY_KEY });
  const existing = getActiveRsvpOverlay(client, eventId);
  const queries = client.getQueriesData<CalendarPayload>({
    queryKey: LIST_EVENTS_QUERY_KEY,
  });
  const state: EventRsvpOverlayState = existing ?? {
    baselines: new Map(),
    optimisticEvents: new Map(),
    expectedUpdateCounts: new Map(),
    pending: [],
  };
  for (const [key, data] of queries) {
    if (!isCalendarPayloadWithEvents(data)) continue;
    const keyHash = hashKey(key);
    if (state.baselines.has(keyHash)) continue;
    const old = data.events.find((event) => event.id === eventId);
    if (!old) continue;
    const oldSelf = old.attendees?.find((attendee) => attendee.self);
    state.baselines.set(keyHash, {
      responseStatus: old.responseStatus,
      selfResponseStatus: oldSelf?.responseStatus,
    });
  }
  const token = Symbol("rsvp");
  state.pending.push({ token, status });
  getClientRsvpMap(client).set(eventId, state);

  for (const [key, data] of queries) {
    if (!isCalendarPayloadWithEvents(data)) continue;
    const keyHash = hashKey(key);
    if (!state.baselines.has(keyHash)) continue;
    client.setQueryData<CalendarPayload>(key, (current) => {
      if (!current) return current;
      return {
        ...current,
        events: current.events.map((event) =>
          event.id === eventId ? withResponse(event, status) : event,
        ),
      };
    });
    const stored = client
      .getQueryData<CalendarPayload>(key)
      ?.events.find((event) => event.id === eventId);
    if (stored) {
      state.optimisticEvents.set(keyHash, stored);
      state.expectedUpdateCounts.set(
        keyHash,
        queryDataUpdateCount(client, key),
      );
    }
    recordInternalQueryUpdate(client, key);
  }

  const rollback = () => {
    const currentState = getActiveRsvpOverlay(client, eventId);
    if (!currentState) return;
    const index = currentState.pending.findIndex(
      (entry) => entry.token === token,
    );
    if (index === -1) return;
    const wasLatest = index === currentState.pending.length - 1;
    currentState.pending.splice(index, 1);
    if (!wasLatest) return;

    const fallback = currentState.pending[currentState.pending.length - 1];
    const currentQueries = client.getQueriesData<CalendarPayload>({
      queryKey: LIST_EVENTS_QUERY_KEY,
    });
    if (fallback) {
      for (const [key, data] of currentQueries) {
        if (!isCalendarPayloadWithEvents(data)) continue;
        const keyHash = hashKey(key);
        if (!currentState.baselines.has(keyHash)) continue;
        client.setQueryData<CalendarPayload>(key, (current) => {
          if (!current) return current;
          return {
            ...current,
            events: current.events.map((event) =>
              event.id === eventId
                ? withResponse(event, fallback.status)
                : event,
            ),
          };
        });
        const stored = client
          .getQueryData<CalendarPayload>(key)
          ?.events.find((event) => event.id === eventId);
        if (stored) {
          currentState.optimisticEvents.set(keyHash, stored);
          currentState.expectedUpdateCounts.set(
            keyHash,
            queryDataUpdateCount(client, key),
          );
        }
        recordInternalQueryUpdate(client, key);
      }
      return;
    }

    for (const [key, data] of currentQueries) {
      if (!isCalendarPayloadWithEvents(data)) continue;
      const keyHash = hashKey(key);
      const baseline = currentState.baselines.get(keyHash);
      if (!baseline) continue;
      client.setQueryData<CalendarPayload>(key, (current) => {
        if (!current) return current;
        return {
          ...current,
          events: current.events.map((event) =>
            event.id === eventId
              ? withRsvpState(
                  event,
                  baseline.responseStatus,
                  baseline.selfResponseStatus,
                )
              : event,
          ),
        };
      });
      recordInternalQueryUpdate(client, key);
    }
    pendingRsvpByClient.get(client)?.delete(eventId);
  };

  const commit = () => {
    const map = pendingRsvpByClient.get(client);
    const currentState = map?.get(eventId);
    if (!currentState) return;
    const index = currentState.pending.findIndex(
      (entry) => entry.token === token,
    );
    if (index === -1) return;
    currentState.pending.splice(index, 1);
    const currentQueries = client.getQueriesData<CalendarPayload>({
      queryKey: LIST_EVENTS_QUERY_KEY,
    });
    for (const [key, data] of currentQueries) {
      if (!isCalendarPayloadWithEvents(data)) continue;
      const keyHash = hashKey(key);
      if (
        currentState.baselines.has(keyHash) ||
        data.events.some((event) => event.id === eventId)
      ) {
        currentState.baselines.set(keyHash, {
          responseStatus: status,
          selfResponseStatus: status,
        });
      }
    }
    const latest = currentState.pending[currentState.pending.length - 1];
    if (!latest) {
      map?.delete(eventId);
      return;
    }
    for (const [key, data] of currentQueries) {
      if (!isCalendarPayloadWithEvents(data)) continue;
      const keyHash = hashKey(key);
      if (!currentState.baselines.has(keyHash)) continue;
      client.setQueryData<CalendarPayload>(key, (current) => {
        if (!current) return current;
        return {
          ...current,
          events: current.events.map((event) =>
            event.id === eventId ? withResponse(event, latest.status) : event,
          ),
        };
      });
      const stored = client
        .getQueryData<CalendarPayload>(key)
        ?.events.find((event) => event.id === eventId);
      if (stored) {
        currentState.optimisticEvents.set(keyHash, stored);
        currentState.expectedUpdateCounts.set(
          keyHash,
          queryDataUpdateCount(client, key),
        );
      }
      recordInternalQueryUpdate(client, key);
    }
  };

  return Object.assign(rollback, { commit });
}
