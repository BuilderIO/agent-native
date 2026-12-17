import { isCalendarEventEditable } from "../shared/calendar-event-editable.js";
import { descriptionText } from "../shared/calendar-snapshot-ics.js";
import type { CalendarEvent, CalendarPayload } from "../shared/types.js";
import { instantToOffsetIso } from "../shared/zoned-wall-time.js";
import {
  formatLocalWallTime,
  localTimeFields,
  resolveEventTimeZone,
} from "./display-time-zone.js";
import { decodeGoogleCalendarId } from "./google-calendar-contract.js";

const MAX_TITLE = 160;
const MAX_LOCATION = 80;
const MAX_DIGEST_LOCATION = 60;
const MAX_DESCRIPTION = 160;
const MAX_GUESTS = 5;
const MAX_PERSON = 60;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MIN_DIGEST_MAX_CHARS = 15_000;
const DIGEST_THRESHOLD_CHARS = 8_000;
const PARTIAL_READ_NOTE =
  "Partial: the range read was capped or some events were unreadable, so this is not the whole range. Narrow the range (from/to) and call list-events again for the rest.";

function clip(text: string, max: number) {
  if (text.length <= max) return text;
  const end = /[\ud800-\udbff]/.test(text[max - 2] ?? "") ? max - 2 : max - 1;
  return `${text.slice(0, end)}…`;
}

// The fields needed to describe a schedule. Descriptions, guest lists, response
// comments, conference entry points, and reminders stay out: on a busy week they
// are most of the payload and push the full form past the tool-result cap.
function summaryItem(event: CalendarEvent, displayTimeZone: string | null) {
  const attendees = event.attendees?.length ?? 0;
  const conference =
    event.conferenceLinks?.[0]?.provider ??
    event.conferenceData?.conferenceSolution?.name;
  return {
    id: event.id,
    calendarId: event.calendarId,
    title: clip(event.title, MAX_TITLE),
    start: event.allDay
      ? (event.startDate ?? event.startAt.slice(0, 10))
      : event.startAt,
    end: event.allDay
      ? (event.endDate ?? event.endAt.slice(0, 10))
      : event.endAt,
    ...localTimeFields(event, displayTimeZone),
    ...(event.allDay ? { allDay: true } : {}),
    calendar: event.calendarName,
    ...(event.responseStatus ? { response: event.responseStatus } : {}),
    ...selfAttendanceOptional(event),
    ...(event.status && event.status !== "confirmed"
      ? { status: event.status }
      : {}),
    ...(attendees > 0 ? { attendees } : {}),
    ...(event.attendeesOmitted ? { attendeesOmitted: true } : {}),
    ...(conference ? { conference } : {}),
    ...(event.location ? { location: clip(event.location, MAX_LOCATION) } : {}),
    ...(event.transparency === "transparent" ? { showAs: "free" } : {}),
    ...(event.eventType && event.eventType !== "default"
      ? { eventType: event.eventType }
      : {}),
    ...(event.recurringEventId ? { recurring: true } : {}),
  };
}

type AgentEvent = CalendarEvent & { shortRef?: string };

function compactCalendars(
  calendars: SummaryPayload["calendars"],
  events: CalendarEvent[],
) {
  const entries = new Map(
    calendars.map(({ id, name, visible, readOnly, primary }) => [
      id,
      {
        id,
        name,
        visible,
        readOnly: readOnly === true,
        primary: primary === true,
      },
    ]),
  );
  for (const event of events)
    if (!entries.has(event.calendarId))
      entries.set(event.calendarId, {
        id: event.calendarId,
        name: event.calendarName,
        visible: event.calendarVisible,
        readOnly: event.readOnly === true,
        primary: false,
      });
  return [...entries.values()].map(
    ({ id, name, visible, readOnly, primary }, index) => ({
      key: `c${index + 1}`,
      id,
      name,
      ...(primary ? { primary: true } : {}),
      ...(visible ? {} : { hidden: true }),
      ...(readOnly ? { readOnly: true } : {}),
    }),
  );
}

