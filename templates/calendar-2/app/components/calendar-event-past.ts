import type { CalendarEvent } from "@shared/types";

import {
  zonedDayEnd,
  zonedDayStart,
} from "@/components/calendar-grid-time-zone";
import { parseDateKey } from "@/lib/calendar-dates";
import { allDayEventDateKeys } from "@/lib/calendar-event-day-overlap";
import { timedEventDisplayEndAt } from "@/lib/calendar-event-schedule";

export function calendarEventIsPast(
  event: Pick<
    CalendarEvent,
    | "allDay"
    | "startAt"
    | "endAt"
    | "startDate"
    | "endDate"
    | "endTimeUnspecified"
  >,
  now: Date,
  timeZone: string,
) {
  if (event.allDay) {
    const { start, end } = allDayEventDateKeys(event);
    if (parseDateKey(end)) {
      const boundary =
        start === end
          ? zonedDayEnd(end, timeZone)
          : zonedDayStart(end, timeZone);
      return boundary <= now.getTime();
    }
  }
  return timedEventDisplayEndAt(event) <= now.getTime();
}
