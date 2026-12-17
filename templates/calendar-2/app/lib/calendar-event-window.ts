import { invalidateForegroundActionQueries } from "@agent-native/core/client/hooks";
import { replaceEqualDeep, type QueryClient } from "@tanstack/react-query";

import type {
  CalendarEvent,
  CalendarPayload,
  CalendarDeletedSeries,
  CalendarTruncatedSeries,
} from "../../shared/types.js";
import {
  dateKeyAtTimeZone,
  zonedDayEnd,
  zonedDayStart,
} from "../components/calendar-grid-time-zone.js";
import { addDays, dateKey } from "./calendar-dates.js";
import { timedEventDisplayEndAt } from "./calendar-event-schedule.js";
import { describeCalendarReadFailure } from "./calendar-read-failure.js";

export const CALENDAR_EVENT_WINDOW_STALE_MS = 300_000;

export function markCalendarEventWindowIncomplete(
  payload: CalendarPayload | undefined,
): CalendarPayload | undefined {
  return payload ? { ...payload, coverage: { complete: false } } : payload;
}

export function markOtherCalendarEventWindowsIncomplete(
  queryClient: QueryClient,
  ownerEmail: string,
  excludeRange: CalendarEventWindowRange,
): number {
  if (!ownerEmail) return 0;
  let touched = 0;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    if (!isEventWindowKeyLength(key) || key[3] !== ownerEmail) continue;
    const parsed = parseRange(key[2]);
    if (
      key.length === 4 &&
      parsed &&
      parsed.range.from === excludeRange.from &&
      parsed.range.to === excludeRange.to &&
      parsed.range.connectionId === excludeRange.connectionId
    ) {
      continue;
    }
    const payload = query.state.data as CalendarPayload | undefined;
    if (!payload || payload.coverage?.complete === false) continue;
    const updated = markCalendarEventWindowIncomplete(payload);
    if (query.state.status === "error") {
      query.setState({ data: updated, dataUpdatedAt: 0 });
    } else {
      queryClient.setQueryData(key, updated, { updatedAt: 0 });
    }
    touched += 1;
  }
  return touched;
}

/**
 * Invalidate only the cached windows that overlap a range.
 *
 * A write used to mark EVERY cached window incomplete (`markCalendarEventWindowIncomplete` over the whole
 * `["action","list-events"]` key), and the follow-up refresh invalidated the whole key again - so one edit
 * made every mounted window refetch, and each of those refetches is a Google Events.List per calendar. The
 * event itself is already patched into the windows that contain it (upsertCalendarEventWindows /
 * deleteConfirmedCalendarEventWindows), so reconciliation only has to cover the windows whose range holds it.
 *
 * Reference-free maths: a window [from, to) overlaps [eventFrom, eventTo) when from < eventTo && to > eventFrom.
 */
/**
 * The range a confirmed write touched, for scoping its refresh. A create/update answers with the stored
 * event, so its own start/end is authoritative; a delete has no event to hand back, so the input's range is
 * used when the caller supplied one. Nothing parseable means "unknown", and the caller falls back to a full
 * refresh rather than leaving a deleted event painted.
 */
export function confirmedWriteRange(
  data: unknown,
  input: unknown,
): { from: string; to: string } | null {
  const record =
    data && typeof data === "object" ? (data as Record<string, unknown>) : null;
  const inRecord =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : null;
  const inputStart =
    typeof inRecord?.startAt === "string" ? inRecord.startAt : undefined;
  const inputEnd =
    typeof inRecord?.endAt === "string" ? inRecord.endAt : undefined;
  const startAt =
    typeof record?.startAt === "string" ? record.startAt : inputStart;
  const endAt = typeof record?.endAt === "string" ? record.endAt : inputEnd;
  if (typeof startAt !== "string" || typeof endAt !== "string") return null;
  if (
    !Number.isFinite(Date.parse(startAt)) ||
    !Number.isFinite(Date.parse(endAt))
  )
    return null;
  return { from: startAt, to: endAt };
}

export function invalidateCalendarEventWindowsOverlapping(
  queryClient: QueryClient,
  ownerEmail: string,
  eventFromIso: string,
  eventToIso: string,
): number {
  const eventFrom = Date.parse(eventFromIso);
  const eventTo = Date.parse(eventToIso);
  if (!Number.isFinite(eventFrom) || !Number.isFinite(eventTo)) return 0;
  let touched = 0;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    if (!isEventWindowKeyLength(key)) continue;
    if (ownerEmail && key[3] !== ownerEmail) continue;
    const range = parseRange(key[2]);
    if (!range) continue;
    // parseRange already hands back epoch milliseconds; calling Date.parse on them would yield NaN and
    // silently match nothing (which is how the first version of this helper refreshed no window at all).
    const from = range.from;
    const to = range.to;
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    if (
      eventFrom === eventTo
        ? from > eventFrom || to <= eventFrom
        : from >= eventTo || to <= eventFrom
    )
      continue;
    touched += 1;
    void queryClient.invalidateQueries(
      { queryKey: query.queryKey },
      { cancelRefetch: false },
    );
  }
  return touched;
}