function selfAttendanceOptional(event: CalendarEvent) {
  return event.attendees?.some(
    (attendee) => attendee.self === true && attendee.optional === true,
  )
    ? { optional: true as const }
    : {};
}

function compactGuests(event: CalendarEvent) {
  const others = (event.attendees ?? []).filter(
    (guest) => !guest.self && !guest.resource && !guest.organizer,
  );
  const named = others
    .sort(
      (left, right) =>
        Number(left.responseStatus === "accepted") -
        Number(right.responseStatus === "accepted"),
    )
    .slice(0, MAX_GUESTS);
  const guests: Record<string, string[]> = {};
  for (const guest of named)
    (guests[guest.responseStatus ?? "unknown"] ??= []).push(
      clip(guest.displayName || guest.email, MAX_PERSON),
    );
  return {
    ...(named.length > 0 ? { guests } : {}),
    ...(others.length > named.length ? { guestsCapped: true } : {}),
  };
}

function organizedByAccount(event: CalendarEvent) {
  const account = decodeGoogleCalendarId(
    event.calendarId,
  )?.accountId.toLowerCase();
  const organizer = event.organizerEmail?.toLowerCase();
  return (
    account !== undefined &&
    (organizer === account ||
      (organizer?.endsWith("@group.calendar.google.com") === true &&
        event.createdBy?.toLowerCase() === account))
  );
}

