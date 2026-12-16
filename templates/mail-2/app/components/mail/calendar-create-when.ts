import { parseReminderQuery } from "../reminders/reminder-query.js";

/*
 * Non-visual behaviour of the calendar event composer. The When field is a free-text quick-add,
 * with placeholder "tomorrow 2 pm 30 min new york". The length comes from a duration token inside
 * that text and defaults to 30 minutes. Repeat presets are "Does not repeat", "Daily", "Weekly on
 * <weekday>", and the default range never ends. Text is resolved with a natural language date
 * parser that understands timezone names, so "2 pm new york" is an instant, not a local wall clock.
 * The date/time part is parsed by the reminder parser this app already ships (relative days,
 * weekdays, times, ordinals); the event-specific parts live here: the duration token, the timezone
 * token, the default slot for the day the calendar is showing, the repeat mapping, and the payload
 * the local-calendar action takes. Nothing here guesses. Text that carries a token this module
 * cannot honour (an out-of-range clock, a length the event model cannot store, a word that is
 * neither a date nor a known timezone) is reported as a failure with a reason, so the composer can
 * say what is wrong instead of saving a partial parse.
 */

export const CALENDAR_CREATE_DEFAULT_DURATION_MINUTES = 30;

/** A local event cannot be longer than one day in this app's model. */
const MAX_EVENT_DURATION_MINUTES = 24 * 60;

export type CalendarCreateRepeat = "none" | "daily" | "weekly";

export interface CalendarCreateEventDraft {
  title: string;
  /** Quick-add text, e.g. "tomorrow 2 pm 30 min". */
  when: string;
  repeat: CalendarCreateRepeat;
  location: string;
  description: string;
}

export interface CalendarCreateEventPayload {
  title: string;
  startAt: string;
  endAt: string;
  location?: string;
  description?: string;
  recurrence?: { interval: number; endsOn: string | null };
}

export type CalendarCreateEventResult =
  | { ok: true; payload: CalendarCreateEventPayload }
  | { ok: false; field: "title" | "when" };

export interface CalendarWhen {
  start: Date;
  end: Date;
  durationMinutes: number;
}

export const CALENDAR_CREATE_TITLE_MAX_LENGTH = 200;

/**
 * A duration token is the one part of the quick-add text that is not a date:
 * "30 min", "45m", "1 hour", "1.5 hours", "90 minutes".
 */
const DURATION_TOKEN =
  /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|minutes?|mins?|m)\b/gi;

