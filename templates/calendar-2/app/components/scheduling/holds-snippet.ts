/**
 * Compose the human-readable availability snippet shown above the one-off scheduling times and
 * copied with a saved link.
 *
 * Only one-off links offer a snippet (a recurring link has no snippet action), so the composer
 * covers the single-hold sentence shapes: today / tomorrow / dated, with or without a time-zone
 * suffix and with or without a requested meeting duration.
 */

import {
  calendarWallTimeAt,
  formatWallDateKey,
  isKnownTimeZone,
} from "@shared/zoned-wall-time";

import enUS from "@/i18n/en-US";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import type { CalendarTimeRangeHourCycle } from "@/lib/calendar-time-range";

/** A date key compared or stored by code, so the format must not follow the reader's locale. */
const DAY_KEY_LOCALE = "en-CA";
const SNIPPET_TEXT_LOCALE = "en-US";

export type HoldsSnippetTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

const ENGLISH_SCHEDULING = enUS.calendarStudio.scheduling;

type SnippetMessageKey =
  | "snippetWouldWork"
  | "snippetWouldDurationWork"
  | "snippetWouldAnyTimeWork"
  | "snippetWhenToday"
  | "snippetWhenTomorrow"
  | "snippetWhenLater"
  | "snippetConfirmation"
  | "durationMinute"
  | "durationHour"
  | "durationHours";

function fillMessage(
  template: string,
  options?: Record<string, unknown>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = options?.[name];
    return value == null ? "" : String(value);
  });
}

function snippetMessage(
  translate: HoldsSnippetTranslate | undefined,
  key: SnippetMessageKey,
  options?: Record<string, unknown>,
): string {
  const template = ENGLISH_SCHEDULING[key];
  if (!translate) return fillMessage(template, options);
  const messageKey = `calendarStudio.scheduling.${key}`;
  const translated = translate(messageKey, options);
  return fillMessage(
    translated === messageKey ? template : translated,
    options,
  );
}

export const HOLDS_SNIPPET_CONFIRMATION = fillMessage(
  ENGLISH_SCHEDULING.snippetConfirmation,
);

export type OneOffHoldsSnippetInput = {
  /** Calendar day as `YYYY-MM-DD`. */
  date: string;
  /** Local start time as `HH:MM`. */
  start: string;
  /** Local end time as `HH:MM`. */
  end: string;
  /** IANA time zone the times are expressed in. */
  timeZone?: string | undefined;
  /** Requested meeting length, in minutes, when one is set. */
  durationMinutes?: number | null | undefined;
  /** Instant used to decide whether the day is today or tomorrow. */
  now?: Date | undefined;
  /**
 * Instant the hold actually starts at, when known. Resolves the time-zone
 * abbreviation at the scheduled date instead of the current clock, so a
 * winter hold is never labelled with a summer abbreviation (or the reverse).
 */
  holdInstant?: Date | undefined;
  /** Whether to add the `(zone)` suffix. */
  includeTimeZone?: boolean | undefined;
  locale?: string | undefined;
  hourCycle?: CalendarTimeRangeHourCycle | undefined;
  translate?: HoldsSnippetTranslate | undefined;
};

export type HoldsSnippet = {
  /** The availability sentence(s). */
  text: string;
  /** The confirmation line that precedes the scheduling link when copied. */
  confirmation: string;
};

type Clock = {
  hour: number;
  minute: number;
  minuteText: string;
  meridian: "AM" | "PM";
};

function parseClock(value: string): Clock | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return {
    hour: hour12,
    minute,
    minuteText: match[2] ?? "00",
    meridian: hour < 12 ? "AM" : "PM",
  };
}

function formatClock(clock: Clock, withMinutes: boolean): string {
  return `${clock.hour}${withMinutes ? `:${clock.minuteText}` : ""}`;
}

function isEnglishLocale(locale: string): boolean {
  return locale.toLowerCase().split(/[-_]/)[0] === "en";
}

function formatClock24(clock: Clock): string {
  const hour = (clock.hour % 12) + (clock.meridian === "PM" ? 12 : 0);
  return `${hour}${clock.minute > 0 ? `:${clock.minuteText}` : ""}`;
}

/**
 * Formats a start/end pair as a compact range: the leading meridian is dropped when both ends share
 * one, and `:MM` is dropped for on-the-hour ends.
 */