function compactItem(
  event: AgentEvent,
  displayTimeZone: string | null,
  calendarKeys: ReadonlyMap<string, string>,
) {
  const resolved = resolveEventTimeZone(displayTimeZone, event);
  const at = (instant: string, date: string | undefined) =>
    event.allDay
      ? (date ?? instant.slice(0, 10))
      : instantToOffsetIso(instant, resolved.timeZone);
  const start = at(event.startAt, event.startDate);
  const day = WEEKDAYS[new Date(`${start.slice(0, 10)}T00:00:00Z`).getUTCDay()];
  const description = event.description
    ? descriptionText(event.description)
        .replace(/\(?https?:\/\/\S+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
  const organizer = event.organizerDisplayName || event.organizerEmail;
  return {
    id: event.shortRef ?? event.id,
    calendar: calendarKeys.get(event.calendarId),
    title: clip(event.title, MAX_TITLE),
    ...(day ? { day } : {}),
    start,
    end: at(event.endAt, event.endDate),
    ...(event.allDay ? { allDay: true } : {}),
    ...(!event.allDay &&
    (resolved.source !== "display" ||
      (event.startTimeZone && event.startTimeZone !== displayTimeZone))
      ? {
          timeZone:
            resolved.source !== "display"
              ? resolved.timeZone
              : event.startTimeZone,
        }
      : {}),
    ...(organizedByAccount(event)
      ? { organizerSelf: true }
      : organizer
        ? { organizer: clip(organizer, MAX_PERSON) }
        : {}),
    ...(isCalendarEventEditable(event) ? {} : { canEdit: false }),
    ...(event.responseStatus &&
    !(event.organizerSelf && event.responseStatus === "accepted")
      ? { response: event.responseStatus }
      : {}),
    ...selfAttendanceOptional(event),
    ...(event.attendees?.length ? { guestCount: event.attendees.length } : {}),
    ...compactGuests(event),
    ...(event.attendeesOmitted ? { attendeesOmitted: true } : {}),
    ...(event.guestsCanSeeOtherGuests === false && !event.organizerSelf
      ? { guestsHidden: true }
      : {}),
    ...(event.recurringEventId
      ? { recurring: "occurrence" }
      : event.recurrence?.length
        ? { recurring: "series" }
        : {}),
    ...(event.eventType && event.eventType !== "default"
      ? { eventType: event.eventType }
      : {}),
    ...(event.status && event.status !== "confirmed"
      ? { status: event.status }
      : {}),
    ...(event.transparency === "transparent" ? { showAs: "free" } : {}),
    ...(event.location ? { location: clip(event.location, MAX_LOCATION) } : {}),
    ...(description ? { description: clip(description, MAX_DESCRIPTION) } : {}),
    ...(event.pendingWrite ? { pendingWrite: event.pendingWrite } : {}),
    ...(event.blockedOnCalendars?.length
      ? {
          blockedOn: event.blockedOnCalendars.map(
            ({ calendarId }) => calendarKeys.get(calendarId) ?? calendarId,
          ),
        }
      : {}),
    ...(event.holdGroupId ? { holdGroupId: event.holdGroupId } : {}),
  };
}

function fitReply(
  events: AgentEvent[],
  maxChars: number,
  render: (count: number, usedCalendarsOnly: boolean) => string,
): { count: number; text: string } {
  const whole = render(events.length, false);
  if (whole.length <= maxChars) return { count: events.length, text: whole };
  let best = { count: 0, text: render(0, true) };
  const search = (counts: number[], usedCalendarsOnly: boolean) => {
    let low = 0;
    let high = counts.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const count = counts[middle] ?? 0;
      const text = render(count, usedCalendarsOnly);
      if (text.length <= maxChars) {
        if (count > best.count) best = { count, text };
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
  };
  const pageEnds = events.flatMap((event, index) =>
    index > 0 && events[index - 1]?.startAt !== event.startAt ? [index] : [],
  );
  search(pageEnds, false);
  search([...pageEnds, events.length], true);
  if (best.count === 0)
    search(
      Array.from(
        { length: (pageEnds[0] ?? events.length) - 1 },
        (_, index) => index + 1,
      ),
      true,
    );
  return best;
}

export type SummaryPayload = Pick<
  CalendarPayload,
  "calendars" | "events" | "eventReadIssues" | "coverage" | "googleCalendar"
>;

function eventConference(event: CalendarEvent) {
  return (
    event.conferenceLinks?.[0]?.provider ??
    event.conferenceData?.conferenceSolution?.name
  );
}

function digestDayAndTime(
  event: CalendarEvent,
  displayTimeZone: string | null,
): { day: string; time: string } {
  const resolved = resolveEventTimeZone(displayTimeZone, event);
  const startWall = formatLocalWallTime(
    event.allDay ? (event.startDate ?? event.startAt) : event.startAt,
    resolved.timeZone,
    event.allDay,
  );
  if (startWall) {
    if (event.allDay) {
      return { day: startWall.replace(/ \(all day\)$/, ""), time: "all day" };
    }
    const comma = startWall.indexOf(", ");
    const day = comma > 0 ? startWall.slice(0, comma) : startWall;
    const zoneMatch = startWall.match(/ (?:[A-Z]{2,5}|GMT[+-]\d+(?::\d{2})?)$/);
    const zoneSuffix =
      resolved.source === "display"
        ? ""
        : (zoneMatch?.[0] ?? ` ${resolved.timeZone}`);
    const stripZone = (s: string) =>
      s.replace(/ (?:[A-Z]{2,5}|GMT[+-]\d+(?::\d{2})?)$/, "");
    const startTime = comma > 0 ? stripZone(startWall.slice(comma + 2)) : "";
    const endWall = formatLocalWallTime(event.endAt, resolved.timeZone, false);
    const endComma = endWall ? endWall.indexOf(", ") : -1;
    const endDay = endWall && endComma > 0 ? endWall.slice(0, endComma) : "";
    const endTime =
      endWall && endComma > 0 ? stripZone(endWall.slice(endComma + 2)) : "";
    const range =
      endTime && endDay === day
        ? `${startTime}–${endTime}`
        : endTime
          ? `${startTime}–${endDay} ${endTime}`
          : startTime;
    return { day, time: `${range}${zoneSuffix}` };
  }
  const day = event.allDay
    ? (event.startDate ?? event.startAt.slice(0, 10))
    : event.startAt.slice(0, 10);
  const time = event.allDay
    ? "all day"
    : `${event.startAt.slice(11, 16)}–${event.endAt.slice(11, 16)} UTC`;
  return { day, time };
}

function digestDedupeKey(event: CalendarEvent): string {
  const start = event.allDay
    ? (event.startDate ?? event.startAt.slice(0, 10))
    : event.startAt;
  const end = event.allDay
    ? (event.endDate ?? event.endAt.slice(0, 10))
    : event.endAt;
  return [
    event.title,
    event.calendarId,
    start,
    end,
    event.allDay ? "1" : "0",
    event.calendarName,
    event.responseStatus ?? "",
    event.status ?? "",
    event.location ?? "",
    eventConference(event) ?? "",
    event.transparency ?? "",
    event.eventType ?? "",
  ].join("\0");
}

function unlabeledCalendarName(
  calendars: SummaryPayload["calendars"],
): string | undefined {
  return calendars.length === 1 ? calendars[0]?.name : undefined;
}

function formatDigestLine(
  event: CalendarEvent,
  time: string,
  count: number,
  primaryCalendarName: string | undefined,
): string {
  const parts = [time, clip(event.title, MAX_TITLE)];
  if (event.calendarName && event.calendarName !== primaryCalendarName) {
    parts.push(`[${event.calendarName}]`);
  }
  if (event.status && event.status !== "confirmed") parts.push(event.status);
  if (event.responseStatus) parts.push(event.responseStatus);
  const attendees = event.attendees?.length ?? 0;
  if (attendees > 0) parts.push(`${attendees} guests`);
  const conference = eventConference(event);
  if (conference) parts.push(conference);
  if (event.location)
    parts.push(`loc: ${clip(event.location, MAX_DIGEST_LOCATION)}`);
  if (event.transparency === "transparent") parts.push("free");
  const line = parts.join(" | ");
  return count > 1 ? `${line} (×${count})` : line;
}

type DayDigest = {
  day: string;
  count: number;
  uniqueCount?: number;
  omittedCount?: number;
  items: string[];
};

function buildDayDigest(
  events: CalendarEvent[],
  primaryCalendarName: string | undefined,
  displayTimeZone: string | null,
  budget: number,
): { days: DayDigest[]; uniqueEventCount: number } | null {
  const dayOrder: string[] = [];
  const dayBuckets = new Map<
    string,
    {
      count: number;
      uniqueOrder: string[];
      entries: Map<
        string,
        { event: CalendarEvent; time: string; count: number }
      >;
    }
  >();
  let uniqueEventCount = 0;

  for (const event of events) {
    const { day, time } = digestDayAndTime(event, displayTimeZone);
    let bucket = dayBuckets.get(day);
    if (!bucket) {
      bucket = { count: 0, uniqueOrder: [], entries: new Map() };
      dayBuckets.set(day, bucket);
      dayOrder.push(day);
    }
    bucket.count++;
    const key = digestDedupeKey(event);
    const existing = bucket.entries.get(key);
    if (existing) {
      existing.count++;
    } else {
      bucket.uniqueOrder.push(key);
      bucket.entries.set(key, { event, time, count: 1 });
      uniqueEventCount++;
    }
  }

  const fullDays: DayDigest[] = dayOrder.map((day) => {
    const bucket = dayBuckets.get(day)!;
    const items = bucket.uniqueOrder.map((key) => {
      const entry = bucket.entries.get(key)!;
      return formatDigestLine(
        entry.event,
        entry.time,
        entry.count,
        primaryCalendarName,
      );
    });
    return {
      day,
      count: bucket.count,
      ...(items.length !== bucket.count ? { uniqueCount: items.length } : {}),
      items,
    };
  });

  if (JSON.stringify(fullDays).length <= budget) {
    return { days: fullDays, uniqueEventCount };
  }

  let lo = 1;
  let hi = Math.max(...fullDays.map((d) => d.items.length), 1);
  let best: DayDigest[] | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const capped = fullDays.map((d) =>
      d.items.length > mid
        ? {
            day: d.day,
            count: d.count,
            ...(d.uniqueCount !== undefined
              ? { uniqueCount: d.uniqueCount }
              : {}),
            omittedCount: d.items.length - mid,
            items: d.items.slice(0, mid),
          }
        : d,
    );
    if (JSON.stringify(capped).length <= budget) {
      best = capped;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best ? { days: best, uniqueEventCount } : null;
}

export function visibleWeekDigest(input: {
  payload: SummaryPayload;
  range: { from: string; to: string };
  displayTimeZone: string;
  maxChars: number;
}) {
  const rangeFrom = Date.parse(input.range.from);
  const rangeTo = Date.parse(input.range.to);
  const events = input.payload.events
    .filter(
      (event) =>
        event.calendarVisible &&
        Date.parse(event.startAt) < rangeTo &&
        Date.parse(event.endAt) > rangeFrom,
    )
    .sort(
      (a, b) =>
        Date.parse(a.startAt) - Date.parse(b.startAt) ||
        a.title.localeCompare(b.title),
    );
  const primary = unlabeledCalendarName(input.payload.calendars);
  const digest = buildDayDigest(
    events,
    primary,
    input.displayTimeZone,
    input.maxChars * 2,
  );
  if (!digest || digest.days.some((day) => (day.omittedCount ?? 0) > 0))
    return null;
  const result = {
    range: input.range,
    displayTimeZone: input.displayTimeZone,
    eventCount: events.length,
    uniqueEventCount: digest.uniqueEventCount,
    days: digest.days.map(({ items, ...day }) => ({
      ...day,
      items: items.join("\n"),
    })),
  };
  return JSON.stringify({ visibleWeekDigest: result }, null, 2).length <=
    input.maxChars
    ? result
    : null;
}

// The provider primary flag answers "is this the user's Google primary?", not
// "is this the default calendar?" — a local-only account has no primary and a
// saved default can name any writable calendar. The agent reply marks the
// effective default so "which calendar is my default?" is answerable from one
// list-events call.
function resolveDefaultCalendarId(
  calendars: SummaryPayload["calendars"],
  savedDefaultCalendarId: string | null | undefined,
): string | null {
  if (
    savedDefaultCalendarId &&
    calendars.some(({ id }) => id === savedDefaultCalendarId)
  )
    return savedDefaultCalendarId;
  return (
    calendars.find(({ primary }) => primary === true)?.id ??
    calendars.find(({ visible }) => visible !== false)?.id ??
    null
  );
}

export function summarizeEvents(input: {
  payload: SummaryPayload;
  from: string | null;
  to: string | null;
  maxChars: number;
  displayTimeZone?: string | null;
  defaultCalendarId?: string | null;
  allowDayDigest?: boolean;
  compact?: boolean;
}): string {
  const { payload } = input;
  const displayTimeZone = input.displayTimeZone ?? null;
  const defaultCalendarId = resolveDefaultCalendarId(
    payload.calendars,
    input.defaultCalendarId,
  );
  const calendars =
    defaultCalendarId === null
      ? payload.calendars
      : payload.calendars.map((calendar) =>
          calendar.id !== defaultCalendarId || calendar.primary === true
            ? calendar
            : { ...calendar, primary: true },
        );
  const events = [...payload.events].sort(
    (left, right) =>
      Date.parse(left.startAt) - Date.parse(right.startAt) ||
      left.title.localeCompare(right.title),
  );
  const keyedCalendars = compactCalendars(calendars, events);
  const calendarKeys = new Map(keyedCalendars.map(({ id, key }) => [id, key]));
  const partialRead =
    payload.coverage?.complete === false ||
    (payload.eventReadIssues?.unreadableEvents ?? 0) > 0 ||
    payload.eventReadIssues?.pendingWritesTruncated === true;
  const envelope = {
    range: { from: input.from, to: input.to },
    ...(displayTimeZone
      ? { displayTimeZone }
      : {
          displayTimeZone: null,
          timeZoneNote:
            "Display time zone is unknown; timed events are shown in each event's own time zone (or UTC when an event has none).",
        }),
    eventCount: events.length,
    ...(payload.coverage?.complete === false
      ? { coverageComplete: false }
      : {}),
    ...(payload.eventReadIssues && Object.keys(payload.eventReadIssues).length
      ? { eventReadIssues: payload.eventReadIssues }
      : {}),
    ...(payload.googleCalendar
      ? { googleCalendar: payload.googleCalendar.status }
      : {}),
  };

  const fit = (
    format: "compact" | "summary",
    calendars: { id: string }[],
    items: object[],
  ) =>
    fitReply(events, input.maxChars, (count, usedCalendarsOnly) => {
      const used = new Set(
        events
          .slice(0, count)
          .flatMap((event) => [
            event.calendarId,
            ...(event.blockedOnCalendars ?? []).map(
              (block) => block.calendarId,
            ),
          ]),
      );
      const listed = usedCalendarsOnly
        ? calendars.filter(({ id }) => used.has(id))
        : calendars;
      const calendarsOmitted = calendars.length - listed.length;
      const next = events[count]?.startAt;
      const continueFrom =
        next !== undefined && next !== events[0]?.startAt ? next : undefined;
      const notes = [
        ...(continueFrom
          ? [
              `Only the first ${count} of ${events.length} events fit. Call list-events again with ${format === "compact" ? "" : 'format "summary" and '}from set to continueFrom for the rest.`,
            ]
          : next !== undefined
            ? [
                `Only ${count} of ${events.length} events fit, and a later from would skip others that start at the same time. Use search-events for the rest.`,
              ]
            : partialRead
              ? [PARTIAL_READ_NOTE]
              : []),
        ...(calendarsOmitted > 0
          ? ["Calendars with no event listed here were left out to fit."]
          : []),
      ];
      return JSON.stringify({
        format,
        ...envelope,
        calendars: listed,
        ...(calendarsOmitted > 0 ? { calendarsOmitted } : {}),
        complete: next === undefined && calendarsOmitted === 0 && !partialRead,
        ...(continueFrom ? { continueFrom } : {}),
        ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
        events: items.slice(0, count),
      });
    });

  const summaryItems = events.map((event) =>
    summaryItem(event, displayTimeZone),
  );
  const fitSummary = () =>
    fit(
      "summary",
      calendars.map(({ id, name, visible, primary }) => ({
        id,
        name,
        ...(primary ? { primary: true } : {}),
        ...(visible ? {} : { hidden: true }),
      })),
      summaryItems,
    );

  if (input.compact) {
    const compact = fit(
      "compact",
      keyedCalendars,
      events.map((event) => compactItem(event, displayTimeZone, calendarKeys)),
    );
    if (compact.count === events.length) return compact.text;
    const summary = fitSummary();
    return summary.count > compact.count ? summary.text : compact.text;
  }

  const summary = fitSummary();
  if (
    input.allowDayDigest !== false &&
    (summary.count < events.length ||
      (input.allowDayDigest === true &&
        JSON.stringify(summaryItems).length > DIGEST_THRESHOLD_CHARS)) &&
    input.maxChars >= MIN_DIGEST_MAX_CHARS
  ) {
    const digestEnvelope = {
      format: "summary",
      ...envelope,
      calendars: calendars.map((calendar) => ({
        name: calendar.name,
        ...(calendar.primary ? { primary: true } : {}),
        ...(calendar.visible ? {} : { hidden: true }),
      })),
    };
    const digest = buildDayDigest(
      events,
      unlabeledCalendarName(calendars),
      displayTimeZone,
      input.maxChars - JSON.stringify(digestEnvelope).length - 600,
    );
    if (digest) {
      const omittedEventCount = digest.days.reduce(
        (sum, d) => sum + (d.omittedCount ?? 0),
        0,
      );
      const hasOmitted = omittedEventCount > 0;
      const text = JSON.stringify({
        ...digestEnvelope,
        uniqueEventCount: digest.uniqueEventCount,
        complete: !hasOmitted && !partialRead,
        ...(hasOmitted ? { omittedEventCount } : {}),
        note: hasOmitted
          ? `Partial: ${omittedEventCount} events are not listed. Grouped by day with exact duplicates collapsed (×N) and per-day lists capped to fit the tool-result budget. Narrow the range (from/to) to one day or use search-events to see omitted items and event IDs.`
          : partialRead
            ? PARTIAL_READ_NOTE
            : "Grouped by day with exact duplicates collapsed (×N). Every event in the range is included; use search-events or a 1-day list-events call if you need individual event IDs.",
        days: digest.days,
      });
      if (text.length <= input.maxChars) return text;
    }
  }
  return summary.text;
}
