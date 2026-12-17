import type { CalendarEvent } from "@shared/types";

import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";

export function recurringMoveChangesDay(
  event: CalendarEvent,
  startAt: string,
  endAt: string,
  primaryTimeZone: string,
): boolean {
  const timeZone = event.startTimeZone ?? primaryTimeZone;
  const instantDay = (value: string) =>
    event.allDay && event.provider === "google_calendar"
      ? value.slice(0, 10)
      : dateKeyAtTimeZone(new Date(value), timeZone);
  const currentStartDay = event.allDay
    ? (event.startDate ?? instantDay(event.startAt))
    : instantDay(event.startAt);
  const currentEndDay = event.allDay
    ? (event.endDate ?? instantDay(event.endAt))
    : instantDay(event.endAt);
  return (
    currentStartDay !== instantDay(startAt) ||
    currentEndDay !== instantDay(endAt)
  );
}