export function formatSnippetTimeRange(
  start: string,
  end: string,
  locale: string = SNIPPET_TEXT_LOCALE,
  hourCycle?: CalendarTimeRangeHourCycle,
): string {
  const from = parseClock(start);
  const to = parseClock(end);
  if (!from || !to) return `${start} to ${end}`;
  if (hourCycle) {
    const formatClock = (clock: Clock) => {
      const hour = (clock.hour % 12) + (clock.meridian === "PM" ? 12 : 0);
      const parts = cachedDateTimeFormat(locale, {
        timeZone: "UTC",
        hour: "numeric",
        ...(clock.minute > 0 ? { minute: "2-digit" } : {}),
        hourCycle,
      }).formatToParts(new Date(Date.UTC(2026, 0, 5, hour, clock.minute)));
      return {
        text: parts
          .filter((part) => part.type !== "dayPeriod")
          .map((part) => part.value)
          .join("")
          .trim(),
        period: parts.find((part) => part.type === "dayPeriod")?.value ?? "",
      };
    };
    const fromFormatted = formatClock(from);
    const toFormatted = formatClock(to);
    if (!fromFormatted.period && !toFormatted.period) {
      return `${fromFormatted.text}-${toFormatted.text}`;
    }
    const samePeriod = fromFormatted.period === toFormatted.period;
    const fromText = samePeriod
      ? fromFormatted.text
      : `${fromFormatted.text} ${fromFormatted.period}`;
    const toText = [toFormatted.text, toFormatted.period]
      .filter(Boolean)
      .join(" ");
    return samePeriod ? `${fromText}-${toText}` : `${fromText} - ${toText}`;
  }
  if (!isEnglishLocale(locale)) {
    return `${formatClock24(from)}-${formatClock24(to)}`;
  }
  const fromText = formatClock(from, from.minute > 0);
  const toText = formatClock(to, to.minute > 0);
  if (from.meridian === to.meridian) {
    return `${fromText}-${toText} ${to.meridian}`;
  }
  return `${fromText} ${from.meridian} - ${toText} ${to.meridian}`;
}

function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isNaN(date.getTime()) ? null : date;
}

function addDaysToKey(key: string, days: number): string {
  const date = parseDateKey(key);
  if (!date) return key;
  const shifted = new Date(date.getTime() + days * 86_400_000);
  return shifted.toISOString().slice(0, 10);
}

const HOLDS_FORMATTER_CACHE_LIMIT = 64;
const zonedDateKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const timeZoneShortFormatters = new Map<string, Intl.DateTimeFormat | null>();

function getZonedDateKeyFormatter(timeZone?: string) {
  const key = timeZone ?? "";
  let formatter = zonedDateKeyFormatters.get(key);
  if (!formatter) {
    if (zonedDateKeyFormatters.size >= HOLDS_FORMATTER_CACHE_LIMIT) {
      zonedDateKeyFormatters.clear();
    }
    formatter = new Intl.DateTimeFormat(DAY_KEY_LOCALE, {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    zonedDateKeyFormatters.set(key, formatter);
  }
  return formatter;
}

function zonedDateKey(date: Date, timeZone?: string): string {
  return getZonedDateKeyFormatter(timeZone).format(date);
}

function getTimeZoneShortFormatter(timeZone: string) {
  const cached = timeZoneShortFormatters.get(timeZone);
  if (cached !== undefined) return cached;
  if (timeZoneShortFormatters.size >= HOLDS_FORMATTER_CACHE_LIMIT) {
    timeZoneShortFormatters.clear();
  }
  try {
    const formatter = new Intl.DateTimeFormat(SNIPPET_TEXT_LOCALE, {
      timeZone,
      timeZoneName: "short",
    });
    timeZoneShortFormatters.set(timeZone, formatter);
    return formatter;
    // coercion-ok: invalid zone id falls back to echoing the zone string.
  } catch {
    timeZoneShortFormatters.set(timeZone, null);
    return null;
  }
}

function timeZoneShort(timeZone: string, now: Date): string {
  const formatter = getTimeZoneShortFormatter(timeZone);
  if (!formatter) return timeZone;
  return (
    formatter.formatToParts(now).find((part) => part.type === "timeZoneName")
      ?.value ?? timeZone
  );
}

function timeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const local = calendarWallTimeAt(date, timeZone);
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
  );
  return (asUtc - date.getTime()) / 60_000;
}

