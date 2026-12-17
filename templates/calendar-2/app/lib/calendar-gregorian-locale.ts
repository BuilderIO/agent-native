import { cachedDateTimeFormat } from "./cached-intl";
import { calendarPreferredLocale } from "./calendar-dates";

export function gregorianLocale(locale: string): string {
  return new Intl.Locale(locale, { calendar: "gregory" }).toString();
}

export function formatGregorianDate(
  date: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return cachedDateTimeFormat(
    gregorianLocale(calendarPreferredLocale()),
    options,
  ).format(date);
}

type RangeFormatter = { formatRange(start: Date, end: Date): string };

export function formatGregorianRange(
  start: Date,
  end: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  const formatter: RangeFormatter = cachedDateTimeFormat(
    gregorianLocale(calendarPreferredLocale()),
    options,
  ) as Intl.DateTimeFormat & RangeFormatter;
  return formatter.formatRange(start, end);
}
