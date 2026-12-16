import { calendarDayBounds } from "./CalendarSurface";

export type CalendarWeekStartsOn = "sunday" | "monday";

function dateParts(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    throw new Error(`Invalid calendar date: ${value}`);
  }
  const date = new Date(year, month - 1, day, 12);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${value}`);
  }
  return date;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function addCalendarDays(value: string, days: number) {
  const date = dateParts(value);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function calendarWeekDates(
  value: string,
  weekStartsOn: CalendarWeekStartsOn = "sunday",
) {
  const anchor = dateParts(value);
  const firstDay = weekStartsOn === "monday" ? 1 : 0;
  const offset = (anchor.getDay() - firstDay + 7) % 7;
  anchor.setDate(anchor.getDate() - offset);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(anchor);
    date.setDate(anchor.getDate() + index);
    return dateKey(date);
  });
}

/** Provider query bounds are local midnight instants with an exclusive end. */
export function calendarWeekWindow(
  value: string,
  weekStartsOn: CalendarWeekStartsOn = "sunday",
  timeZone?: string,
) {
  const [startKey] = calendarWeekDates(value, weekStartsOn);
  if (!startKey) throw new Error(`Invalid calendar date: ${value}`);
  const endKey = addCalendarDays(startKey, 7);

  return {
    timeMin: calendarDayBounds(startKey, timeZone).start.toISOString(),
    timeMax: calendarDayBounds(endKey, timeZone).start.toISOString(),
  };
}
