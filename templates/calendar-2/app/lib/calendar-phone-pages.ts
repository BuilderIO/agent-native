import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import type { CalendarViewMode } from "@shared/types";

import {
  zonedDayEnd,
  zonedDayStart,
} from "../components/calendar-grid-time-zone.js";
import { calendarWeekOverscanDays } from "../components/views/calendar-view-events.js";
import { dateKey, shiftVisibleDays, visibleDays } from "./calendar-dates.js";
import type { CalendarEventWindowRange } from "./calendar-event-window.js";

export type CalendarPhonePage = { date: Date; days: Date[] };

export function calendarPhonePages({
  mode,
  date,
  weekStartsOn,
  alignDateToStart,
  showWeekends,
  hiddenWeekdays,
  pageSize,
  singleDayStep = false,
  windowStart,
}: {
  mode: Exclude<CalendarViewMode, "month">;
  date: Date;
  weekStartsOn: CalendarWeekStartsOn;
  alignDateToStart: boolean;
  showWeekends: boolean;
  hiddenWeekdays: readonly number[];
  pageSize: number;
  singleDayStep?: boolean;
  windowStart?: Date | undefined;
}): readonly [CalendarPhonePage, CalendarPhonePage, CalendarPhonePage] {
  const days = visibleDays(
    mode,
    date,
    weekStartsOn,
    alignDateToStart,
    showWeekends,
    hiddenWeekdays,
  );
  const start =
    windowStart ??
    (mode === "week"
      ? visibleDays(
          "day",
          date,
          weekStartsOn,
          false,
          showWeekends,
          hiddenWeekdays,
        )[0]
      : days[0]) ??
    date;
  const count = Math.min(days.length, pageSize);
  const page = (direction: -1 | 0 | 1): CalendarPhonePage => {
    const anchor = shiftVisibleDays(
      start,
      direction * (singleDayStep ? 1 : count),
      showWeekends,
      hiddenWeekdays,
    );
    return {
      date: direction === 0 ? date : anchor,
      days: Array.from({ length: count }, (_, index) =>
        shiftVisibleDays(anchor, index, showWeekends, hiddenWeekdays),
      ),
    };
  };
  return [page(-1), page(0), page(1)];
}

export function calendarPhonePageReadRange(
  days: readonly Date[],
  mode: CalendarViewMode,
  timeZone: string,
  showWeekends: boolean,
  hiddenWeekdays: readonly number[],
): CalendarEventWindowRange {
  const readDays =
    mode === "day" || mode === "week"
      ? calendarWeekOverscanDays(days, showWeekends, hiddenWeekdays)
      : days;
  const first = readDays[0];
  const last = readDays[readDays.length - 1];
  if (!first || !last)
    throw new Error("The calendar page has no visible dates.");
  return {
    from: new Date(zonedDayStart(dateKey(first), timeZone)).toISOString(),
    to: new Date(zonedDayEnd(dateKey(last), timeZone)).toISOString(),
  };
}
