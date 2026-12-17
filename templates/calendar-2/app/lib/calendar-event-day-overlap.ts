import { allDayEventDateKey } from "@shared/calendar-visible-range";
import type { CalendarEvent } from "@shared/types";

import {
  calendarDayKey,
  zonedDayBounds,
  zonedEventPlacement,
} from "../components/calendar-grid-time-zone";
import { parseDateKey } from "./calendar-dates";
import { timedEventDisplayEndAt } from "./calendar-event-schedule";

export function allDayEventDateKeys(
  event: Pick<CalendarEvent, "startAt" | "endAt" | "startDate" | "endDate">,
) {
  return {
    start: allDayEventDateKey(event.startAt, event.startDate),
    end: allDayEventDateKey(event.endAt, event.endDate),
  };
}

/**
 * True when an event is drawn on `day`: a timed event whose display interval
 * overlaps the day's bounds, or an all-day event whose date span covers it.
 * The grid and keyboard navigation share this so both agree on which events
 * are actually on screen, including multi-day events that cross a visible day.
 */
export function calendarEventOverlapsDay(
  event: CalendarEvent,
  day: Date,
  timeZone: string,
): boolean {
  const dayKey = calendarDayKey(day);
  if (event.allDay) {
    const { start, end } = allDayEventDateKeys(event);
    return Boolean(
      parseDateKey(start) &&
      parseDateKey(end) &&
      start <= dayKey &&
      (end > dayKey || (end === start && start === dayKey)),
    );
  }
  const displayEndAt = timedEventDisplayEndAt(event);
  const start = Date.parse(event.startAt);
  if (start === displayEndAt) {
    const bounds = zonedDayBounds(dayKey, timeZone);
    return start >= bounds.dayStartAt && start < bounds.dayEndAt;
  }
  return (
    zonedEventPlacement(event.startAt, displayEndAt, dayKey, timeZone) !== null
  );
}
