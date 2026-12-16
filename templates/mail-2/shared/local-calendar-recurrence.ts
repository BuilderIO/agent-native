/**
 * Local recurring-calendar expansion.
 *
 * A local calendar event may carry a simple repeat rule: every `interval`
 * days until `endsOn` (inclusive). The stored data holds only the first
 * occurrence, so anywhere the app lists events for a window or measures busy
 * time it has to expand the series itself. These helpers are pure and keep the
 * original wall-clock time of day across daylight-saving changes; an
 * unreadable event is passed through unchanged so callers still see it.
 */

export interface LocalCalendarRecurrence {
  /** Repeat every N days; N is clamped to at least one day. */
  interval: number;
  /** Last local date (YYYY-MM-DD, inclusive) in the series, or null for open-ended. */
  endsOn: string | null;
}

export interface RecurringCalendarEvent {
  startsAt: string;
  endsAt: string;
  recurrence?: LocalCalendarRecurrence | null | undefined;
  /**
   * IANA timezone the series' wall-clock occurrences belong to. When absent,
   * the host's local timezone is used (the browser's for the calendar surface,
   * the server process's for action-side matching). Carrying it makes browser
   * expansion and server anchor validation agree across a DST boundary.
   */
  timeZone?: string | null | undefined;
  recurrenceAnchorStartAt?: string | null | undefined;
}

export interface CalendarOccurrence<T extends RecurringCalendarEvent> {
  /** The event the occurrence came from. */
  event: T;
  startsAt: string;
  /** Zero for the first occurrence, one for the next, and so on. */
  occurrenceIndex: number;
  endsAt: string;
}

/**
 * Most occurrences returned for one event. Because `eventOccurrencesInWindow`
 * seeks to the window first, this caps work inside a very wide window rather
 * than how old the series is.
 */
const MAX_OCCURRENCES = 400;

function addLocalDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

const ZONE_PARTS_OPTIONS: Intl.DateTimeFormatOptions = {
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
};

const zoneFormatterCache = new Map<string, Intl.DateTimeFormat>();

function zoneFormatter(
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
  locale = "en-US",
): Intl.DateTimeFormat {
  const key = `${locale}\u0000${timeZone}\u0000${JSON.stringify(options)}`;
  let formatter = zoneFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone });
    zoneFormatterCache.set(key, formatter);
  }
  return formatter;
}

export function zonedWallClockParts(date: Date, timeZone: string) {
  const parts = zoneFormatter(timeZone, ZONE_PARTS_OPTIONS).formatToParts(date);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** Offset of `timeZone` at `instant`, in milliseconds, ignoring sub-second time. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const at = new Date(Math.floor(instant.getTime() / 1000) * 1000);
  const parts = zonedWallClockParts(at, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - at.getTime();
}

/**
 * The instant whose wall clock in `timeZone` reads as `wallClockUtcMs` (a
 * `Date.UTC(...)` value). Probes offsets across the surrounding days so a
 * daylight-saving transition picks the correct side.
 */
export function instantForWallClock(
  wallClockUtcMs: number,
  timeZone: string,
): Date {
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    offsets.add(
      zoneOffsetMs(new Date(wallClockUtcMs + hours * 60 * 60 * 1000), timeZone),
    );
  }
  const candidates = [...offsets]
    .map((offset) => new Date(wallClockUtcMs - offset))
    .map((candidate) => ({
      candidate,
      wallClock: candidate.getTime() + zoneOffsetMs(candidate, timeZone),
    }))
    .sort((a, b) => {
      const aDelta = a.wallClock - wallClockUtcMs;
      const bDelta = b.wallClock - wallClockUtcMs;
      if (aDelta === 0 && bDelta === 0) {
        return a.candidate.getTime() - b.candidate.getTime();
      }
      if (aDelta >= 0 && bDelta < 0) return -1;
      if (aDelta < 0 && bDelta >= 0) return 1;
      return Math.abs(aDelta) - Math.abs(bDelta);
    });
  return candidates[0]!.candidate;
}