export async function invalidateCalendarEventWindows(queryClient: QueryClient) {
  const queryKey = ["action", "list-events"] as const;
  const cache = queryClient.getQueryCache();
  const snapshots = cache
    .findAll({ queryKey })
    .flatMap((query) =>
      query.state.status === "success" && query.state.data !== undefined
        ? [{ query, data: query.state.data as CalendarPayload }]
        : [],
    );
  const cancellation = queryClient.cancelQueries({ queryKey });
  const cancelled = snapshots.map((snapshot) => ({
    ...snapshot,
    revertedData: snapshot.query.state.data,
  }));
  await cancellation;
  for (const { query, data, revertedData } of cancelled) {
    if (
      cache.get(query.queryHash) !== query ||
      query.state.status !== "success"
    )
      continue;
    const current = (
      query.state.data === revertedData ? data : query.state.data
    ) as CalendarPayload | undefined;
    const wasComplete = current?.coverage?.complete !== false;
    queryClient.setQueryData(
      query.queryKey,
      markCalendarEventWindowIncomplete(current),
      wasComplete ? { updatedAt: 0 } : { updatedAt: query.state.dataUpdatedAt },
    );
  }
}

/**
 * Refresh the calendar event windows after a write without cancelling a read
 * another invalidation already started. The write hook invalidates every
 * action query before its caller's success callback runs, so asking for the
 * windows again with the default cancelRefetch replaces that fresh read and
 * aborts it before the new event data arrives. Marking the windows stale and
 * reusing an in-flight read keeps one refresh per write. Every caller is a
 * readback of the person's own write, so it reads in the foreground: a provider
 * paused for background reads would otherwise refuse it and leave stale events.
 * A window first opened during the write has no data yet, and invalidating a
 * read without data joins it instead of restarting it, so its answer from
 * before the write landed would stand until reload. Cancel only those reads.
 */
export async function refreshCalendarEventWindows(queryClient: QueryClient) {
  await queryClient.cancelQueries({
    queryKey: ["action", "list-events"],
    predicate: (query) =>
      query.state.data === undefined && query.state.fetchStatus === "fetching",
  });
  return invalidateForegroundActionQueries(
    queryClient,
    { queryKey: ["action", "list-events"] },
    true,
    { cancelRefetch: false },
  );
}

export type CalendarEventWindowRange = Readonly<{
  from: string;
  to: string;
  connectionId?: string;
}>;

export type CalendarEventWindowSelection = Readonly<{
  range: CalendarEventWindowRange;
  updatedAt: number;
}>;

export function calendarDayPrefetchRange(
  date: Date,
  timeZone: string,
): CalendarEventWindowRange {
  return {
    from: new Date(
      zonedDayStart(dateKey(addDays(date, -6)), timeZone),
    ).toISOString(),
    to: new Date(
      zonedDayEnd(dateKey(addDays(date, 6)), timeZone),
    ).toISOString(),
  };
}

export function calendarEventsForWindow(
  events: CalendarEvent[],
  range: CalendarEventWindowRange,
  timeZone: string,
): CalendarEvent[] {
  const from = Date.parse(range.from);
  const to = Date.parse(range.to);
  const firstDay = dateKeyAtTimeZone(from, timeZone);
  const lastDay = dateKeyAtTimeZone(to - 1, timeZone);
  return events.filter((event) => {
    if (event.allDay) {
      const start =
        event.startDate ??
        dateKeyAtTimeZone(Date.parse(event.startAt), timeZone);
      const end =
        event.endDate ?? dateKeyAtTimeZone(Date.parse(event.endAt), timeZone);
      return (
        start <= lastDay &&
        (end > firstDay || (end === start && start >= firstDay))
      );
    }
    const start = Date.parse(event.startAt);
    const end = timedEventDisplayEndAt(event);
    return (end > from || (start === from && end === from)) && start < to;
  });
}

