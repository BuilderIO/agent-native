// Time-range formatting for a scheduling link's availability.
//
//
// Reference: the range formatter takes `repeatAMPM: false`, computes
// `sameHalf = (fromHour < 12 && toHour < 12) || (fromHour >= 12 && toHour >= 12)`, drops the first postfix
// when `sameHalf`, and uses `-` (no surrounding spaces) for that case and `" - "` otherwise.

import { cachedDateTimeFormat } from "./cached-intl";

export type TimeRangeParts = { from: Date; to: Date };
export type CalendarTimeRangeHourCycle = "h12" | "h23" | "h24";

function minutesOf(date: Date) {
  return date.getHours() * 60 + date.getMinutes();
}

function sameHalfOfDay(from: Date, to: Date) {
  return from.getHours() < 12 === to.getHours() < 12;
}

function postfixOf(
  date: Date,
  locale?: string,
  hourCycle?: CalendarTimeRangeHourCycle,
) {
  // Intl gives the locale's own day-period text ("AM"/"PM", or a locale variant); never hardcode it.
  const parts = cachedDateTimeFormat(locale, {
    hour: "numeric",
    ...(hourCycle ? { hourCycle } : {}),
  }).formatToParts(date);
  const period = parts.find((part) => part.type === "dayPeriod")?.value ?? "";
  return period === "am" || period === "pm" ? period.toUpperCase() : period;
}

function clockOf(
  date: Date,
  locale?: string,
  hourCycle?: CalendarTimeRangeHourCycle,
) {
  const parts = cachedDateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    ...(hourCycle ? { hourCycle } : {}),
  }).formatToParts(date);
  return parts
    .filter((part) => part.type !== "dayPeriod")
    .map((part) => part.value)
    .join("")
    .trim();
}

export function formatTimeRange(
  fromIso: string | null,
  toIso: string | null,
  locale?: string,
  hourCycle?: CalendarTimeRangeHourCycle,
): string {
  if (!fromIso || !toIso) return "";
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return "";
  const sameHalf = sameHalfOfDay(from, to);
  const fromText = clockOf(from, locale, hourCycle);
  const toText = clockOf(to, locale, hourCycle);
  const separator = sameHalf ? "-" : " - ";
  const fromPostfix = postfixOf(from, locale, hourCycle);
  const toPostfix = postfixOf(to, locale, hourCycle);
  const head =
    sameHalf || !fromPostfix ? fromText : `${fromText} ${fromPostfix}`;
  return `${head}${separator}${[toText, toPostfix].filter(Boolean).join(" ")}`;
}

/** True when the two instants fall on the same local calendar day. */
export function sameLocalDay(fromIso: string, toIso: string): boolean {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return false;
  return (
    from.getFullYear() === to.getFullYear() &&
    from.getMonth() === to.getMonth() &&
    from.getDate() === to.getDate()
  );
}

/** Date plus one-postfix time range, for a saved one-off availability row. */
export function formatDateTimeRange(
  fromIso: string | null,
  toIso: string | null,
  locale?: string,
  hourCycle?: CalendarTimeRangeHourCycle,
): string {
  if (!fromIso || !toIso) return "";
  const range = formatTimeRange(fromIso, toIso, locale, hourCycle);
  if (!range) return "";
  if (!sameLocalDay(fromIso, toIso)) {
    const fmt = (iso: string) =>
      cachedDateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        ...(hourCycle ? { hourCycle } : {}),
      }).format(new Date(iso));
    return `${fmt(fromIso)} - ${fmt(toIso)}`;
  }
  const day = cachedDateTimeFormat(locale, { dateStyle: "medium" }).format(
    new Date(fromIso),
  );
  return `${day}, ${range}`;
}

/**
 * Formats a pair of "HH:mm" strings (a saved recurring window's storage form) on the locale's clock, using
 * the same one-postfix rule as formatTimeRange. The one-off branch of the same summary already ran through
 * formatDateTimeRange; the recurring branch printed the raw 24-hour strings beside it ("14:00-15:00").
 * A fixed reference day is used only to give Intl a clock; no date is printed.
 */
export function formatClockRange(
  fromHm: string | null,
  toHm: string | null,
  locale?: string,
  hourCycle?: CalendarTimeRangeHourCycle,
): string {
  if (!fromHm || !toHm) return "";
  const parse = (hm: string) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
    if (!match) return null;
    const date = new Date(2000, 0, 1, Number(match[1]), Number(match[2]));
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const from = parse(fromHm);
  const to = parse(toHm);
  if (!from || !to) return `${fromHm}\u2013${toHm}`;
  const sameHalf = sameHalfOfDay(from, to);
  const fromText = clockOf(from, locale, hourCycle);
  const toText = clockOf(to, locale, hourCycle);
  const separator = sameHalf ? "-" : " - ";
  const fromPostfix = postfixOf(from, locale, hourCycle);
  const toPostfix = postfixOf(to, locale, hourCycle);
  const head =
    sameHalf || !fromPostfix ? fromText : `${fromText} ${fromPostfix}`;
  return `${head}${separator}${[toText, toPostfix].filter(Boolean).join(" ")}`;
}

export const __internal = { minutesOf, sameHalfOfDay };
