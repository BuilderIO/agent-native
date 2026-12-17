import { z } from "zod";

import type { CalendarWeekStartsOn } from "./calendar-view-settings.js";
import type {
  CalendarEvent,
  CalendarViewMode as CalendarViewModeType,
} from "./types.js";

export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(value + "T00:00:00.000Z");
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Date must be a real calendar day.");

export function calendarVisibleRange(input: {
  date: string;
  calendarViewMode: CalendarViewModeType;
  timeZone: string;
  weekStartsOn?: CalendarWeekStartsOn;
}): { from: string; to: string } {
  const anchor = new Date(`${input.date}T00:00:00.000Z`);
  if (
    Number.isNaN(anchor.getTime()) ||
    anchor.toISOString().slice(0, 10) !== input.date
  ) {
    throw new Error("The current calendar date is invalid.");
  }

  const weekStartsOn = input.weekStartsOn ?? 0;
  const offsetFromWeekStart = (date: Date) =>
    (date.getUTCDay() - weekStartsOn + 7) % 7;
  let first = new Date(anchor);
  let dayCount = 1;
  if (input.calendarViewMode === "week") {
    first.setUTCDate(first.getUTCDate() - offsetFromWeekStart(first));
    dayCount = 7;
  } else if (input.calendarViewMode === "month") {
    const firstOfMonth = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1),
    );
    first = new Date(firstOfMonth);
    first.setUTCDate(first.getUTCDate() - offsetFromWeekStart(first));
    dayCount = 42;
  } else if (input.calendarViewMode.startsWith("days-")) {
    dayCount = Number(input.calendarViewMode.slice("days-".length));
    if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 31) {
      throw new Error("The current calendar day count is invalid.");
    }
  }

  const end = new Date(first);
  end.setUTCDate(end.getUTCDate() + dayCount);
  return {
    from: startOfLocalDate(utcDateKey(first), input.timeZone),
    to: startOfLocalDate(utcDateKey(end), input.timeZone),
  };
}

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function localDateKey(date: Date): string {
  return `${date.getFullYear().toString().padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function allDayEventDateKey(value: string, date?: string) {
  if (date !== undefined) return date;
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";
  const instant = new Date(timestamp);
  return timestamp % 86_400_000 === 0
    ? utcDateKey(instant)
    : localDateKey(instant);
}

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();

function getDateKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateKeyFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateKeyFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function startOfLocalDate(dateKey: string, timeZone: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    throw new Error(`The date ${dateKey} is not a calendar date.`);
  }
  const target = `${year.toString().padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const formatter = getDateKeyFormatter(timeZone);
  const dateKeyAt = (time: number) => {
    const values = Object.fromEntries(
      formatter
        .formatToParts(new Date(time))
        .map((part) => [part.type, part.value]),
    );
    return `${values.year}-${values.month}-${values.day}`;
  };

  const center = Date.UTC(year, month - 1, day);
  let low = center - 36 * 60 * 60 * 1000;
  let high = center + 36 * 60 * 60 * 1000;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (dateKeyAt(middle) < target) low = middle + 1;
    else high = middle;
  }
  if (dateKeyAt(low) !== target) {
    throw new Error(`The date ${target} does not exist in ${timeZone}.`);
  }
  return new Date(low).toISOString();
}

export function eventDateInTimeZone(
  event: CalendarEvent,
  timeZone: string,
): string {
  if (event.allDay) {
    const date = allDayEventDateKey(event.startAt, event.startDate);
    if (date) return calendarDateSchema.parse(date);
  }

  const start = new Date(event.startAt);
  if (Number.isNaN(start.getTime())) {
    throw new Error("The selected event has an invalid start time.");
  }
  return dateKeyInTimeZone(start, timeZone);
}

export function dateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = getDateKeyFormatter(timeZone).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return calendarDateSchema.parse(
    `${values.year}-${values.month}-${values.day}`,
  );
}

export function agentEventNavigationCommand(input: {
  event: Pick<CalendarEvent, "startAt" | "allDay" | "startDate"> & {
    id: string;
  };
  currentDate: string | undefined;
  currentMode: CalendarViewModeType;
  timeZone: string | undefined;
  weekStartsOn?: CalendarWeekStartsOn;
}): { eventId: string; date?: string } | null {
  const { event, currentDate, currentMode, timeZone, weekStartsOn } = input;
  if (!currentDate || !timeZone) return null;
  const eventDate = eventDateInTimeZone(event as CalendarEvent, timeZone);
  const visible = calendarVisibleRange({
    date: currentDate,
    calendarViewMode: currentMode,
    timeZone,
    ...(weekStartsOn === undefined ? {} : { weekStartsOn }),
  });
  const dayStart = calendarVisibleRange({
    date: eventDate,
    calendarViewMode: "day",
    timeZone,
  }).from;
  const inRange = dayStart >= visible.from && dayStart < visible.to;
  return inRange
    ? { eventId: event.id }
    : { eventId: event.id, date: eventDate };
}