type ParsedRange = {
  range: CalendarEventWindowRange;
  from: number;
  to: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isEventWindowKeyLength(key: readonly unknown[]): boolean {
  return key.length === 4 || key.length === 5;
}

function parseRange(
  value: unknown,
  allowConnectionId = true,
): ParsedRange | undefined {
  if (
    !isRecord(value) ||
    Object.keys(value).some(
      (key) =>
        ![
          "from",
          "to",
          ...(allowConnectionId ? ["connectionId"] : []),
        ].includes(key),
    ) ||
    typeof value.from !== "string" ||
    typeof value.to !== "string" ||
    (value.connectionId !== undefined &&
      (typeof value.connectionId !== "string" || !value.connectionId.trim()))
  ) {
    return undefined;
  }

  const from = Date.parse(value.from);
  const to = Date.parse(value.to);
  if (
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    new Date(from).toISOString() !== value.from ||
    new Date(to).toISOString() !== value.to ||
    to <= from
  ) {
    return undefined;
  }
  return { range: value as unknown as CalendarEventWindowRange, from, to };
}

export function calendarEventWindowCovers(
  outer: unknown,
  inner: CalendarEventWindowRange,
): boolean {
  const wide = parseRange(outer);
  const narrow = parseRange(inner);
  return (
    wide !== undefined &&
    narrow !== undefined &&
    wide.range.connectionId === narrow.range.connectionId &&
    wide.from <= narrow.from &&
    wide.to >= narrow.to
  );
}

function hasCompleteCoverage(
  value: unknown,
): value is CalendarPayload & { coverage: { complete: true } } {
  return (
    isRecord(value) &&
    Array.isArray(value.calendars) &&
    Array.isArray(value.events) &&
    isRecord(value.coverage) &&
    value.coverage.complete === true
  );
}

export type ConfirmedCalendarEvent = {
  id: string;
  event: CalendarEvent | null;
  inWindow: boolean;
  confirmedAt: number;
};

export type CalendarPayloadWithConfirmations = CalendarPayload & {
  confirmedEvents?: ConfirmedCalendarEvent[];
};

function hasListedSeriesMembers(
  master: CalendarEvent,
  events: CalendarEvent[],
): boolean {
  if (
    master.recurringEventId ||
    !master.recurrence?.length ||
    !master.providerEventId
  )
    return false;
  return events.some(
    (event) =>
      event.calendarId === master.calendarId &&
      event.recurringEventId === master.providerEventId,
  );
}

function normalizedAttendeesForComparison(
  attendees: CalendarEvent["attendees"],
) {
  if (!attendees?.length) return [];
  return attendees
    .map((attendee) => ({
      email: attendee.email.toLowerCase(),
      displayName: attendee.displayName ?? undefined,
      optional: attendee.optional ?? false,
      responseStatus: attendee.responseStatus ?? undefined,
      comment: attendee.comment ?? undefined,
      organizer: attendee.organizer ?? false,
      self: attendee.self ?? false,
      resource: attendee.resource ?? false,
    }))
    .sort((a, b) => a.email.localeCompare(b.email));
}

function normalizedConferenceDataForComparison(
  data: CalendarEvent["conferenceData"],
) {
  if (!data) return null;
  const entryPoints = (data.entryPoints ?? []).map((entry) => ({
    entryPointType: entry.entryPointType,
    uri: entry.uri,
    label: entry.label ?? undefined,
    meetingCode: entry.meetingCode ?? undefined,
    password: entry.password ?? undefined,
    passcode: entry.passcode ?? undefined,
    pin: entry.pin ?? undefined,
  }));
  const solutionName = data.conferenceSolution?.name ?? undefined;
  const createRequestStatus = data.createRequestStatus ?? undefined;
  if (!entryPoints.length && !solutionName && !createRequestStatus) return null;
  return { createRequestStatus, solutionName, entryPoints };
}

function normalizedRemindersForComparison(
  reminders: CalendarEvent["reminders"],
) {
  if (!reminders?.length) return [];
  return reminders
    .map(({ method, minutes }) => ({ method, minutes }))
    .sort((a, b) => a.method.localeCompare(b.method) || a.minutes - b.minutes);
}

function normalizedAttachmentsForComparison(
  attachments: CalendarEvent["attachments"],
) {
  if (!attachments?.length) return [];
  return attachments.map(({ url, title }) => ({ url, title }));
}

function confirmedConferenceObserved(
  listed: CalendarEvent,
  confirmed: CalendarEvent,
): boolean {
  if (confirmed.conferenceData?.createRequestStatus === "pending") {
    return Boolean(
      listed.hangoutLink ||
      listed.conferenceData?.createRequestStatus ||
      listed.conferenceData?.entryPoints?.length,
    );
  }
  return (
    (listed.hangoutLink ?? undefined) ===
      (confirmed.hangoutLink ?? undefined) &&
    JSON.stringify(
      normalizedConferenceDataForComparison(listed.conferenceData),
    ) ===
      JSON.stringify(
        normalizedConferenceDataForComparison(confirmed.conferenceData),
      )
  );
}

function confirmedEventObserved(
  listed: CalendarEvent | undefined,
  confirmed: CalendarEvent,
): boolean {
  if (!listed) return false;
  if (
    listed.startAt !== confirmed.startAt ||
    listed.endAt !== confirmed.endAt ||
    listed.calendarId !== confirmed.calendarId ||
    listed.title !== confirmed.title ||
    listed.allDay !== confirmed.allDay ||
    (listed.endTimeUnspecified ?? false) !==
      (confirmed.endTimeUnspecified ?? false) ||
    (listed.startDate ?? undefined) !== (confirmed.startDate ?? undefined) ||
    (listed.endDate ?? undefined) !== (confirmed.endDate ?? undefined) ||
    (listed.startTimeZone ?? undefined) !==
      (confirmed.startTimeZone ?? undefined) ||
    (listed.endTimeZone ?? undefined) !==
      (confirmed.endTimeZone ?? undefined) ||
    (listed.location ?? "") !== (confirmed.location ?? "") ||
    (listed.description ?? "") !== (confirmed.description ?? "") ||
    (listed.colorId ?? null) !== (confirmed.colorId ?? null) ||
    (listed.transparency ?? undefined) !==
      (confirmed.transparency ?? undefined) ||
    (listed.visibility ?? undefined) !== (confirmed.visibility ?? undefined) ||
    (listed.eventType ?? undefined) !== (confirmed.eventType ?? undefined) ||
    (listed.status ?? undefined) !== (confirmed.status ?? undefined) ||
    (listed.responseStatus ?? undefined) !==
      (confirmed.responseStatus ?? undefined) ||
    (listed.remindersUseDefault ?? undefined) !==
      (confirmed.remindersUseDefault ?? undefined) ||
    (listed.guestsCanModify ?? undefined) !==
      (confirmed.guestsCanModify ?? undefined) ||
    (listed.guestsCanInviteOthers ?? undefined) !==
      (confirmed.guestsCanInviteOthers ?? undefined) ||
    (listed.guestsCanSeeOtherGuests ?? undefined) !==
      (confirmed.guestsCanSeeOtherGuests ?? undefined)
  ) {
    return false;
  }
  if (!confirmedConferenceObserved(listed, confirmed)) return false;
  if (
    JSON.stringify(normalizedAttendeesForComparison(listed.attendees)) !==
    JSON.stringify(normalizedAttendeesForComparison(confirmed.attendees))
  ) {
    return false;
  }
  if (
    JSON.stringify(normalizedRemindersForComparison(listed.reminders)) !==
    JSON.stringify(normalizedRemindersForComparison(confirmed.reminders))
  ) {
    return false;
  }
  if (
    JSON.stringify(normalizedAttachmentsForComparison(listed.attachments)) !==
    JSON.stringify(normalizedAttachmentsForComparison(confirmed.attachments))
  ) {
    return false;
  }
  if (
    JSON.stringify(listed.recurrence ?? []) !==
    JSON.stringify(confirmed.recurrence ?? [])
  ) {
    return false;
  }
  return true;
}

export function mergeConfirmedCalendarEvents(
  previous: unknown,
  incoming: unknown,
  now = Date.now(),
  additionalConfirmedEvents: readonly ConfirmedCalendarEvent[] = [],
): unknown {
  if (
    !isRecord(incoming) ||
    !Array.isArray(incoming.events) ||
    !Array.isArray(incoming.calendars)
  )
    return incoming;
  if (Array.isArray(incoming.confirmedEvents))
    return replaceEqualDeep(previous, incoming);
  const priorForQuery =
    isRecord(previous) && Array.isArray(previous.confirmedEvents)
      ? (previous.confirmedEvents as ConfirmedCalendarEvent[])
      : [];
  const priorById = new Map<string, ConfirmedCalendarEvent>();
  for (const item of [...priorForQuery, ...additionalConfirmedEvents]) {
    const current = priorById.get(item.id);
    if (!current || item.confirmedAt > current.confirmedAt)
      priorById.set(item.id, item);
  }
  const prior = [...priorById.values()];
  const pending: ConfirmedCalendarEvent[] = [];
  let events = incoming.events as CalendarEvent[];
  // An unreadable record makes absence inconclusive. Keep loaded rows for the
  // same range until an authoritative read, while honoring calendar visibility.
  if (
    isRecord(previous) &&
    Array.isArray(previous.events) &&
    isRecord(previous.range) &&
    isRecord(incoming.range) &&
    previous.range.from === incoming.range.from &&
    previous.range.to === incoming.range.to &&
    isRecord(incoming.coverage) &&
    incoming.coverage.complete === false &&
    isRecord(incoming.eventReadIssues) &&
    typeof incoming.eventReadIssues.unreadableEvents === "number" &&
    incoming.eventReadIssues.unreadableEvents > 0
  ) {
    const listed = new Set(events.map((event) => event.id));
    const visible = new Set(
      (incoming.calendars as CalendarPayload["calendars"])
        .filter((calendar) => calendar.visible)
        .map((calendar) => calendar.id),
    );
    const omitted = (previous.events as CalendarEvent[]).filter(
      (event) => !listed.has(event.id) && visible.has(event.calendarId),
    );
    if (omitted.length) {
      events = [...events, ...omitted].sort(
        (a, b) =>
          Date.parse(a.startAt) - Date.parse(b.startAt) ||
          a.title.localeCompare(b.title),
      );
    }
  }
  for (const item of prior) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !Number.isFinite(item.confirmedAt) ||
      now - item.confirmedAt >= CALENDAR_EVENT_WINDOW_STALE_MS ||
      item.confirmedAt > now
    )
      continue;
    const confirmedEvent = item.event;
    if (confirmedEvent && hasListedSeriesMembers(confirmedEvent, events)) {
      events = events.filter(
        (event) =>
          event.id !== item.id ||
          event.calendarId !== confirmedEvent.calendarId,
      );
      continue;
    }
    const listed = events.find((event) => event.id === item.id);
    const observed =
      item.event && item.inWindow
        ? confirmedEventObserved(listed, item.event)
        : !listed;
    if (observed) continue;
    pending.push(item);
    events = events.filter((event) => event.id !== item.id);
    const calendar =
      item.event &&
      incoming.calendars.find(
        (value: CalendarPayload["calendars"][number]) =>
          value.id === item.event?.calendarId,
      );
    if (item.event && item.inWindow && calendar?.visible)
      events.push({ ...item.event, calendarVisible: true });
  }
  if (!pending.length)
    return replaceEqualDeep(
      previous,
      events === incoming.events ? incoming : { ...incoming, events },
    );
  events.sort(
    (a, b) =>
      Date.parse(a.startAt) - Date.parse(b.startAt) ||
      a.title.localeCompare(b.title),
  );
  return replaceEqualDeep(previous, {
    ...incoming,
    events,
    confirmedEvents: pending,
  });
}

