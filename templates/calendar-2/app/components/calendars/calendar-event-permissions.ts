import type { CalendarEvent, CalendarSource } from "@shared/types";

import { isCalendarEventEditable } from "@/lib/calendar-event-selection";
import { isOptimisticCopyEvent } from "@/lib/calendar-optimistic-copy";

export function isCalendarSourceWritable(
  calendar: CalendarSource | undefined,
): boolean {
  return Boolean(
    calendar &&
    calendar.readOnly !== true &&
    (calendar.provider !== "google_calendar" ||
      ((calendar.accessRole === "owner" || calendar.accessRole === "writer") &&
        calendar.readOnly === false)),
  );
}

export function isEventCalendarWritable(
  event: CalendarEvent,
  calendars: CalendarSource[],
): boolean {
  const calendar = calendars.find((item) => item.id === event.calendarId);
  return (
    isCalendarSourceWritable(calendar) &&
    (event.provider !== "google_calendar" ||
      calendar?.provider === "google_calendar")
  );
}

export function canWriteCalendarEvent(
  event: CalendarEvent,
  calendars: CalendarSource[],
) {
  return (
    !isOptimisticCopyEvent(event) &&
    isEventCalendarWritable(event, calendars) &&
    (event.provider !== "google_calendar" || event.readOnly === false)
  );
}

export function canEditCalendarEvent(
  event: CalendarEvent,
  calendars: CalendarSource[],
) {
  return (
    canWriteCalendarEvent(event, calendars) && isCalendarEventEditable(event)
  );
}

export function canOpenCalendarEventEditor(
  event: CalendarEvent,
  calendars: CalendarSource[],
) {
  if (!canWriteCalendarEvent(event, calendars)) return false;
  if (isCalendarEventEditable(event)) return true;
  return (
    event.organizerSelf === undefined &&
    event.attendees?.some((attendee) => attendee.self === true) !== true
  );
}

export function canRespondToCalendarEvent(
  event: CalendarEvent,
  calendars: CalendarSource[],
) {
  const calendar = calendars.find((item) => item.id === event.calendarId);
  return Boolean(
    calendar &&
    calendar.readOnly !== true &&
    calendar.accessRole !== "reader" &&
    calendar.accessRole !== "freeBusyReader" &&
    (event.provider !== "google_calendar" ||
      calendar.provider === "google_calendar") &&
    event.status !== "cancelled" &&
    event.attendees?.some((attendee) => attendee.self),
  );
}

export function canInviteToCalendarEvent(
  event: CalendarEvent,
  calendars: CalendarSource[],
) {
  return (
    canWriteCalendarEvent(event, calendars) &&
    !event.recurringEventId &&
    !event.originalStartAt &&
    event.provider === "google_calendar" &&
    (event.guestsCanInviteOthers !== false ||
      event.attendees?.some(
        (attendee) => attendee.self === true && attendee.organizer === true,
      ) === true) &&
    event.status !== "cancelled" &&
    (event.eventType === undefined || event.eventType === "default") &&
    event.attendees?.filter((attendee) => attendee.self === true).length === 1
  );
}