/** Add calendar days while preserving the wall-clock time in `timeZone`. */
function addLocalDaysInTimeZone(
  date: Date,
  days: number,
  timeZone: string,
): Date {
  const parts = zonedWallClockParts(date, timeZone);
  const wallClockUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day + days,
    parts.hour,
    parts.minute,
    parts.second,
    date.getMilliseconds(),
  );
  return instantForWallClock(wallClockUtc, timeZone);
}

/**
 * Advance a series start by `days` calendar days, in `timeZone` when given.
 * A zero-day step returns the stored start untouched: re-normalizing it would
 * discard an explicitly stored instant on an ambiguous fall-back hour.
 */
function occurrenceStart(
  baseStart: Date,
  days: number,
  timeZone: string | null | undefined,
): Date {
  if (days === 0) return baseStart;
  return timeZone
    ? addLocalDaysInTimeZone(baseStart, days, timeZone)
    : addLocalDays(baseStart, days);
}

/**
 * The wall-clock origin a series expands from and the stored `startsAt`'s
 * index within it. Without an explicit anchor this is the stored start itself.
 */
function recurrenceOrigin(
  baseStart: Date,
  anchorStartAt: string | null | undefined,
  stepDays: number,
  timeZone: string | null | undefined,
): { origin: Date; baseIndex: number } {
  if (!anchorStartAt) return { origin: baseStart, baseIndex: 0 };
  const origin = new Date(anchorStartAt);
  if (Number.isNaN(origin.getTime())) {
    return { origin: baseStart, baseIndex: 0 };
  }
  const stepMs = stepDays * 24 * 60 * 60 * 1000;
  const estimate = Math.max(
    0,
    Math.round((baseStart.getTime() - origin.getTime()) / stepMs),
  );
  for (const candidate of [estimate, estimate - 1, estimate + 1]) {
    if (candidate < 0) continue;
    if (
      occurrenceStart(origin, candidate * stepDays, timeZone).getTime() ===
      baseStart.getTime()
    ) {
      return { origin, baseIndex: candidate };
    }
  }
  return { origin: baseStart, baseIndex: 0 };
}

function localDateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = zoneFormatter(
    timeZone,
    { year: "numeric", month: "2-digit", day: "2-digit" },
    "en-CA",
  ).formatToParts(date);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/** Whether an occurrence has stepped past the series' inclusive `endsOn` date. */
function pastSeriesEnd(
  start: Date,
  endsOn: string | null,
  seriesEnd: Date | null,
  timeZone: string | null | undefined,
): boolean {
  if (endsOn === null) return false;
  if (timeZone) return localDateKeyInTimeZone(start, timeZone) > endsOn;
  return seriesEnd !== null && start.getTime() > seriesEnd.getTime();
}

function localDateParts(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    start.getFullYear() !== year ||
    start.getMonth() !== month - 1 ||
    start.getDate() !== day
  ) {
    return null;
  }
  return start;
}

/**
 * Occurrences of a recurring event that overlap `[windowStart, windowEnd)`.
 * Returns an empty list when the event does not recur within the window.
 */