export function releaseConfirmedCalendarEventWindows(
  queryClient: QueryClient,
  ownerEmail: string,
  eventIds: readonly string[],
): number {
  if (!ownerEmail || eventIds.length === 0) return 0;
  const released = new Set(eventIds);
  let touched = 0;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    if (!isEventWindowKeyLength(key) || key[3] !== ownerEmail) continue;
    const payload = query.state.data as
      | CalendarPayloadWithConfirmations
      | undefined;
    const confirmed = payload?.confirmedEvents;
    if (!payload || !Array.isArray(confirmed)) continue;
    const remaining = confirmed.filter((item) => !released.has(item.id));
    if (remaining.length === confirmed.length) continue;
    const updated = { ...payload, confirmedEvents: remaining };
    if (query.state.status === "error") {
      query.setState({ data: updated });
    } else {
      queryClient.setQueryData(key, updated);
    }
    touched += 1;
  }
  return touched;
}

export function confirmedCalendarEventsForOwner(
  queryClient: QueryClient,
  ownerEmail: string,
  after = 0,
  target?: { range: CalendarEventWindowRange; timeZone: string },
): ConfirmedCalendarEvent[] {
  if (!ownerEmail) return [];
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })
    .flatMap((query) =>
      // A week restored from the durable cache carries writes an earlier document confirmed; the
      // read that replaces it is the newer answer.
      isEventWindowKeyLength(query.queryKey) &&
      query.queryKey[3] === ownerEmail &&
      query.state.dataUpdatedAt >= after
        ? (
            (query.state.data as CalendarPayloadWithConfirmations | undefined)
              ?.confirmedEvents ?? []
          ).filter((event) => event.confirmedAt >= after)
        : [],
    )
    .map((item) =>
      // `inWindow` belongs to the window the write was recorded in. Pooled into another
      // window it must be measured again: a created event carried in as "outside" (from a
      // window in another month) was removed from the week that does contain it.
      target && item.event
        ? {
            ...item,
            inWindow:
              calendarEventsForWindow(
                [item.event],
                target.range,
                target.timeZone,
              ).length > 0,
          }
        : item,
    );
}

