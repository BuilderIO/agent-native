import type { CalendarEvent } from "../../shared/types.js";
import {
  calendarEventsForWindow,
  type CalendarEventWindowRange,
} from "./calendar-event-window.js";

export function selectionDate(
  event: CalendarEvent,
  start: string,
  current: string,
  range: CalendarEventWindowRange,
  timeZone: string,
): string {
  return calendarEventsForWindow([event], range, timeZone).length > 0
    ? current
    : start;
}