export function eventOccurrencesInWindow<T extends RecurringCalendarEvent>(
  event: T,
  windowStart: Date,
  windowEnd: Date,
  timeZone?: string | null,
): CalendarOccurrence<T>[] {
  const zone = timeZone ?? event.timeZone ?? undefined;
  const baseStart = new Date(event.startsAt);
  const baseEnd = new Date(event.endsAt);
  const recurrence = event.recurrence;
  if (
    !recurrence ||
    Number.isNaN(baseStart.getTime()) ||
    Number.isNaN(baseEnd.getTime()) ||
    !Number.isFinite(windowStart.getTime()) ||
    !Number.isFinite(windowEnd.getTime())
  ) {
    return [];
  }
  const endsOn = recurrence.endsOn;
  const seriesEnd = endsOn === null ? null : localDateParts(endsOn);
  if (endsOn !== null && seriesEnd === null) return [];
  if (seriesEnd) seriesEnd.setHours(23, 59, 59, 999);
  const stepDays = Math.max(1, Math.floor(recurrence.interval));
  const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());
  const { origin, baseIndex } = recurrenceOrigin(
    baseStart,
    event.recurrenceAnchorStartAt,
    stepDays,
    zone,
  );
  const windowStartMs = windowStart.getTime();
  const windowEndMs = windowEnd.getTime();
  const baseStartMs = baseStart.getTime();
  // Seek to the first occurrence that can overlap the window instead of
  // walking the whole series from its first occurrence: a series that started
  // long ago must not exhaust the step guard before reaching the window. An
  // occurrence overlaps when `start + duration > windowStart`, so the earliest
  // candidate starts shortly after `windowStart - duration`.
  const stepMs = stepDays * 24 * 60 * 60 * 1000;
  const earliestMs = windowStartMs - durationMs;
  let firstIndex = 0;
  if (earliestMs > baseStartMs) {
    // Approximate with fixed-length days, then keep one step of margin: the
    // wall-clock steps below can differ from `stepMs` by a zone offset (DST).
    firstIndex = Math.max(
      0,
      Math.floor((earliestMs - baseStartMs) / stepMs) - 1,
    );
  }
  const occurrences: CalendarOccurrence<T>[] = [];
  // Bound the walk to occurrences that could overlap `[windowStart, windowEnd)`.
  // A window wider than MAX_OCCURRENCES steps truncates at the cap; the
  // calendar callers pass day/week/availability windows well under it.
  for (let index = firstIndex; index < firstIndex + MAX_OCCURRENCES; index++) {
    const start = occurrenceStart(origin, (baseIndex + index) * stepDays, zone);
    const startMs = start.getTime();
    if (pastSeriesEnd(start, endsOn, seriesEnd, zone)) break;
    if (startMs >= windowEndMs) break;
    const endMs = startMs + durationMs;
    if (endMs > windowStartMs) {
      occurrences.push({
        event,
        startsAt: start.toISOString(),
        endsAt: new Date(endMs).toISOString(),
        occurrenceIndex: index,
      });
    }
  }
  return occurrences;
}

/** Whether `event` repeats on the given local calendar date (YYYY-MM-DD). */
export function recursOnLocalDate(
  event: RecurringCalendarEvent,
  date: string,
): boolean {
  const dayStart = localDateParts(date);
  if (!dayStart) return false;
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  return eventOccurrencesInWindow(event, dayStart, dayEnd).length > 0;
}

/**
 * One event's occurrences that overlap `[windowStart, windowEnd)`. A
 * non-recurring or unreadable event yields a single occurrence unchanged.
 */
export function expandEventOccurrences<T extends RecurringCalendarEvent>(
  event: T,
  windowStart: Date,
  windowEnd: Date,
): CalendarOccurrence<T>[] {
  const recurrence = event.recurrence;
  const baseStart = new Date(event.startsAt);
  const baseEnd = new Date(event.endsAt);
  if (
    !recurrence ||
    Number.isNaN(baseStart.getTime()) ||
    Number.isNaN(baseEnd.getTime())
  ) {
    return [
      {
        event,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        occurrenceIndex: 0,
      },
    ];
  }
  return eventOccurrencesInWindow(event, windowStart, windowEnd);
}

/**
 * Expand every recurring event into concrete occurrences for the window.
 * Non-recurring events are passed through unchanged so callers can keep
 * treating the result as a plain event list.
 */
function passThrough<T extends RecurringCalendarEvent>(
  event: T,
): CalendarOccurrence<T> {
  return {
    event,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    occurrenceIndex: 0,
  };
}

/**
 * Whether a repeat rule can be expanded safely. A malformed series is passed
 * through unchanged by `expandRecurringEvents` so callers that treat
 * unreadable busy time as unavailable still see it.
 */