export function upsertCalendarEventWindows(
  queryClient: QueryClient,
  ownerEmail: string,
  event: CalendarEvent,
  timeZone: string,
): void {
  if (
    !ownerEmail ||
    typeof event.id !== "string" ||
    !event.id ||
    typeof event.calendarId !== "string" ||
    !event.calendarId ||
    typeof event.title !== "string" ||
    typeof event.allDay !== "boolean" ||
    typeof event.startAt !== "string" ||
    typeof event.endAt !== "string" ||
    !Number.isFinite(Date.parse(event.startAt)) ||
    !Number.isFinite(Date.parse(event.endAt))
  )
    return;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    if (!isEventWindowKeyLength(key) || key[3] !== ownerEmail) continue;
    const range = parseRange(key[2]);
    const payload = query.state.data as
      | CalendarPayloadWithConfirmations
      | undefined;
    if (
      !range ||
      !payload ||
      !Array.isArray(payload.events) ||
      !Array.isArray(payload.calendars)
    )
      continue;
    if (
      range.range.connectionId &&
      range.range.connectionId !== event.connectionId
    )
      continue;
    const calendar = payload.calendars.find(
      (item) => item.id === event.calendarId,
    );
    if (!calendar) continue;
    const inWindow = Boolean(
      calendarEventsForWindow([event], range.range, timeZone).length,
    );
    const events = payload.events.filter((item) => item.id !== event.id);
    if (calendar.visible && inWindow)
      events.push({ ...event, calendarVisible: true });
    events.sort(
      (a, b) =>
        Date.parse(a.startAt) - Date.parse(b.startAt) ||
        a.title.localeCompare(b.title),
    );
    const confirmedEvents = [
      ...(payload.confirmedEvents ?? []).filter((item) => item.id !== event.id),
      { id: event.id, event, inWindow, confirmedAt: Date.now() },
    ];
    const updated = { ...payload, events, confirmedEvents };
    if (query.state.status === "error") {
      query.setState({ data: updated, dataUpdatedAt: Date.now() });
    } else {
      queryClient.setQueryData(key, updated);
    }
  }
}

