import {
  expandRecurringEvents,
  type LocalCalendarRecurrence,
} from "../../../shared/local-calendar-recurrence";

export interface BusyInterval {
  startAt: string;
  endAt: string;
  /**
   * Stored repeat rule. The first occurrence is expanded across the scanned
   * days so a repeating commitment blocks every day it lands on.
   */
  recurrence?: LocalCalendarRecurrence | null | undefined;
  /**
   * IANA timezone the series' wall-clock occurrences belong to, so an event
   * stored in another zone blocks the same instants the calendar shows.
   */
  timeZone?: string | null | undefined;
  /** Wall-clock recurrence origin when it differs from `startAt`. */
  recurrenceAnchorStartAt?: string | null | undefined;
}

export interface AvailabilityRange {
  start: Date;
  end: Date;
}

export interface AvailabilityDay {
  day: Date;
  ranges: AvailabilityRange[];
}

export interface AvailabilityOptions {
  days?: number;
  startHour?: number;
  endHour?: number;
  minMinutes?: number;
}

const SLOT_MINUTES = 30;

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function roundUpToSlot(date: Date): Date {
  const result = new Date(date);
  result.setSeconds(0, 0);
  const remainder = result.getMinutes() % SLOT_MINUTES;
  if (remainder || date.getSeconds() || date.getMilliseconds()) {
    result.setMinutes(result.getMinutes() + (SLOT_MINUTES - remainder));
  }
  return result;
}

/**
 * Free working-hour windows for the next weekdays, in the viewer's local
 * time. A busy interval that cannot be parsed makes the day unavailable
 * rather than free.
 */
export function computeAvailability(
  busy: readonly BusyInterval[],
  now: Date,
  {
    days = 5,
    startHour = 9,
    endHour = 17,
    minMinutes = 30,
  }: AvailabilityOptions = {},
): AvailabilityDay[] {
  const windowStart = startOfDay(now);
  const windowEnd = new Date(windowStart);
  windowEnd.setDate(windowEnd.getDate() + days * 3);
  const intervals = expandRecurringEvents(
    busy.map((interval) => ({
      startsAt: interval.startAt,
      endsAt: interval.endAt,
      recurrence: interval.recurrence ?? null,
      ...(interval.timeZone ? { timeZone: interval.timeZone } : {}),
      ...(interval.recurrenceAnchorStartAt
        ? { recurrenceAnchorStartAt: interval.recurrenceAnchorStartAt }
        : {}),
    })),
    windowStart,
    windowEnd,
  ).map((occurrence) => ({
    start: Date.parse(occurrence.startsAt),
    end: Date.parse(occurrence.endsAt),
  }));
  const unreadable = intervals.some(
    (interval) =>
      !Number.isFinite(interval.start) || !Number.isFinite(interval.end),
  );
  const readable = intervals
    .filter(
      (interval) =>
        Number.isFinite(interval.start) && Number.isFinite(interval.end),
    )
    .sort((a, b) => a.start - b.start);

  const result: AvailabilityDay[] = [];
  const cursor = startOfDay(now);
  for (let scanned = 0; result.length < days && scanned < days * 3; scanned++) {
    const day = new Date(cursor);
    cursor.setDate(cursor.getDate() + 1);
    const weekday = day.getDay();
    if (weekday === 0 || weekday === 6) continue;

    const open = new Date(day);
    open.setHours(startHour, 0, 0, 0);
    const close = new Date(day);
    close.setHours(endHour, 0, 0, 0);
    const from = new Date(
      Math.max(open.getTime(), roundUpToSlot(now).getTime()),
    );
    const ranges: AvailabilityRange[] = [];
    if (!unreadable && from < close) {
      let free = from.getTime();
      for (const interval of readable) {
        if (interval.end <= free || interval.start >= close.getTime()) continue;
        if (interval.start - free >= minMinutes * 60_000) {
          ranges.push({ start: new Date(free), end: new Date(interval.start) });
        }
        free = Math.max(free, interval.end);
      }
      if (close.getTime() - free >= minMinutes * 60_000) {
        ranges.push({ start: new Date(free), end: new Date(close) });
      }
    }
    result.push({ day, ranges });
  }
  return result;
}

const MAX_AVAILABILITY_FORMATTER_CACHE = 32;
const availabilityDateFormatters = new Map<string, Intl.DateTimeFormat>();
const availabilityTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getAvailabilityDateFormatter(locale: string): Intl.DateTimeFormat {
  const existing = availabilityDateFormatters.get(locale);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  if (availabilityDateFormatters.size >= MAX_AVAILABILITY_FORMATTER_CACHE) {
    availabilityDateFormatters.clear();
  }
  availabilityDateFormatters.set(locale, formatter);
  return formatter;
}

function getAvailabilityTimeFormatter(locale: string): Intl.DateTimeFormat {
  const existing = availabilityTimeFormatters.get(locale);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
  if (availabilityTimeFormatters.size >= MAX_AVAILABILITY_FORMATTER_CACHE) {
    availabilityTimeFormatters.clear();
  }
  availabilityTimeFormatters.set(locale, formatter);
  return formatter;
}

export function formatAvailabilityDay(
  { day, ranges }: AvailabilityDay,
  locale: string,
): string {
  const date = getAvailabilityDateFormatter(locale).format(day);
  const time = getAvailabilityTimeFormatter(locale);
  return `${date}: ${ranges
    .map((range) => `${time.format(range.start)} – ${time.format(range.end)}`)
    .join(", ")}`;
}