function recurrenceIsExpandable(recurrence: LocalCalendarRecurrence): boolean {
  if (!Number.isFinite(recurrence.interval)) return false;
  // Fractional or zero steps are clamped by the expander, not malformed.
  if (recurrence.endsOn === null) return true;
  return localDateParts(recurrence.endsOn) !== null;
}

export function expandRecurringEvents<T extends RecurringCalendarEvent>(
  events: readonly T[],
  windowStart: Date,
  windowEnd: Date,
): CalendarOccurrence<T>[] {
  return events.flatMap((event) => {
    const recurrence = event.recurrence;
    if (!recurrence) return [passThrough(event)];
    const start = Date.parse(event.startsAt);
    const end = Date.parse(event.endsAt);
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      !recurrenceIsExpandable(recurrence)
    ) {
      return [passThrough(event)];
    }
    return eventOccurrencesInWindow(event, windowStart, windowEnd);
  });
}

/** A local calendar date (YYYY-MM-DD) for the given instant. */
export function localDateKey(date: Date, timeZone?: string | null): string {
  if (timeZone) return localDateKeyInTimeZone(date, timeZone);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface RecurrenceOccurrenceLocator<T extends RecurringCalendarEvent> {
  event: T;
  occurrenceIndex: number;
  /** The occurrence's start instant, exactly as it expands. */
  startsAt: string;
  /** The occurrence's end instant, keeping the series' duration. */
  endsAt: string;
  /** Start of the preceding occurrence, or null for the first occurrence. */
  previousStartsAt: string | null;
}

export function findRecurrenceOccurrence<T extends RecurringCalendarEvent>(
  event: T,
  occurrenceStartsAt: string,
  timeZone?: string | null,
): RecurrenceOccurrenceLocator<T> | null {
  const zone = timeZone ?? event.timeZone ?? undefined;
  const baseStart = new Date(event.startsAt);
  const baseEnd = new Date(event.endsAt);
  const anchorMs = Date.parse(occurrenceStartsAt);
  if (
    Number.isNaN(baseStart.getTime()) ||
    Number.isNaN(baseEnd.getTime()) ||
    !Number.isFinite(anchorMs)
  ) {
    return null;
  }
  const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());
  const recurrence = event.recurrence;
  if (!recurrence) {
    if (anchorMs !== baseStart.getTime()) return null;
    return {
      event,
      occurrenceIndex: 0,
      startsAt: baseStart.toISOString(),
      endsAt: new Date(baseStart.getTime() + durationMs).toISOString(),
      previousStartsAt: null,
    };
  }
  const endsOn = recurrence.endsOn;
  const seriesEnd = endsOn === null ? null : localDateParts(endsOn);
  if (endsOn !== null && seriesEnd === null) return null;
  if (seriesEnd) seriesEnd.setHours(23, 59, 59, 999);
  const stepDays = Math.max(1, Math.floor(recurrence.interval));
  const stepMs = stepDays * 24 * 60 * 60 * 1000;
  const { origin, baseIndex } = recurrenceOrigin(
    baseStart,
    event.recurrenceAnchorStartAt,
    stepDays,
    zone,
  );
  // A wall-clock day step can differ from `stepMs` by a zone offset (DST), so
  // check the neighbouring indices too instead of trusting the estimate.
  const estimate = Math.round((anchorMs - baseStart.getTime()) / stepMs);
  for (const index of [estimate, estimate - 1, estimate + 1]) {
    if (index < 0) continue;
    const start = occurrenceStart(origin, (baseIndex + index) * stepDays, zone);
    if (start.getTime() !== anchorMs) continue;
    if (pastSeriesEnd(start, endsOn, seriesEnd, zone)) return null;
    return {
      event,
      occurrenceIndex: index,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + durationMs).toISOString(),
      previousStartsAt:
        index === 0
          ? null
          : occurrenceStart(
              origin,
              (baseIndex + index - 1) * stepDays,
              zone,
            ).toISOString(),
    };
  }
  return null;
}