/**
 * True when a confirmed edit is already fully represented in the window the grid renders, so a
 * full-window provider re-read would only repeat it. Series edits and pending conference links
 * still need the read: the provider expands occurrences and fills the link after the write.
 */
export function confirmedEditPaintedInWindow(
  queryClient: QueryClient,
  ownerEmail: string,
  readRange: unknown,
  previousEventId: string,
  event: CalendarEvent,
): boolean {
  if (
    event.id !== previousEventId ||
    (event.recurrence?.length ?? 0) > 0 ||
    event.conferenceData?.createRequestStatus === "pending"
  )
    return false;
  const payload = queryClient.getQueryData([
    "action",
    "list-events",
    readRange,
    ownerEmail,
  ]) as CalendarPayloadWithConfirmations | undefined;
  if (!payload || payload.coverage?.complete === false) return false;
  // Query data is structurally shared, so the stored event is an equal copy, not this object.
  const confirmed = JSON.stringify(event);
  return Boolean(
    payload.confirmedEvents?.some(
      (item) =>
        item.id === event.id && JSON.stringify(item.event) === confirmed,
    ),
  );
}

/** True when a confirmed single-event delete has already left the window the grid renders. */
export function confirmedDeletionPaintedInWindow(
  queryClient: QueryClient,
  ownerEmail: string,
  readRange: unknown,
  eventId: string,
): boolean {
  const payload = queryClient.getQueryData([
    "action",
    "list-events",
    readRange,
    ownerEmail,
  ]) as CalendarPayloadWithConfirmations | undefined;
  if (!payload || payload.coverage?.complete === false) return false;
  return (
    !payload.events.some((event) => event.id === eventId) &&
    Boolean(
      payload.confirmedEvents?.some(
        (item) => item.id === eventId && item.event === null,
      ),
    )
  );
}

export function confirmedDeletedCalendarSeries(
  result: unknown,
): CalendarDeletedSeries | undefined {
  if (!isRecord(result) || !isRecord(result.deletedSeries)) return undefined;
  const { calendarId, recurringEventId, eventId } = result.deletedSeries;
  return typeof calendarId === "string" &&
    calendarId &&
    typeof recurringEventId === "string" &&
    recurringEventId &&
    typeof eventId === "string" &&
    eventId
    ? { calendarId, recurringEventId, eventId }
    : undefined;
}