/**
 * Resolves a wall-clock date and time in a time zone to the instant it names.
 * Iterates the zone offset so the result follows the offset in force on the
 * scheduled date, not the offset today.
 */
function zonedWallClockToInstant(
  dateKey: string,
  time: string,
  timeZone?: string,
): Date | null {
  const date = parseDateKey(dateKey);
  const clock = parseClock(time);
  if (!date || !clock) return null;
  const hour = (clock.hour % 12) + (clock.meridian === "PM" ? 12 : 0);
  const target = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    hour,
    clock.minute,
  );
  if (!timeZone) return new Date(target);
  try {
    let instant = target;
    for (let pass = 0; pass < 3; pass += 1) {
      const offset = timeZoneOffsetMinutes(new Date(instant), timeZone);
      if (!Number.isFinite(offset)) return new Date(target);
      instant = target - offset * 60_000;
    }
    return new Date(instant);
  } catch {
    return new Date(target);
  }
}

const snippetWeekdayFormatter = new Intl.DateTimeFormat(SNIPPET_TEXT_LOCALE, {
  timeZone: "UTC",
  weekday: "short",
});

const snippetMonthFormatter = new Intl.DateTimeFormat(SNIPPET_TEXT_LOCALE, {
  timeZone: "UTC",
  month: "short",
});

const zonedDayLabelFormatters = new Map<string, Intl.DateTimeFormat>();

function getZonedDayLabelFormatter(locale: string, includeYear: boolean) {
  const key = `${locale}|${includeYear}`;
  let formatter = zonedDayLabelFormatters.get(key);
  if (!formatter) {
    if (zonedDayLabelFormatters.size >= HOLDS_FORMATTER_CACHE_LIMIT) {
      zonedDayLabelFormatters.clear();
    }
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      ...(includeYear ? { year: "numeric" } : {}),
    });
    zonedDayLabelFormatters.set(key, formatter);
  }
  return formatter;
}

function dayLabel(dayKey: string, todayKey: string, locale: string): string {
  const date = parseDateKey(dayKey);
  if (!date) return dayKey;
  const includeYear = todayKey.slice(0, 4) !== String(date.getUTCFullYear());
  if (!isEnglishLocale(locale)) {
    return getZonedDayLabelFormatter(locale, includeYear).format(date);
  }
  const weekday = snippetWeekdayFormatter.format(date);
  const month = snippetMonthFormatter.format(date);
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  return `${weekday} ${month} ${day}${includeYear ? `, ${year}` : ""}`;
}

export function formatSnippetDuration(
  minutes: number,
  translate?: HoldsSnippetTranslate,
): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const minutesText = () =>
    snippetMessage(translate, "durationMinute", { minutes: rest });
  if (hours <= 0) return minutesText();
  const hoursText =
    hours === 1
      ? snippetMessage(translate, "durationHour", { hours })
      : snippetMessage(translate, "durationHours", { hours });
  if (rest <= 0) return hoursText;
  return `${hoursText} ${minutesText()}`;
}

function minutesBetween(start: string, end: string): number | null {
  const from = parseClock(start);
  const to = parseClock(end);
  if (!from || !to) return null;
  const fromMinutes = (from.hour % 12) * 60 + from.minute;
  const toMinutes = (to.hour % 12) * 60 + to.minute;
  const fromAbsolute = fromMinutes + (from.meridian === "PM" ? 720 : 0);
  const toAbsolute = toMinutes + (to.meridian === "PM" ? 720 : 0);
  const diff = toAbsolute - fromAbsolute;
  return diff <= 0 ? diff + 1440 : diff;
}

/**
 * Builds the availability snippet for a one-off link. Returns the sentence and
 * the confirmation line separately so callers can render the sentence and copy
 * the sentence plus confirmation plus link.
 */
