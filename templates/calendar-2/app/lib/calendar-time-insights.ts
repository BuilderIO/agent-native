import type { CalendarEvent, CalendarSource } from "@shared/types";

export const calendarInsightCategories = [
  "oneOnOne",
  "groupMeetings",
  "needsResponse",
  "focusTime",
] as const;
type Category = (typeof calendarInsightCategories)[number];
type Interval = { start: number; end: number };
type InsightEvent = Interval & { category: Category };
type PersonTime = { name: string; intervals: Interval[] };

const EIGHT_HOURS_MS = 8 * 60 * 60_000;

export function calendarInsightsPrimary(
  calendars: readonly CalendarSource[],
  email: string,
) {
  const owner = email.trim().toLowerCase();
  const owned = calendars.filter(
    (calendar) =>
      calendar.primary &&
      !calendar.removedFromList &&
      (calendar.accessRole === "owner" ||
        (calendar.provider !== "google_calendar" &&
          calendar.accessRole === undefined &&
          !calendar.readOnly)),
  );
  return (
    owned.find(
      ({ email, providerCalendarId }) =>
        email?.toLowerCase() === owner ||
        providerCalendarId?.toLowerCase() === owner,
    ) ?? (owned.length === 1 ? owned[0] : undefined)
  );
}

function unionDuration(intervals: Interval[]) {
  let duration = 0;
  let previousEnd = -Infinity;
  for (const interval of intervals.sort((a, b) => a.start - b.start)) {
    duration += Math.max(
      0,
      interval.end - Math.max(interval.start, previousEnd),
    );
    previousEnd = Math.max(previousEnd, interval.end);
  }
  return duration;
}

export function calendarTimeInsights(
  events: readonly CalendarEvent[],
  range: { from: string; to: string },
  calendar: CalendarSource,
  ownerEmail: string,
) {
  const from = Date.parse(range.from);
  const to = Date.parse(range.to);
  const selfEmail = (calendar.email ?? ownerEmail).trim().toLowerCase();
  const items: InsightEvent[] = [];
  const people = new Map<string, PersonTime>();
  let meetings = 0;

  for (const event of events) {
    if (
      event.calendarId !== calendar.id ||
      event.allDay ||
      event.status === "cancelled" ||
      event.transparency === "transparent" ||
      event.endTimeUnspecified
    )
      continue;
    const eventStart = Date.parse(event.startAt);
    const eventEnd = Date.parse(event.endAt);
    const start = Math.max(from, eventStart);
    const end = Math.min(to, eventEnd);
    if (!(start < end)) continue;
    if (event.eventType === "focusTime") {
      items.push({ start, end, category: "focusTime" });
      continue;
    }
    if (
      eventEnd - eventStart >= EIGHT_HOURS_MS ||
      event.eventType === "outOfOffice" ||
      event.eventType === "workingLocation" ||
      event.attendeesOmitted
    )
      continue;
    const attendees = new Map(
      (event.attendees ?? [])
        .filter(
          (attendee) =>
            !attendee.self &&
            !attendee.resource &&
            attendee.email.trim() &&
            attendee.email.trim().toLowerCase() !== selfEmail,
        )
        .map((attendee) => [attendee.email.trim().toLowerCase(), attendee]),
    );
    if (!attendees.size) continue;
    const response =
      event.responseStatus ??
      event.attendees?.find(
        (attendee) =>
          attendee.self || attendee.email.trim().toLowerCase() === selfEmail,
      )?.responseStatus ??
      (event.organizerSelf ? "accepted" : undefined);
    if (response === "needsAction") {
      items.push({ start, end, category: "needsResponse" });
      continue;
    }
    if (response !== "accepted") continue;
    items.push({
      start,
      end,
      category: attendees.size === 1 ? "oneOnOne" : "groupMeetings",
    });
    meetings++;
    if (attendees.size > 15) continue;
    for (const [email, attendee] of attendees) {
      if (attendee.responseStatus === "declined") continue;
      const interval = { start, end };
      const person = people.get(email);
      if (person) person.intervals.push(interval);
      else
        people.set(email, {
          name: attendee.displayName?.trim() || email,
          intervals: [interval],
        });
    }
  }

  const breakdown: Record<Category, number> = {
    oneOnOne: 0,
    groupMeetings: 0,
    needsResponse: 0,
    focusTime: 0,
  };
  const deltas = items
    .flatMap((item) => [
      { at: item.start, category: item.category, change: 1 },
      { at: item.end, category: item.category, change: -1 },
    ])
    .sort((a, b) => a.at - b.at);
  const active = new Map<Category, number>();
  let last = from;
  for (const delta of deltas) {
    const priority = calendarInsightCategories.find(
      (category) => (active.get(category) ?? 0) > 0,
    );
    if (priority) breakdown[priority] += delta.at - last;
    active.set(
      delta.category,
      (active.get(delta.category) ?? 0) + delta.change,
    );
    last = delta.at;
  }

  return {
    breakdown,
    meetings,
    meetingTime: breakdown.oneOnOne + breakdown.groupMeetings,
    people: [...people.entries()]
      .map(([email, { name, intervals }]) => ({
        email,
        name,
        duration: unionDuration(intervals),
      }))
      .sort((a, b) => b.duration - a.duration || a.email.localeCompare(b.email))
      .slice(0, 5),
  };
}
