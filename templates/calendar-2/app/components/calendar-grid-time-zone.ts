import type { CalendarHourCycle } from "../../shared/calendar-view-settings";
import {
  calendarWallTimeAt,
  formatWallDateKey,
  type CalendarWallTime,
} from "../../shared/zoned-wall-time";

import { calendarPreferredLocale } from "../lib/calendar-dates";

export type { CalendarWallTime } from "../../shared/zoned-wall-time";

export interface ZonedEventPlacement {
  dayStartAt: number;
  dayEndAt: number;
  startMinute: number;
  endMinute: number;
}

export interface ZonedDayBounds {
  dayStartAt: number;
  dayEndAt: number;
  timeZone: string;
}

function wallTimeScalar(value: CalendarWallTime) {
  return Date.UTC(
    value.year,
    value.month - 1,
    value.day,
    value.hour,
    value.minute,
    value.second,
    value.millisecond,
  );
}

function offsetAt(timestamp: number, timeZone: string) {
  const second = Math.floor(timestamp / 1000) * 1000;
  return wallTimeScalar(calendarWallTimeAt(second, timeZone)) - second;
}

function matchesWallTime(left: CalendarWallTime, right: CalendarWallTime) {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second
  );
}

function wallTimeToTimestamp(
  value: CalendarWallTime,
  timeZone: string,
  notBefore = Number.NEGATIVE_INFINITY,
) {
  const target = wallTimeScalar(value);
  const offsets = new Set<number>();
  const sampleWindow = 36 * 60 * 60 * 1000;
  const sampleStep = 6 * 60 * 60 * 1000;
  for (let delta = -sampleWindow; delta <= sampleWindow; delta += sampleStep) {
    offsets.add(offsetAt(target + delta, timeZone));
  }

  const candidates = Array.from(offsets, (offset) => target - offset);
  const exact = candidates
    .filter((candidate) =>
      matchesWallTime(calendarWallTimeAt(candidate, timeZone), value),
    )
    .sort((left, right) => left - right);
  if (exact.length) {
    return exact.find((candidate) => candidate >= notBefore) ?? exact[0]!;
  }

  const projected = candidates
    .map((candidate) => ({
      candidate,
      wallDelta:
        wallTimeScalar(calendarWallTimeAt(candidate, timeZone)) - target,
    }))
    .sort((left, right) => left.wallDelta - right.wallDelta);
  const afterGap = projected.find((entry) => entry.wallDelta > 0);
  if (afterGap) return afterGap.candidate;
  const beforeGap = projected[projected.length - 1];
  if (beforeGap) return beforeGap.candidate;
  throw new RangeError(`Cannot resolve a local time in ${timeZone}.`);
}

function datePartsFromKey(
  value: string,
): Pick<CalendarWallTime, "year" | "month" | "day"> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError("A calendar date must use YYYY-MM-DD format.");
  }
  const [year, month, day] = value.split("-").map(Number);
  const normalized = new Date(Date.UTC(year!, month! - 1, day!));
  if (
    normalized.getUTCFullYear() !== year ||
    normalized.getUTCMonth() + 1 !== month ||
    normalized.getUTCDate() !== day
  ) {
    throw new RangeError("The calendar date is not valid.");
  }
  return { year: year!, month: month!, day: day! };
}

export function calendarDayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateKeyAtTimeZone(value: Date | number, timeZone: string) {
  return formatWallDateKey(calendarWallTimeAt(value, timeZone));
}

export function wallTimeAt(value: Date | number, timeZone: string) {
  return calendarWallTimeAt(value, timeZone);
}

const DAY_START_CACHE_LIMIT = 4096;
const dayStartCache = new Map<string, number>();

export function zonedDayStart(dayKey: string, timeZone: string) {
  const cacheKey = `${timeZone}|${dayKey}`;
  const cached = dayStartCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const day = datePartsFromKey(dayKey);
  const start = wallTimeToTimestamp(
    { ...day, hour: 0, minute: 0, second: 0, millisecond: 0 },
    timeZone,
  );
  if (dayStartCache.size >= DAY_START_CACHE_LIMIT) dayStartCache.clear();
  dayStartCache.set(cacheKey, start);
  return start;
}

export function zonedDayEnd(dayKey: string, timeZone: string) {
  const day = datePartsFromKey(dayKey);
  const next = new Date(Date.UTC(day.year, day.month - 1, day.day + 1));
  const nextKey = [
    next.getUTCFullYear(),
    String(next.getUTCMonth() + 1).padStart(2, "0"),
    String(next.getUTCDate()).padStart(2, "0"),
  ].join("-");
  return zonedDayStart(nextKey, timeZone);
}

export function zonedDayBounds(
  dayKey: string,
  timeZone: string,
): ZonedDayBounds {
  return {
    dayStartAt: zonedDayStart(dayKey, timeZone),
    dayEndAt: zonedDayEnd(dayKey, timeZone),
    timeZone,
  };
}