export function confirmedTruncatedCalendarSeries(
  result: unknown,
): CalendarTruncatedSeries | undefined {
  if (!isRecord(result) || !isRecord(result.truncatedSeries)) return undefined;
  const series = confirmedDeletedCalendarSeries({
    deletedSeries: result.truncatedSeries,
  });
  const { fromOriginalStartAt, recurrence } = result.truncatedSeries;
  return series &&
    typeof fromOriginalStartAt === "string" &&
    Number.isFinite(Date.parse(fromOriginalStartAt)) &&
    Array.isArray(recurrence) &&
    recurrence.length > 0 &&
    recurrence.every((line) => typeof line === "string")
    ? { ...series, fromOriginalStartAt, recurrence }
    : undefined;
}

export function truncateConfirmedCalendarEventWindows(
  queryClient: QueryClient,
  owner: string,
  eventId: string,
  series: CalendarTruncatedSeries,
): void {
  const cutoff = Date.parse(series.fromOriginalStartAt);
  if (!owner || !Number.isFinite(cutoff) || eventId === series.eventId) return;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    const payload = query.state.data as
      | CalendarPayloadWithConfirmations
      | undefined;
    if (
      !isEventWindowKeyLength(key) ||
      key[3] !== owner ||
      !payload ||
      !Array.isArray(payload.events)
    )
      continue;
    const removed = new Set([eventId]);
    const unknown = new Set<string>();
    let master: CalendarEvent | undefined;
    let affected =
      payload.events.some((event) => event.id === eventId) ||
      Boolean(payload.confirmedEvents?.some((item) => item.id === eventId));
    for (const event of [
      ...payload.events,
      ...(payload.confirmedEvents ?? []).flatMap((item) =>
        item.event ? [item.event] : [],
      ),
    ]) {
      if (event.id === series.eventId) {
        affected = true;
        master = { ...event, recurrence: series.recurrence };
      } else if (
        event.calendarId === series.calendarId &&
        event.recurringEventId === series.recurringEventId
      ) {
        affected = true;
        const original = event.originalStartAt
          ? Date.parse(event.originalStartAt)
          : NaN;
        if (!Number.isFinite(original)) unknown.add(event.id);
        else if (original >= cutoff) removed.add(event.id);
      }
    }
    if (!affected) continue;
    const updated = {
      ...payload,
      ...(unknown.size ? { coverage: { complete: false } } : {}),
      events: payload.events
        .filter((event) => !removed.has(event.id))
        .map((event) => (master && event.id === master.id ? master : event)),
      confirmedEvents: [
        ...(payload.confirmedEvents ?? []).filter(
          (item) =>
            !removed.has(item.id) &&
            !unknown.has(item.id) &&
            item.id !== master?.id,
        ),
        ...[...removed].map((id) => ({
          id,
          event: null,
          inWindow: false,
          confirmedAt: Date.now(),
        })),
        ...(master
          ? [
              {
                id: master.id,
                event: master,
                inWindow: payload.events.some(
                  (event) => event.id === master.id,
                ),
                confirmedAt: Date.now(),
              },
            ]
          : []),
      ],
    };
    const locallyInvalidated =
      unknown.size > 0 && payload.coverage?.complete !== false;
    if (query.state.status === "error")
      query.setState({
        data: updated,
        dataUpdatedAt: locallyInvalidated ? 0 : Date.now(),
      });
    else
      queryClient.setQueryData(
        key,
        updated,
        locallyInvalidated ? { updatedAt: 0 } : undefined,
      );
    if (unknown.size) query.invalidate();
  }
}

export function deleteConfirmedCalendarEventWindows(
  queryClient: QueryClient,
  ownerEmail: string,
  eventId: string,
  deletedSeries?: CalendarDeletedSeries,
): void {
  if (!ownerEmail || !eventId) return;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    const payload = query.state.data as
      | CalendarPayloadWithConfirmations
      | undefined;
    if (
      !isEventWindowKeyLength(key) ||
      key[3] !== ownerEmail ||
      !payload ||
      !Array.isArray(payload.events)
    )
      continue;
    const removedIds = new Set([
      eventId,
      ...(deletedSeries ? [deletedSeries.eventId] : []),
    ]);
    if (deletedSeries)
      for (const event of [
        ...payload.events,
        ...(payload.confirmedEvents ?? []).flatMap((item) =>
          item.event ? [item.event] : [],
        ),
      ]) {
        if (
          event.calendarId === deletedSeries.calendarId &&
          (event.recurringEventId === deletedSeries.recurringEventId ||
            (!event.recurringEventId &&
              event.providerEventId === deletedSeries.recurringEventId))
        )
          removedIds.add(event.id);
      }
    if (
      !payload.events.some((event) => removedIds.has(event.id)) &&
      !payload.confirmedEvents?.some((item) => removedIds.has(item.id))
    )
      continue;
    const updated = {
      ...payload,
      events: payload.events.filter((event) => !removedIds.has(event.id)),
      confirmedEvents: [
        ...(payload.confirmedEvents ?? []).filter(
          (item) => !removedIds.has(item.id),
        ),
        ...[...removedIds].map((id) => ({
          id,
          event: null,
          inWindow: false,
          confirmedAt: Date.now(),
        })),
      ],
    };
    if (query.state.status === "error") {
      query.setState({ data: updated, dataUpdatedAt: Date.now() });
    } else {
      queryClient.setQueryData(key, updated);
    }
  }
}