export function buildOneOffHoldsSnippet(
  input: OneOffHoldsSnippetInput,
): HoldsSnippet {
  const now = input.now ?? new Date();
  const locale = input.locale ?? SNIPPET_TEXT_LOCALE;
  const translate = input.translate;
  const dateKey = parseDateKey(input.date) ? input.date.trim() : "";
  const time = formatSnippetTimeRange(
    input.start,
    input.end,
    locale,
    input.hourCycle,
  );
  const todayKey = dateKey ? zonedDateKey(now, input.timeZone) : "";
  const day = dateKey ? dayLabel(dateKey, todayKey, locale) : input.date.trim();
  const isToday = Boolean(dateKey) && dateKey === todayKey;
  const isTomorrow = Boolean(dateKey) && dateKey === addDaysToKey(todayKey, 1);
  const holdInstant =
    input.holdInstant ??
    (dateKey
      ? zonedWallClockToInstant(dateKey, input.start, input.timeZone)
      : null) ??
    now;

  const zone =
    input.includeTimeZone !== false && input.timeZone
      ? `(${timeZoneShort(input.timeZone, holdInstant)})`
      : "";

  const holdMinutes = minutesBetween(input.start, input.end);
  const requestedRaw =
    input.durationMinutes != null && input.durationMinutes > 0
      ? input.durationMinutes
      : null;
  const requested =
    requestedRaw != null && holdMinutes != null && holdMinutes < requestedRaw
      ? null
      : requestedRaw;
  const durationFits =
    requested == null
      ? null
      : holdMinutes == null
        ? false
        : holdMinutes === requested;
  const duration =
    requested == null ? "" : formatSnippetDuration(requested, translate);

  const when = isToday
    ? snippetMessage(translate, "snippetWhenToday")
    : isTomorrow
      ? snippetMessage(translate, "snippetWhenTomorrow")
      : snippetMessage(translate, "snippetWhenLater");

  const zoneSuffix = zone ? ` ${zone}` : "";
  const messageOptions = { when, day, time, zone: zoneSuffix, duration };
  const sentence =
    requested != null && durationFits
      ? snippetMessage(translate, "snippetWouldDurationWork", messageOptions)
      : requested != null && !durationFits
        ? snippetMessage(translate, "snippetWouldAnyTimeWork", messageOptions)
        : snippetMessage(translate, "snippetWouldWork", messageOptions);

  return {
    text: sentence,
    confirmation: snippetMessage(translate, "snippetConfirmation"),
  };
}

function zonedWallClock(
  instant: Date,
  timeZone?: string,
): { date: string; time: string } | null {
  if (Number.isNaN(instant.getTime())) return null;
  if (timeZone && !isKnownTimeZone(timeZone)) return null;
  const wall = calendarWallTimeAt(instant, timeZone);
  if (wall.year < 1000 || wall.year > 9999) return null;
  const date = formatWallDateKey(wall);
  const time = [wall.hour, wall.minute]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return { date, time };
}

/**
 * Builds the one-off snippet from two instants expressed in a time zone, for
 * the saved-link surface where only ISO timestamps are stored.
 */
export function buildOneOffHoldsSnippetFromInstants(input: {
  startAt: string | null | undefined;
  endAt: string | null | undefined;
  timeZone?: string | undefined;
  durationMinutes?: number | null | undefined;
  now?: Date | undefined;
  includeTimeZone?: boolean | undefined;
  locale?: string | undefined;
  hourCycle?: CalendarTimeRangeHourCycle | undefined;
  translate?: HoldsSnippetTranslate | undefined;
}): HoldsSnippet | null {
  if (!input.startAt || !input.endAt) return null;
  const startInstant = new Date(input.startAt);
  const endInstant = new Date(input.endAt);
  if (
    Number.isNaN(startInstant.getTime()) ||
    Number.isNaN(endInstant.getTime())
  ) {
    return null;
  }
  if (endInstant.getTime() <= startInstant.getTime()) return null;
  const start = zonedWallClock(startInstant, input.timeZone);
  const end = zonedWallClock(endInstant, input.timeZone);
  if (!start || !end) return null;
  // The single-hold sentence can only describe one calendar day. A hold that
  // crosses midnight or spans days keeps the full-date fallback instead of
  // silently dropping its end date and miscalculating the interval.
  if (start.date !== end.date) return null;
  return buildOneOffHoldsSnippet({
    date: start.date,
    start: start.time,
    end: end.time,
    timeZone: input.timeZone,
    durationMinutes: input.durationMinutes,
    now: input.now,
    holdInstant: startInstant,
    includeTimeZone: input.includeTimeZone,
    locale: input.locale,
    hourCycle: input.hourCycle,
    translate: input.translate,
  });
}
