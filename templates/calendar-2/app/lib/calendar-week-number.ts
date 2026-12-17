import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import type { CalendarViewMode } from "@shared/types";

import { visibleDays } from "@/lib/calendar-dates";
import { calendarIsoWeekNumber } from "@/lib/calendar-view-settings";

export function calendarPeriodWeekNumber({
  mode,
  date,
  weekStartsOn = 0,
  alignDateToStart = false,
  showWeekends = true,
}: {
  mode: CalendarViewMode;
  date: Date;
  weekStartsOn?: CalendarWeekStartsOn;
  alignDateToStart?: boolean;
  showWeekends?: boolean;
}) {
  const days = visibleDays(
    mode,
    date,
    weekStartsOn,
    alignDateToStart,
    showWeekends,
  );
  const periodStart =
    mode === "week" && !showWeekends
      ? days.find((day) => day.getDay() !== 0 && day.getDay() !== 6)!
      : days[0]!;
  const beginsOn =
    !showWeekends && weekStartsOn === 0
      ? 1
      : weekStartsOn === 6 && !showWeekends
        ? 0
        : weekStartsOn;
  const lastWeekday = (beginsOn + 6) % 7;
  const anchor = new Date(periodStart);
  anchor.setDate(anchor.getDate() + ((lastWeekday - anchor.getDay() + 7) % 7));
  return calendarIsoWeekNumber(anchor);
}
