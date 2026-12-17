import { addDays, dateKey, parseDateKey } from "./calendar-dates";

export interface CalendarAllDayDateRange {
  startDate: string;
  endDate: string;
}

export function moveAllDayDateRange(
  range: CalendarAllDayDateRange,
  fromDateKey: string,
  toDateKey: string,
): CalendarAllDayDateRange | null {
  const start = parseDateKey(range.startDate);
  const end = parseDateKey(range.endDate);
  const from = parseDateKey(fromDateKey);
  const to = parseDateKey(toDateKey);
  if (!start || !end || !from || !to || range.startDate >= range.endDate) {
    return null;
  }

  const dayOffset =
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
    86_400_000;
  return {
    startDate: dateKey(addDays(start, dayOffset)),
    endDate: dateKey(addDays(end, dayOffset)),
  };
}

export function resizeAllDayDateRange(
  range: CalendarAllDayDateRange,
  edge: "start" | "end",
  targetDateKey: string,
): CalendarAllDayDateRange | null {
  const start = parseDateKey(range.startDate);
  const end = parseDateKey(range.endDate);
  const target = parseDateKey(targetDateKey);
  if (!start || !end || !target || range.startDate >= range.endDate) {
    return null;
  }

  const lastDate = dateKey(addDays(end, -1));
  if (edge === "end") {
    const lastDay = targetDateKey < range.startDate ? start : target;
    return {
      startDate: range.startDate,
      endDate: dateKey(addDays(lastDay, 1)),
    };
  }
  return {
    startDate: targetDateKey > lastDate ? lastDate : targetDateKey,
    endDate: range.endDate,
  };
}
