const WALL_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|([+-])(\d{2}):?(\d{2}))?)?$/i;
const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;

function utcTimestamp(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (
    year < 1 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const date = new Date(utcTimestamp(year, month, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isRealClockTime(
  hour: number,
  minute: number,
  second: number,
): boolean {
  return (
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

export function parseCalendarDateKey(
  value: string,
): { year: number; month: number; day: number } | null {
  const match = DATE_ONLY.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isRealCalendarDate(year, month, day)) return null;
  return { year, month, day };
}

export function parseStrictTimestampMs(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;
  const match = ISO_TIMESTAMP.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isRealCalendarDate(year, month, day)) return Number.NaN;
    if (match[4] !== undefined) {
      const hour = Number(match[4]);
      const minute = Number(match[5]);
      const second = Number(match[6] ?? 0);
      if (!isRealClockTime(hour, minute, second)) return Number.NaN;
    }
    if (match[7] !== undefined) {
      const offsetHour = Number(match[8]);
      const offsetMinute = Number(match[9]);
      if (offsetHour > 23 || offsetMinute > 59) return Number.NaN;
    }
    if (match[4] !== undefined && !HAS_OFFSET.test(trimmed)) {
      return Date.parse(`${trimmed.replace(" ", "T")}Z`);
    }
    return Date.parse(trimmed);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return Number.NaN;
  return Date.parse(trimmed);
}

const ZONED_WALL_TIME_CACHE_LIMIT = 128;
const knownTimeZoneCache = new Map<string, boolean>();
const offsetFormatterCache = new Map<string | undefined, Intl.DateTimeFormat>();

export function isKnownTimeZone(timeZone: string): boolean {
  if (!/^[A-Za-z]/.test(timeZone)) return false;
  const cached = knownTimeZoneCache.get(timeZone);
  if (cached !== undefined) return cached;
  if (knownTimeZoneCache.size >= ZONED_WALL_TIME_CACHE_LIMIT) {
    knownTimeZoneCache.clear();
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    knownTimeZoneCache.set(timeZone, true);
    return true;
  } catch {
    knownTimeZoneCache.set(timeZone, false);
    return false;
  }
}

export function hasUtcOffset(value: string): boolean {
  return HAS_OFFSET.test(value.trim());
}

function getOffsetFormatter(timeZone?: string): Intl.DateTimeFormat {
  let formatter = offsetFormatterCache.get(timeZone);
  if (!formatter) {
    if (offsetFormatterCache.size >= ZONED_WALL_TIME_CACHE_LIMIT) {
      offsetFormatterCache.clear();
    }
    formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    offsetFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export interface CalendarWallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

export function calendarWallTimeAt(
  instant: Date | number,
  timeZone?: string,
): CalendarWallTime {
  const date = typeof instant === "number" ? new Date(instant) : instant;
  const parts = new Map(
    getOffsetFormatter(timeZone)
      .formatToParts(date)
      .map(({ type, value }) => [type, Number(value)] as const),
  );
  const read = (field: Intl.DateTimeFormatPartTypes) => {
    const value = parts.get(field);
    if (value === undefined)
      throw new RangeError("Incomplete calendar wall time.");
    return value;
  };
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
    millisecond: date.getUTCMilliseconds(),
  };
}

export function formatWallDateKey({
  year,
  month,
  day,
}: CalendarWallTime): string {
  return [year, month, day]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0"))
    .join("-");
}

function offsetMinutesAt(instantMs: number, timeZone: string): number {
  const wall = calendarWallTimeAt(instantMs, timeZone);
  const local = utcTimestamp(
    wall.year,
    wall.month,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
  );
  return Math.round((local - instantMs + wall.millisecond) / 60_000);
}

export function instantToOffsetIso(value: string, timeZone: string): string {
  const instant = Date.parse(value);
  if (!Number.isFinite(instant) || !isKnownTimeZone(timeZone)) return value;
  const offset = offsetMinutesAt(instant, timeZone);
  const wall = new Date(instant + offset * 60_000).toISOString();
  const pad = (part: number) => String(part).padStart(2, "0");
  const size = Math.abs(offset);
  return `${wall.slice(0, wall.slice(17, 19) === "00" ? 16 : 19)}${offset < 0 ? "-" : "+"}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
}

/**
 * Converts a wall time with no offset ("2026-11-17T14:00") in an IANA zone to
 * an ISO instant. Re-checks the offset at the first guess so times next to a
 * DST change land on the right side; a time skipped by a spring-forward gap
 * resolves forward, an ambiguous fall-back time resolves to the first pass.
 * Throws on a malformed value or an unknown zone.
 */
export function wallTimeToIso(wallTime: string, timeZone: string): string {
  const match = WALL_TIME.exec(wallTime.trim());
  if (!match) {
    throw new Error(
      `Expected an ISO time with an offset or a wall time like 2026-11-17T14:00, got "${wallTime}".`,
    );
  }
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = match
    .slice(1)
    .map((part) => Number(part ?? 0));
  if (
    !isRealCalendarDate(year, month, day) ||
    !isRealClockTime(hour, minute, second)
  ) {
    throw new Error(`"${wallTime}" is not a real calendar date.`);
  }
  const asUtc = utcTimestamp(year, month, day, hour, minute, second);
  const before = offsetMinutesAt(asUtc - 86_400_000, timeZone);
  const after = offsetMinutesAt(asUtc + 86_400_000, timeZone);
  const valid = [before, after]
    .filter((offset, index, all) => all.indexOf(offset) === index)
    .map((offset) => asUtc - offset * 60000)
    .filter(
      (candidate) =>
        candidate + offsetMinutesAt(candidate, timeZone) * 60000 === asUtc,
    );
  const instant = valid.length ? Math.min(...valid) : asUtc - before * 60000;
  return new Date(instant).toISOString();
}
