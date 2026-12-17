// Order for the sidebar agenda. Events are ordered by start time; events that
// begin together are ordered by the primary calendar, then an event with both a
// conferencing link and attendees, then a conferencing link, then attendees,
// and finally by the viewer's own response (accepted, needs action, tentative).
//
// Everything here is read-only and derived from the event already on screen;
// no provider call is made.

import type { CalendarEvent } from "@shared/types";

import { calendarEventMeetingUrl } from "@/components/calendars/shortcut-meeting";

export interface CalendarAgendaOrderOptions {
  /** The account's primary calendar, preferred when start times tie. */
  primaryCalendarId?: string | undefined;
}

function isPrimaryCalendar(
  event: CalendarEvent,
  primaryCalendarId: string | undefined,
): boolean {
  return (
    primaryCalendarId !== undefined && event.calendarId === primaryCalendarId
  );
}

// Any attendee counts, including a room or other resource. The check looks only at whether the
// attendee list is nonempty, not at who the attendee is, so a booking with only a conference room
// still outranks a solo hold at the same time.
function hasAttendees(event: CalendarEvent): boolean {
  return (event.attendees ?? []).length > 0;
}

function hasConferencing(event: CalendarEvent): boolean {
  return calendarEventMeetingUrl(event) !== undefined;
}

// Lower rank sorts first. Declined and unknown responses share the last rank so
// they keep their incoming order against each other.
const RESPONSE_RANK: Readonly<Record<string, number>> = {
  accepted: 0,
  needsAction: 1,
  tentative: 2,
  declined: 3,
};

function responseRank(event: CalendarEvent): number {
  return RESPONSE_RANK[event.responseStatus ?? ""] ?? 4;
}

export function compareCalendarAgendaEvents(
  left: CalendarEvent,
  right: CalendarEvent,
  options: CalendarAgendaOrderOptions = {},
): number {
  const leftStart = Date.parse(left.startAt);
  const rightStart = Date.parse(right.startAt);
  const leftReadable = Number.isFinite(leftStart);
  const rightReadable = Number.isFinite(rightStart);
  if (!leftReadable && !rightReadable) return 0;
  if (!leftReadable) return 1;
  if (!rightReadable) return -1;
  const byStart = leftStart - rightStart;
  if (byStart !== 0) return byStart;

  const leftPrimary = isPrimaryCalendar(left, options.primaryCalendarId);
  const rightPrimary = isPrimaryCalendar(right, options.primaryCalendarId);
  if (leftPrimary !== rightPrimary) return leftPrimary ? -1 : 1;

  const leftConferencing = hasConferencing(left);
  const rightConferencing = hasConferencing(right);
  const leftAttendees = hasAttendees(left);
  const rightAttendees = hasAttendees(right);
  const leftBoth = leftConferencing && leftAttendees;
  const rightBoth = rightConferencing && rightAttendees;
  if (leftBoth !== rightBoth) return leftBoth ? -1 : 1;
  if (leftConferencing !== rightConferencing) return leftConferencing ? -1 : 1;
  if (leftAttendees !== rightAttendees) return leftAttendees ? -1 : 1;

  return responseRank(left) - responseRank(right);
}