export function splitCalendarWhenDuration(text: string): {
  rest: string;
  durationMinutes: number | null;
} {
  const match = new RegExp(DURATION_TOKEN.source, "i").exec(text);
  if (!match)
    return { rest: text.replace(/\s+/g, " ").trim(), durationMinutes: null };
  const amount = Number(match[1]);
  const unit = match[0].replace(/[\d.\s]/g, "").toLocaleLowerCase();
  const isHours = unit.startsWith("h");
  const minutes = Math.round(amount * (isHours ? 60 : 1));
  const rest =
    `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\s+(?=(?:at|on)\b)/i, " ")
      .trim();
  if (
    !Number.isFinite(minutes) ||
    minutes <= 0 ||
    minutes > MAX_EVENT_DURATION_MINUTES
  ) {
    return { rest: text.trim(), durationMinutes: null };
  }
  return { rest, durationMinutes: minutes };
}

/**
 * The first duration token the event model cannot store, if any. A length of
 * zero, a negative or fractional-zero length, or anything longer than a day is
 * refused instead of being dropped and replaced by the 30 minute default.
 */
export function findInvalidDurationToken(text: string): string | null {
  for (const match of text.matchAll(new RegExp(DURATION_TOKEN.source, "gi"))) {
    const amount = Number(match[1]);
    const unit = match[0].replace(/[\d.\s]/g, "").toLocaleLowerCase();
    const minutes = Math.round(amount * (unit.startsWith("h") ? 60 : 1));
    if (
      !Number.isFinite(minutes) ||
      minutes <= 0 ||
      minutes > MAX_EVENT_DURATION_MINUTES
    ) {
      return match[0].trim();
    }
  }
  return null;
}

/**
 * The first clock token that is not a real time of day, if any: "99 pm",
 * "0 pm", "25:00", "10:75". The reminder parser would otherwise read the
 * leftover digits as a day or a minute count and save a different time.
 */
export function findInvalidClockToken(text: string): string | null {
  for (const match of text.matchAll(
    /\b(\d{1,3})(?::(\d{1,2}))?\s*(a\.?m\.?|p\.?m\.?)\b/gi,
  )) {
    const hour = Number(match[1]);
    const minute = Number(match[2] ?? 0);
    if (hour < 1 || hour > 12 || minute > 59) return match[0].trim();
  }
  for (const match of text.matchAll(/\b(\d{1,3}):(\d{1,2})\b/g)) {
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return match[0].trim();
  }
  return null;
}

/**
 * Timezone names the quick-add text may end with, mapped to the IANA zone the
 * original's date parser resolves them to. Only names that are unambiguous are
 * listed: "cst" and "ist" mean different zones in different countries, so they
 * are not guessed at.
 */
const TIME_ZONE_NAMES: Record<string, string> = {
  utc: "UTC",
  gmt: "UTC",
  pst: "America/Los_Angeles",
  pdt: "America/Los_Angeles",
  est: "America/New_York",
  edt: "America/New_York",
  mst: "America/Denver",
  mdt: "America/Denver",
  hst: "Pacific/Honolulu",
  akst: "America/Anchorage",
  bst: "Europe/London",
  cet: "Europe/Paris",
  cest: "Europe/Paris",
  eet: "Europe/Athens",
  eest: "Europe/Athens",
  msk: "Europe/Moscow",
  jst: "Asia/Tokyo",
  kst: "Asia/Seoul",
  sgt: "Asia/Singapore",
  hkt: "Asia/Hong_Kong",
  aest: "Australia/Sydney",
  aedt: "Australia/Sydney",
  nzst: "Pacific/Auckland",
  nzdt: "Pacific/Auckland",
  "new york": "America/New_York",
  "los angeles": "America/Los_Angeles",
  "san francisco": "America/Los_Angeles",
  "san diego": "America/Los_Angeles",
  "las vegas": "America/Los_Angeles",
  seattle: "America/Los_Angeles",
  portland: "America/Los_Angeles",
  vancouver: "America/Vancouver",
  denver: "America/Denver",
  phoenix: "America/Phoenix",
  chicago: "America/Chicago",
  austin: "America/Chicago",
  dallas: "America/Chicago",
  houston: "America/Chicago",
  miami: "America/New_York",
  atlanta: "America/New_York",
  boston: "America/New_York",
  washington: "America/New_York",
  "washington dc": "America/New_York",
  toronto: "America/Toronto",
  montreal: "America/Toronto",
  "mexico city": "America/Mexico_City",
  "sao paulo": "America/Sao_Paulo",
  "buenos aires": "America/Argentina/Buenos_Aires",
  bogota: "America/Bogota",
  lima: "America/Lima",
  santiago: "America/Santiago",
  honolulu: "Pacific/Honolulu",
  anchorage: "America/Anchorage",
  london: "Europe/London",
  dublin: "Europe/Dublin",
  lisbon: "Europe/Lisbon",
  paris: "Europe/Paris",
  berlin: "Europe/Berlin",
  munich: "Europe/Berlin",
  hamburg: "Europe/Berlin",
  frankfurt: "Europe/Berlin",
  madrid: "Europe/Madrid",
  barcelona: "Europe/Madrid",
  rome: "Europe/Rome",
  milan: "Europe/Rome",
  amsterdam: "Europe/Amsterdam",
  brussels: "Europe/Brussels",
  vienna: "Europe/Vienna",
  zurich: "Europe/Zurich",
  geneva: "Europe/Zurich",
  stockholm: "Europe/Stockholm",
  oslo: "Europe/Oslo",
  copenhagen: "Europe/Copenhagen",
  helsinki: "Europe/Helsinki",
  warsaw: "Europe/Warsaw",
  prague: "Europe/Prague",
  budapest: "Europe/Budapest",
  athens: "Europe/Athens",
  istanbul: "Europe/Istanbul",
  moscow: "Europe/Moscow",
  kyiv: "Europe/Kyiv",
  dubai: "Asia/Dubai",
  jerusalem: "Asia/Jerusalem",
  "tel aviv": "Asia/Jerusalem",
  riyadh: "Asia/Riyadh",
  karachi: "Asia/Karachi",
  mumbai: "Asia/Kolkata",
  delhi: "Asia/Kolkata",
  "new delhi": "Asia/Kolkata",
  bangalore: "Asia/Kolkata",
  bengaluru: "Asia/Kolkata",
  kolkata: "Asia/Kolkata",
  chennai: "Asia/Kolkata",
  hyderabad: "Asia/Kolkata",
  dhaka: "Asia/Dhaka",
  bangkok: "Asia/Bangkok",
  jakarta: "Asia/Jakarta",
  singapore: "Asia/Singapore",
  "kuala lumpur": "Asia/Kuala_Lumpur",
  "hong kong": "Asia/Hong_Kong",
  shanghai: "Asia/Shanghai",
  beijing: "Asia/Shanghai",
  shenzhen: "Asia/Shanghai",
  taipei: "Asia/Taipei",
  seoul: "Asia/Seoul",
  tokyo: "Asia/Tokyo",
  osaka: "Asia/Tokyo",
  sydney: "Australia/Sydney",
  melbourne: "Australia/Melbourne",
  brisbane: "Australia/Brisbane",
  perth: "Australia/Perth",
  adelaide: "Australia/Adelaide",
  auckland: "Pacific/Auckland",
  wellington: "Pacific/Auckland",
};

const TIME_ZONE_NAMES_BY_LENGTH = Object.keys(TIME_ZONE_NAMES).sort(
  (left, right) => right.length - left.length,
);

export interface CalendarWhenTimeZone {
  /** The IANA zone the text names, or null when it names none. */
  timeZone: string | null;
  /** A fixed UTC offset in minutes, for "utc+2" / "gmt-05:30" / "+0530". */
  offsetMinutes: number | null;
}

/**
 * Split a trailing timezone token off the quick-add text. A city name at the end, as in the
 * placeholder example, resolves to a zone, so the token is honoured rather than dropped.
 */
export function extractTrailingTimeZone(text: string): {
  rest: string;
  zone: CalendarWhenTimeZone;
} {
  const trimmed = text.replace(/\s+/g, " ").trim();
  const none: CalendarWhenTimeZone = { timeZone: null, offsetMinutes: null };
  if (!trimmed) return { rest: "", zone: none };

  const offset = /\b(?:utc|gmt)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(
    trimmed,
  );
  if (offset) {
    const sign = offset[1] === "-" ? -1 : 1;
    const hours = Number(offset[2]);
    const minutes = Number(offset[3] ?? 0);
    if (hours <= 14 && minutes <= 59) {
      return {
        rest: trimmed.slice(0, offset.index).trim(),
        zone: { timeZone: null, offsetMinutes: sign * (hours * 60 + minutes) },
      };
    }
  }

  const lower = trimmed.toLocaleLowerCase();
  for (const name of TIME_ZONE_NAMES_BY_LENGTH) {
    if (lower === name) {
      return {
        rest: "",
        zone: { timeZone: TIME_ZONE_NAMES[name]!, offsetMinutes: null },
      };
    }
    if (lower.endsWith(` ${name}`)) {
      return {
        rest: trimmed.slice(0, trimmed.length - name.length).trim(),
        zone: { timeZone: TIME_ZONE_NAMES[name]!, offsetMinutes: null },
      };
    }
  }
  return { rest: trimmed, zone: none };
}

/** The clock tokens the reminder parser reads, so they can be removed. */
const CLOCK_TOKEN_PATTERNS: readonly RegExp[] = [
  /\b(?:12\s+)?midnight\b/gi,
  /\b(?:12\s+)?noon\b/gi,
  /\b(?:dawn|midday|teatime|dusk|breakfast|lunch|dinner)\b/gi,
  /\b(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:a\.?m\.?|p\.?m\.?)\b/gi,
  /\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g,
  /\b(?:morning|afternoon|evening)\b/gi,
];

/**
 * Whether the text names a day at all. "2 pm" and "noon" are times only, so
 * they belong to the day the calendar is showing; "tomorrow 2 pm" and
 * "in 2 hours" are relative to the real clock.
 */
export function hasDatePart(text: string): boolean {
  let rest = text;
  for (const pattern of CLOCK_TOKEN_PATTERNS) {
    rest = rest.replace(new RegExp(pattern.source, pattern.flags), " ");
  }
  rest = rest.replace(/\s+/g, " ").trim();
  if (!rest) return false;
  // A bare 3-4 digit clock ("1400") is a time, not a day.
  return !/^\d{3,4}$/.test(rest);
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string | null | undefined): Date | null {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [year, month, day] = dateKey.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined)
    return null;
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime()) ? date : null;
}

/**
 * The next whole or half hour on the same clock, on the day the calendar is showing. This is the
 * start the composer proposes before the user types a time.
 */
export function defaultEventSlot(
  now: Date,
  dateKey?: string | null,
  timeZone?: string,
): Date {
  return defaultEventSlotInTimeZone(now, dateKey, timeZone);
}

function defaultEventSlotInTimeZone(
  now: Date,
  dateKey: string | null | undefined,
  timeZone: string | undefined,
): Date {
  if (timeZone) {
    const nowParts = datePartsInTimeZone(now, timeZone);
    const currentDateKey = `${nowParts.year}-${String(nowParts.month).padStart(2, "0")}-${String(nowParts.day).padStart(2, "0")}`;
    const slot = new Date(
      Date.UTC(
        nowParts.year,
        nowParts.month - 1,
        nowParts.day,
        nowParts.hour,
        nowParts.minute,
      ),
    );
    const minutes = slot.getUTCMinutes();
    slot.setUTCMinutes(minutes + (minutes < 30 ? 30 : 60) - minutes);
    if (
      slot.getUTCFullYear() !== nowParts.year ||
      slot.getUTCMonth() + 1 !== nowParts.month ||
      slot.getUTCDate() !== nowParts.day
    ) {
      slot.setUTCFullYear(nowParts.year, nowParts.month - 1, nowParts.day);
      slot.setUTCHours(23, 30, 0, 0);
    }
    const viewed = parseDateKey(dateKey);
    if (viewed && dateKey !== currentDateKey) {
      slot.setUTCFullYear(
        viewed.getFullYear(),
        viewed.getMonth(),
        viewed.getDate(),
      );
    }
    for (let minute = 0; minute <= 180; minute += 1) {
      const wallClock = {
        year: slot.getUTCFullYear(),
        month: slot.getUTCMonth() + 1,
        day: slot.getUTCDate(),
        hour: slot.getUTCHours(),
        minute: slot.getUTCMinutes(),
      };
      const resolved = wallClockPartsInZoneToInstant(wallClock, timeZone);
      if (resolved) {
        const slotDateKey = `${wallClock.year}-${String(wallClock.month).padStart(2, "0")}-${String(wallClock.day).padStart(2, "0")}`;
        if (slotDateKey === currentDateKey) {
          const offset = zoneOffsetMinutes(now, timeZone);
          const sameOffsetOccurrence = new Date(
            Date.UTC(
              wallClock.year,
              wallClock.month - 1,
              wallClock.day,
              wallClock.hour,
              wallClock.minute,
            ) -
              offset * 60_000,
          );
          if (
            sameOffsetOccurrence.getTime() > now.getTime() &&
            zoneOffsetMinutes(sameOffsetOccurrence, timeZone) === offset
          ) {
            return resolved.getTime() > now.getTime() &&
              resolved.getTime() < sameOffsetOccurrence.getTime()
              ? resolved
              : sameOffsetOccurrence;
          }
          if (resolved.getTime() <= now.getTime()) {
            slot.setUTCMinutes(slot.getUTCMinutes() + 1);
            continue;
          }
        }
        return resolved;
      }
      slot.setUTCMinutes(slot.getUTCMinutes() + 1);
    }
    throw new RangeError("Could not resolve the default event time zone.");
  }

  const slot = new Date(now.getTime() - (now.getTime() % 60_000));
  const minutes = slot.getMinutes();
  slot.setTime(slot.getTime() + ((minutes < 30 ? 30 : 60) - minutes) * 60_000);
  if (slot.getDate() !== now.getDate()) {
    slot.setTime(now.getTime());
    slot.setHours(23, 30, 0, 0);
  }
  const viewed = parseDateKey(dateKey);
  if (viewed && dateKey !== localDateKey(now)) {
    const onViewedDay = new Date(slot);
    onViewedDay.setFullYear(
      viewed.getFullYear(),
      viewed.getMonth(),
      viewed.getDate(),
    );
    return onViewedDay;
  }
  return slot;
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

/** Parts read back as numbers, so the format must not follow the reader's locale. */
const OFFSET_PARTS_LOCALE = "en-US";
const MAX_WHEN_FORMATTER_CACHE = 64;
const offsetPartsFormatters = new Map<string, Intl.DateTimeFormat>();
const weekdayNameFormatters = new Map<string, Intl.DateTimeFormat>();

function getOffsetPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  const existing = offsetPartsFormatters.get(timeZone);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(OFFSET_PARTS_LOCALE, {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  if (offsetPartsFormatters.size >= MAX_WHEN_FORMATTER_CACHE) {
    offsetPartsFormatters.clear();
  }
  offsetPartsFormatters.set(timeZone, formatter);
  return formatter;
}

function datePartsInTimeZone(date: Date, timeZone: string) {
  const parts = getOffsetPartsFormatter(timeZone).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => {
    const part = parts.find((candidate) => candidate.type === type);
    if (!part) throw new RangeError(`Missing ${type} in time zone date.`);
    const parsed = Number(part.value);
    if (!Number.isFinite(parsed)) {
      throw new RangeError(`Invalid ${type} in time zone date.`);
    }
    return parsed;
  };
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
  };
}

function getWeekdayNameFormatter(locale: string): Intl.DateTimeFormat {
  const existing = weekdayNameFormatters.get(locale);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "long" });
  if (weekdayNameFormatters.size >= MAX_WHEN_FORMATTER_CACHE) {
    weekdayNameFormatters.clear();
  }
  weekdayNameFormatters.set(locale, formatter);
  return formatter;
}

function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = getOffsetPartsFormatter(timeZone).formatToParts(instant);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );
  return (asUtc - instant.getTime()) / 60_000;
}

function wallClockPartsInZoneToInstant(
  wallClock: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
  },
  timeZone: string,
): Date | null {
  const asUtc = Date.UTC(
    wallClock.year,
    wallClock.month - 1,
    wallClock.day,
    wallClock.hour,
    wallClock.minute,
  );
  let instant = asUtc;
  for (let pass = 0; pass < 3; pass += 1) {
    const offset = zoneOffsetMinutes(new Date(instant), timeZone);
    const next = asUtc - offset * 60_000;
    if (next === instant) break;
    instant = next;
  }
  const resolved = new Date(instant);
  const check = new Date(
    resolved.getTime() + zoneOffsetMinutes(resolved, timeZone) * 60_000,
  );
  if (
    check.getUTCFullYear() !== wallClock.year ||
    check.getUTCMonth() + 1 !== wallClock.month ||
    check.getUTCDate() !== wallClock.day ||
    check.getUTCHours() !== wallClock.hour ||
    check.getUTCMinutes() !== wallClock.minute
  ) {
    return null;
  }
  return resolved;
}

function wallClockInZoneToInstant(
  wallClock: Date,
  timeZone: string,
): Date | null {
  return wallClockPartsInZoneToInstant(
    {
      year: wallClock.getFullYear(),
      month: wallClock.getMonth() + 1,
      day: wallClock.getDate(),
      hour: wallClock.getHours(),
      minute: wallClock.getMinutes(),
    },
    timeZone,
  );
}

export type CalendarWhenFailureReason =
  | "unreadable"
  | "invalid-time"
  | "invalid-duration";

export type CalendarWhenParseResult =
  | {
      ok: true;
      start: Date;
      end: Date;
      durationMinutes: number;
      timeZone: string | null;
    }
  | { ok: false; reason: CalendarWhenFailureReason };

export interface CalendarWhenOptions {
  now?: Date;
  locale?: string;
  defaultDate?: string | null;
  defaultTimeZone?: string;
}

/**
 * Resolve the composer's When text, reporting why it cannot be resolved. An
 * empty field takes the default slot; a token this module cannot honour is a
 * failure with a reason, never a partial parse.
 */
export function parseCalendarWhenDetailed(
  text: string,
  options: CalendarWhenOptions = {},
): CalendarWhenParseResult {
  const now = options.now ?? new Date();
  const locale = options.locale ?? "en-US";
  const raw = text.replace(/\s+/g, " ").trim();

  if (findInvalidDurationToken(raw)) {
    return { ok: false, reason: "invalid-duration" };
  }
  const { rest: withoutDuration, durationMinutes } =
    splitCalendarWhenDuration(raw);
  const duration = durationMinutes ?? CALENDAR_CREATE_DEFAULT_DURATION_MINUTES;

  const { rest: dateText, zone } = extractTrailingTimeZone(withoutDuration);

  let start: Date;
  if (!dateText) {
    start = defaultEventSlot(now, options.defaultDate, options.defaultTimeZone);
  } else {
    if (findInvalidClockToken(dateText)) {
      return { ok: false, reason: "invalid-time" };
    }

    const parsed = parseReminderQuery(dateText, now, locale);
    if (!parsed?.scheduledAt) return { ok: false, reason: "unreadable" };
    start = new Date(parsed.scheduledAt);
    if (!Number.isFinite(start.getTime())) {
      return { ok: false, reason: "unreadable" };
    }

    // A time without a day belongs to the day the calendar is showing. When
    // that day is today the reminder parser's own roll-forward (a time that
    // has already passed moves to tomorrow) is kept.
    const viewed = parseDateKey(options.defaultDate);
    if (
      viewed &&
      !hasDatePart(dateText) &&
      localDateKey(viewed) !== localDateKey(now)
    ) {
      const onViewedDay = new Date(viewed);
      onViewedDay.setHours(start.getHours(), start.getMinutes(), 0, 0);
      start = onViewedDay;
    }
  }

  if (zone.timeZone) {
    const instant = wallClockInZoneToInstant(start, zone.timeZone);
    if (!instant) return { ok: false, reason: "invalid-time" };
    start = instant;
  } else if (zone.offsetMinutes !== null) {
    const wallAsUtc = Date.UTC(
      start.getFullYear(),
      start.getMonth(),
      start.getDate(),
      start.getHours(),
      start.getMinutes(),
      start.getSeconds(),
      start.getMilliseconds(),
    );
    start = new Date(wallAsUtc - zone.offsetMinutes * 60_000);
  }

  return {
    ok: true,
    start,
    end: addMinutes(start, duration),
    durationMinutes: duration,
    timeZone: zone.timeZone,
  };
}

/**
 * Resolve the composer's When text to a start/end pair, or null when it cannot
 * be resolved. Callers that need to say why use
 * `parseCalendarWhenDetailed`.
 */
export function parseCalendarWhen(
  text: string,
  options: CalendarWhenOptions = {},
): { start: Date; end: Date; durationMinutes: number } | null {
  const result = parseCalendarWhenDetailed(text, options);
  if (!result.ok) return null;
  return {
    start: result.start,
    end: result.end,
    durationMinutes: result.durationMinutes,
  };
}

export type CalendarCreateTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface CalendarCreateRepeatOption {
  id: CalendarCreateRepeat;
  label: string;
}

/**
 * The repeat presets that this app's local recurrence model can store. The
 * source's monthly/annual/custom presets describe patterns the local model
 * does not carry, so they are not offered here rather than offered and
 * silently dropped. Labels come from the catalogue, so the presets translate
 * with the rest of the composer.
 */
export function calendarCreateRepeatOptions(
  weekday: string,
  t: CalendarCreateTranslate,
): readonly CalendarCreateRepeatOption[] {
  return [
    { id: "none", label: t("mail.calendar.repeatNone") },
    { id: "daily", label: t("mail.calendar.repeatDaily") },
    { id: "weekly", label: t("mail.calendar.repeatWeekly", { weekday }) },
  ];
}

export function calendarCreateRecurrence(
  repeat: CalendarCreateRepeat,
): { interval: number; endsOn: string | null } | null {
  if (repeat === "none") return null;
  // The local recurrence model repeats every N days
  // (shared/local-calendar-recurrence.ts), so a weekly series is a seven-day
  // step. Storing 1 here would save "Weekly on Thursday" as an every-day
  // series.
  return { interval: repeat === "weekly" ? 7 : 1, endsOn: null };
}

/** The weekday the event actually falls on, for the "Weekly on..." preset. */
export function weekdayNameFor(date: Date, locale = "en-US") {
  return getWeekdayNameFormatter(locale).format(date);
}

export function buildCalendarCreateEvent(
  draft: CalendarCreateEventDraft,
  options: CalendarWhenOptions = {},
): CalendarCreateEventResult {
  const title = draft.title.replace(/\s+/g, " ").trim();
  if (!title) return { ok: false, field: "title" };
  const when = parseCalendarWhen(draft.when, options);
  if (!when) return { ok: false, field: "when" };
  const location = draft.location.trim();
  const description = draft.description.trim();
  const recurrence = calendarCreateRecurrence(draft.repeat);
  return {
    ok: true,
    payload: {
      title: title.slice(0, CALENDAR_CREATE_TITLE_MAX_LENGTH),
      startAt: when.start.toISOString(),
      endAt: when.end.toISOString(),
      ...(location ? { location } : {}),
      ...(description ? { description } : {}),
      ...(recurrence ? { recurrence } : {}),
    },
  };
}