export function zonedWallTimeToTimestamp(
  dayKey: string,
  minuteOfDay: number,
  timeZone: string,
  second = 0,
  millisecond = 0,
  notBefore?: number,
) {
  const day = datePartsFromKey(dayKey);
  const normalized = new Date(
    Date.UTC(
      day.year,
      day.month - 1,
      day.day,
      0,
      minuteOfDay,
      second,
      millisecond,
    ),
  );
  return wallTimeToTimestamp(
    {
      year: normalized.getUTCFullYear(),
      month: normalized.getUTCMonth() + 1,
      day: normalized.getUTCDate(),
      hour: normalized.getUTCHours(),
      minute: normalized.getUTCMinutes(),
      second: normalized.getUTCSeconds(),
      millisecond: normalized.getUTCMilliseconds(),
    },
    timeZone,
    notBefore,
  );
}

export function zonedEventPlacement(
  startAt: string | number,
  endAt: string | number,
  dayKey: string,
  timeZone: string,
): ZonedEventPlacement | null {
  return zonedEventPlacementInDayBounds(
    startAt,
    endAt,
    zonedDayBounds(dayKey, timeZone),
  );
}

export function zonedEventPlacementInDayBounds(
  startAt: string | number,
  endAt: string | number,
  bounds: ZonedDayBounds,
): ZonedEventPlacement | null {
  const start = typeof startAt === "string" ? Date.parse(startAt) : startAt;
  const end = typeof endAt === "string" ? Date.parse(endAt) : endAt;
  const { dayStartAt, dayEndAt, timeZone } = bounds;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start ||
    start >= dayEndAt ||
    end <= dayStartAt
  ) {
    return null;
  }
  const startWall =
    start < dayStartAt ? null : calendarWallTimeAt(start, timeZone);
  const endWall = end >= dayEndAt ? null : calendarWallTimeAt(end, timeZone);
  const startMinute = startWall ? startWall.hour * 60 + startWall.minute : 0;
  let endMinute = endWall ? endWall.hour * 60 + endWall.minute : 24 * 60 - 1;
  // Across a fall-back DST transition, wall-clock minutes repeat so an event
  // like 01:30 PDT -> 01:30 PST (or 01:30 PDT -> 01:15 PST) has wall end <= start.
  // Keep its elapsed duration in minutes so it never collapses or inverts.
  if (end > start && endMinute <= startMinute) {
    const elapsedMinutes = Math.max(1, Math.round((end - start) / 60_000));
    endMinute = Math.min(24 * 60 - 1, startMinute + elapsedMinutes);
  }
  return {
    dayStartAt,
    dayEndAt,
    startMinute,
    endMinute,
  };
}

const zonedTimeFormatters = new Map<string, Intl.DateTimeFormat>();

export function formatZonedTime(
  value: Date | number,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
) {
  const date = value instanceof Date ? value : new Date(value);
  const locale = calendarPreferredLocale();
  const cacheKey = `${locale}|${timeZone}|${hourCycle ?? ""}`;
  let formatter = zonedTimeFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      ...(hourCycle ? { hourCycle } : {}),
      minute: "2-digit",
      timeZone,
    });
    zonedTimeFormatters.set(cacheKey, formatter);
  }
  return formatter.format(date);
}

const calendarDayLabelFormatters = new Map<string, Intl.DateTimeFormat>();
const calendarHourFormatters = new Map<string, Intl.DateTimeFormat>();

function getZonedTimeFormatter(
  locale: string,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
) {
  const cacheKey = `${locale}|${timeZone}|${hourCycle ?? ""}`;
  let formatter = zonedTimeFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      ...(hourCycle ? { hourCycle } : {}),
      minute: "2-digit",
      timeZone,
    });
    zonedTimeFormatters.set(cacheKey, formatter);
  }
  return formatter;
}

const latinMinuteFormatters = new Map<string, Intl.DateTimeFormat>();

export function isZeroMinuteAtTimeZone(date: Date, timeZone: string): boolean {
  let formatter = latinMinuteFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
      minute: "numeric",
      timeZone,
    });
    latinMinuteFormatters.set(timeZone, formatter);
  }
  return Number(formatter.format(date)) === 0;
}

export function clockSeparatorOf(parts: Intl.DateTimeFormatPart[]): string {
  const hourIndex = parts.findIndex((part) => part.type === "hour");
  const minuteIndex = parts.findIndex((part) => part.type === "minute");
  if (hourIndex < 0 || minuteIndex < hourIndex) return ":";
  return parts
    .slice(hourIndex + 1, minuteIndex)
    .map((part) => part.value)
    .join("");
}

