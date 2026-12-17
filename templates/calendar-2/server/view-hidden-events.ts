import { isCalendarEventDeclinedByCurrentUser } from "../app/lib/calendar-view-settings.js";
import {
  calendarHiddenWeekdays,
  type CalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import type { CalendarEvent } from "../shared/types.js";

const MAX_SPAN_DAYS = 7;

function coveredWeekdays(
  event: Pick<
    CalendarEvent,
    "startAt" | "endAt" | "allDay" | "startDate" | "endDate"
  >,
  timeZone: string,
): number[] {
  const toDay = (value: string) =>
    event.allDay
      ? value.slice(0, 10)
      : new Intl.DateTimeFormat("en-CA", {
          timeZone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(value));
  const first = toDay(
    event.allDay ? (event.startDate ?? event.startAt) : event.startAt,
  );
  const exclusiveEnd = toDay(
    event.allDay ? (event.endDate ?? event.endAt) : event.endAt,
  );
  const cursor = new Date(`${first}T00:00:00.000Z`);
  const stop = new Date(`${exclusiveEnd}T00:00:00.000Z`);
  if (!Number.isFinite(cursor.getTime())) return [];
  const days = new Set<number>();
  for (let count = 0; count < MAX_SPAN_DAYS; count++) {
    days.add(cursor.getUTCDay());
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (!(cursor.getTime() < stop.getTime())) break;
  }
  return [...days];
}

export function eventHiddenByViewSettings(
  event: CalendarEvent,
  settings: Pick<
    CalendarViewSettings,
    "showDeclinedEvents" | "showWeekends" | "hiddenWeekdays"
  >,
  timeZone: string | null,
): boolean {
  if (
    !settings.showDeclinedEvents &&
    isCalendarEventDeclinedByCurrentUser(event)
  )
    return true;
  if (!timeZone) return false;
  const hidden = new Set<number>(calendarHiddenWeekdays(settings));
  if (hidden.size === 0) return false;
  const days = coveredWeekdays(event, timeZone);
  return days.length > 0 && days.every((day) => hidden.has(day));
}
