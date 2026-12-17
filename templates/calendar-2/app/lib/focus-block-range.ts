import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";

import {
  dateKeyAtTimeZone,
  zonedDayStart,
} from "@/components/calendar-grid-time-zone";
import {
  addDays,
  dateKey,
  parseDateKey,
  visibleDays,
  type CalendarViewMode,
} from "@/lib/calendar-dates";

const MIN_REMAINING_MS = 2 * 60 * 60 * 1000;
const FALLBACK_SPAN_DAYS = 7;
const MAX_SPAN_DAYS = 14;

export function focusBlockSearchRange(input: {
  selectedDate: Date;
  mode: CalendarViewMode;
  weekStartsOn: CalendarWeekStartsOn;
  alignDateToStart: boolean;
  showWeekends: boolean;
  timeZone: string;
  now?: Date;
}): { from: string; to: string } {
  const now = input.now ?? new Date();
  const todayKey = dateKeyAtTimeZone(now, input.timeZone);
  const todayDate = parseDateKey(todayKey) ?? now;

  let startDay: Date;
  let endDayExclusive: Date;

  if (input.mode === "month") {
    const monthStart = new Date(
      input.selectedDate.getFullYear(),
      input.selectedDate.getMonth(),
      1,
    );
    startDay = dateKey(monthStart) < todayKey ? todayDate : monthStart;
    endDayExclusive = addDays(startDay, FALLBACK_SPAN_DAYS);
  } else {
    const days = visibleDays(
      input.mode,
      input.selectedDate,
      input.weekStartsOn,
      input.alignDateToStart,
      input.showWeekends,
    );
    startDay = days[0] ?? input.selectedDate;
    endDayExclusive = addDays(days[days.length - 1] ?? startDay, 1);
  }

  let fromMs = zonedDayStart(dateKey(startDay), input.timeZone);
  let toMs = zonedDayStart(dateKey(endDayExclusive), input.timeZone);

  const effectiveStartMs = Math.max(fromMs, now.getTime());
  if (toMs - effectiveStartMs < MIN_REMAINING_MS) {
    fromMs = zonedDayStart(todayKey, input.timeZone);
    toMs = zonedDayStart(
      dateKey(addDays(todayDate, FALLBACK_SPAN_DAYS)),
      input.timeZone,
    );
  }

  const maxToMs = fromMs + MAX_SPAN_DAYS * 24 * 60 * 60 * 1000;
  if (toMs > maxToMs) {
    toMs = maxToMs;
  }

  return {
    from: new Date(fromMs).toISOString(),
    to: new Date(toMs).toISOString(),
  };
}