export function formatZonedEventStartTime(
  value: Date | number,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
) {
  const date = value instanceof Date ? value : new Date(value);
  const locale = calendarPreferredLocale();
  const parts = getZonedTimeFormatter(
    locale,
    timeZone,
    hourCycle,
  ).formatToParts(date);
  const hourIndex = parts.findIndex((part) => part.type === "hour");
  const minuteIndex = parts.findIndex((part) => part.type === "minute");
  const dayPeriodIndex = parts.findIndex((part) => part.type === "dayPeriod");
  const hour = parts[hourIndex]?.value ?? "";
  const minute = parts[minuteIndex]?.value ?? "00";
  const hourMinuteSeparator = parts
    .slice(hourIndex + 1, minuteIndex)
    .map((part) => part.value)
    .join("");
  const dayPeriod =
    dayPeriodIndex < 0 ? "" : (parts[dayPeriodIndex]?.value ?? "");
  const timeCore = `${hour}${isZeroMinuteAtTimeZone(date, timeZone) ? "" : `${hourMinuteSeparator}${minute}`}`;
  if (dayPeriodIndex >= 0 && dayPeriodIndex < hourIndex) {
    const prefixSeparator = parts
      .slice(dayPeriodIndex + 1, hourIndex)
      .map((part) => part.value)
      .join("");
    return `${dayPeriod}${prefixSeparator}${timeCore}`;
  }
  const periodSeparator = parts
    .slice(minuteIndex + 1, dayPeriodIndex < 0 ? parts.length : dayPeriodIndex)
    .map((part) => part.value)
    .join("");

  return `${timeCore}${periodSeparator}${dayPeriod}`;
}

export function formatZonedEventTimeRange(
  start: Date | number,
  end: Date | number,
  timeZone: string,
  hourCycle?: CalendarHourCycle,
) {
  const formatter = getZonedTimeFormatter(
    calendarPreferredLocale(),
    timeZone,
    hourCycle,
  );
  const parts = (value: Date | number) => {
    const instant = value instanceof Date ? value : new Date(value);
    const formatted = formatter.formatToParts(instant);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      formatted.find((item) => item.type === type)?.value ?? "";
    const hour = part("hour");
    const minute = part("minute");
    const dayPeriod = part("dayPeriod");
    return {
      value: `${hour}${isZeroMinuteAtTimeZone(instant, timeZone) ? "" : `${clockSeparatorOf(formatted)}${minute}`}`,
      dayPeriod,
    };
  };
  const startTime = parts(start);
  const endTime = parts(end);
  const suffix = (time: typeof startTime) =>
    time.dayPeriod ? ` ${time.dayPeriod}` : "";

  if (startTime.dayPeriod && startTime.dayPeriod === endTime.dayPeriod) {
    return `${startTime.value} – ${endTime.value}${suffix(endTime)}`;
  }

  return `${startTime.value}${suffix(startTime)} – ${endTime.value}${suffix(endTime)}`;
}

function calendarDayLabelFormatter(
  date: Date,
  options: Intl.DateTimeFormatOptions,
) {
  const dayKey = calendarDayKey(date);
  const { year, month, day } = datePartsFromKey(dayKey);
  const stableNoon = new Date(Date.UTC(year, month - 1, day, 12));
  const locale = calendarPreferredLocale();
  const cacheKey = `${locale}|${JSON.stringify(options)}`;
  let formatter = calendarDayLabelFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      ...options,
      timeZone: "UTC",
    });
    if (calendarDayLabelFormatters.size > 128) {
      calendarDayLabelFormatters.clear();
    }
    calendarDayLabelFormatters.set(cacheKey, formatter);
  }
  return { formatter, stableNoon };
}

export function formatCalendarDayLabel(
  date: Date,
  options: Intl.DateTimeFormatOptions,
) {
  const { formatter, stableNoon } = calendarDayLabelFormatter(date, options);
  return formatter.format(stableNoon);
}

export function formatCalendarDayLabelParts(
  date: Date,
  options: Intl.DateTimeFormatOptions,
) {
  const { formatter, stableNoon } = calendarDayLabelFormatter(date, options);
  return formatter.formatToParts(stableNoon);
}

const CALENDAR_WEEKDAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

/** The shared message-table key for a date's short weekday name ("Sun".."Sat"). */
export function calendarWeekdayShortKey(date: Date): string {
  const dayKey = calendarDayKey(date);
  const { year, month, day } = datePartsFromKey(dayKey);
  const weekday = new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
  return `${CALENDAR_WEEKDAY_KEYS[weekday]}Short`;
}

export function formatCalendarHour(
  hour: number,
  hourCycle?: CalendarHourCycle,
) {
  const locale = calendarPreferredLocale();
  const cacheKey = `${locale}|${hourCycle ?? ""}`;
  let formatter = calendarHourFormatters.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      ...(hourCycle ? { hourCycle } : {}),
      timeZone: "UTC",
    });
    calendarHourFormatters.set(cacheKey, formatter);
  }
  return formatter.format(new Date(Date.UTC(2000, 0, 1, hour)));
}