export function selectCalendarEventWindow(
  queryClient: QueryClient,
  requestedRange: CalendarEventWindowRange,
  ownerEmail: string,
  now = Date.now(),
  options: {
    includeInvalidated?: boolean;
    minUpdatedAt?: number;
    includeFailedRefresh?: boolean;
  } = {},
): CalendarEventWindowSelection | undefined {
  if (typeof ownerEmail !== "string" || !ownerEmail.trim()) return undefined;
  const requested = parseRange(requestedRange);
  if (!requested) return undefined;

  let selected: (ParsedRange & { updatedAt: number }) | undefined;
  let failedRefresh: CalendarEventWindowSelection | undefined;

  for (const query of queryClient.getQueryCache().getAll()) {
    const key = query.queryKey;
    if (
      key.length !== 4 ||
      key[0] !== "action" ||
      key[1] !== "list-events" ||
      key[3] !== ownerEmail ||
      (query.state.status !== "success" && !options.includeFailedRefresh) ||
      (query.state.isInvalidated && !options.includeInvalidated)
    ) {
      continue;
    }

    const params = parseRange(key[2]);
    const updatedAt = query.state.dataUpdatedAt;
    const data = query.state.data;
    if (
      !params ||
      params.range.connectionId !== requested.range.connectionId ||
      params.from > requested.from ||
      params.to < requested.to ||
      updatedAt <= 0 ||
      updatedAt < (options.minUpdatedAt ?? 0) ||
      updatedAt > now ||
      !hasCompleteCoverage(data)
    ) {
      continue;
    }

    const payloadRange = parseRange(data.range, false);
    if (
      !payloadRange ||
      payloadRange.range.from !== params.range.from ||
      payloadRange.range.to !== params.range.to
    ) {
      continue;
    }

    // Only the foreground observer may retain a failed refresh. Never
    // let it displace a successful window or count as prefetched coverage.
    if (query.state.status !== "success") {
      if (
        query.state.status === "error" &&
        (!failedRefresh || updatedAt > failedRefresh.updatedAt)
      ) {
        const { kind } = describeCalendarReadFailure(query.state.error);
        if (
          [
            "busy",
            "unavailable",
            "timeout",
            "network",
            "reachability",
          ].includes(kind)
        )
          failedRefresh = { range: params.range, updatedAt };
      }
      continue;
    }
    const candidate = { ...params, updatedAt };
    if (
      !selected ||
      candidate.to - candidate.from < selected.to - selected.from ||
      (candidate.to - candidate.from === selected.to - selected.from &&
        candidate.updatedAt > selected.updatedAt)
    ) {
      selected = candidate;
    }
  }

  return selected
    ? { range: selected.range, updatedAt: selected.updatedAt }
    : failedRefresh;
}

export type PendingCreateInput = Pick<
  CalendarEvent,
  "calendarId" | "title" | "startAt" | "endAt" | "allDay"
> &
  Partial<Pick<CalendarEvent, "location" | "description" | "startTimeZone">>;

export function paintPendingCreatedEvent(
  queryClient: QueryClient,
  ownerEmail: string,
  input: PendingCreateInput,
  id: string,
  timeZone: string,
): boolean {
  let calendar: CalendarPayload["calendars"][number] | undefined;
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const key = query.queryKey;
    const payload = query.state.data as CalendarPayload | undefined;
    if (!isEventWindowKeyLength(key) || key[3] !== ownerEmail) continue;
    calendar = payload?.calendars.find((item) => item.id === input.calendarId);
    if (calendar) break;
  }
  if (!calendar) return false;
  upsertCalendarEventWindows(
    queryClient,
    ownerEmail,
    {
      location: "",
      description: "",
      ...input,
      id,
      calendarName: calendar.name,
      calendarColor: calendar.color,
      calendarVisible: calendar.visible,
      ...(calendar.provider ? { provider: calendar.provider } : {}),
      ...(calendar.connectionId ? { connectionId: calendar.connectionId } : {}),
      pendingWrite: { id, status: "queued" },
    },
    timeZone,
  );
  return true;
}
