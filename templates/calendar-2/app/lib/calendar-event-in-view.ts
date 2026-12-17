import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import { allDayEventDateKey } from "@shared/calendar-visible-range";
import type { CalendarEvent } from "@shared/types";

import {
  addDays,
  dateKey,
  displayedDays,
  parseDateKey,
} from "@/lib/calendar-dates";
import { allDayEventDateKeys } from "@/lib/calendar-event-day-overlap";
import {
  calendarDatePath,
  readCalendarLocation,
} from "@/lib/calendar-location-state";

const dateKeyFormatterCache = new Map<string, Intl.DateTimeFormat>();

function dateKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateKeyFormatterCache.get(timeZone);
  if (!formatter) {
    const options: Intl.DateTimeFormatOptions = {
      calendar: "gregory",
      numberingSystem: "latn",
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    };
    try {
      formatter = new Intl.DateTimeFormat("en-CA", options);
    } catch {
      formatter = new Intl.DateTimeFormat("en-CA", {
        ...options,
        timeZone: "UTC",
      });
    }
    dateKeyFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function formatInstantDateKey(ms: number, timeZone: string): string | null {
  if (!Number.isFinite(ms)) return null;
  const parts = dateKeyFormatter(timeZone).formatToParts(new Date(ms));
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  if (!values.year || !values.month || !values.day) return null;
  return `${values.year}-${values.month}-${values.day}`;
}

export function eventDateKeyInTimeZone(
  event: Pick<CalendarEvent, "startAt" | "startDate" | "allDay">,
  timeZone: string,
): string | null {
  if (event.allDay) {
    const startKey = allDayEventDateKey(event.startAt, event.startDate);
    if (startKey && parseDateKey(startKey)) return startKey;
  }
  return formatInstantDateKey(Date.parse(event.startAt), timeZone);
}

export interface VisibleDateKeyRange {
  startDateKey: string;
  endDateKey: string;
}

export function visibleDateRangeForLocation(
  pathname: string,
  search: string,
  weekStartsOn: CalendarWeekStartsOn = 0,
  fallbackDate: Date = new Date(),
  hiddenWeekdays: readonly number[] = [],
): VisibleDateKeyRange | null {
  const location = readCalendarLocation(pathname, search);
  const anchor = parseDateKey(location.date) ?? fallbackDate;
  if (Number.isNaN(anchor.getTime())) return null;
  const mode = location.view ?? "week";
  const days = displayedDays(
    mode,
    anchor,
    weekStartsOn,
    false,
    true,
    hiddenWeekdays,
  );
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last) return null;
  return {
    startDateKey: dateKey(first),
    endDateKey: dateKey(last),
  };
}

export function isCalendarEventInVisibleRange(
  event: Pick<
    CalendarEvent,
    "startAt" | "endAt" | "startDate" | "endDate" | "allDay"
  >,
  range: VisibleDateKeyRange,
  timeZone: string,
): boolean {
  const startKey = eventDateKeyInTimeZone(event, timeZone);
  if (!startKey) return true;
  if (event.allDay) {
    const { end: exclusiveEndKey } = allDayEventDateKeys(event);
    const parsedEnd = exclusiveEndKey ? parseDateKey(exclusiveEndKey) : null;
    const inclusiveEndKey = parsedEnd
      ? dateKey(addDays(parsedEnd, -1))
      : startKey;
    const effectiveEndKey =
      inclusiveEndKey >= startKey ? inclusiveEndKey : startKey;
    return (
      effectiveEndKey >= range.startDateKey && startKey <= range.endDateKey
    );
  }
  const startMs = Date.parse(event.startAt);
  const endMs = Date.parse(event.endAt);
  const inclusiveEndMs =
    Number.isFinite(endMs) && Number.isFinite(startMs) && endMs > startMs
      ? endMs - 1
      : startMs;
  const endKey = formatInstantDateKey(inclusiveEndMs, timeZone) ?? startKey;
  return endKey >= range.startDateKey && startKey <= range.endDateKey;
}

export function calendarGoToEventHref(
  pathname: string,
  search: string,
  targetDateKey: string,
): string {
  const location = readCalendarLocation(pathname, search);
  const params = new URLSearchParams(search);
  if (location.fromPath && location.view) {
    const nextPath = calendarDatePath(location.view, targetDateKey);
    if (nextPath) {
      if (params.has("date")) params.set("date", targetDateKey);
      const nextSearch = params.toString();
      return `${nextPath}${nextSearch ? `?${nextSearch}` : ""}`;
    }
  }
  params.set("date", targetDateKey);
  const nextSearch = params.toString();
  return `${pathname}${nextSearch ? `?${nextSearch}` : ""}`;
}
