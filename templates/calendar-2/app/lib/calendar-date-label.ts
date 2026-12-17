import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

export interface CalendarDateFieldLabelOptions {
  /** Include the locale's 2-digit year after the month/day label. */
  includeYear?: boolean;
}

/**
 * Visible text in a calendar date field: short weekday, month and numeric day.
 */
export function displayDateLabel(date: Date): string {
  return formatLocaleWeekdayMonthDay(date);
}

export function formatLocaleWeekdayMonthDay(
  date: Date,
  options: { locale?: string | undefined; timeZone?: string | undefined } = {},
): string {
  const locale = options.locale ?? calendarPreferredLocale();
  const label = cachedDateTimeFormat(locale, {
    calendar: "gregory",
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(options.timeZone ? { timeZone: options.timeZone } : {}),
  }).format(date);
  return dropEnglishWeekdayComma(label, locale);
}

export function dropEnglishWeekdayComma(label: string, locale: string): string {
  return isEnglish(locale) ? label.replace(/^([^\s,]+),\s/, "$1 ") : label;
}

function isEnglish(locale: string): boolean {
  return locale.split("-")[0]?.toLowerCase() === "en";
}

export function calendarDateFieldLabel(
  date: Date,
  options: CalendarDateFieldLabelOptions = {},
): string {
  if (Number.isNaN(date.getTime())) return "";

  if (!options.includeYear) return displayDateLabel(date);

  const locale = calendarPreferredLocale();
  if (!isEnglish(locale)) {
    return cachedDateTimeFormat(locale, {
      calendar: "gregory",
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  }
  return cachedDateTimeFormat(locale, {
    calendar: "gregory",
    month: "short",
    day: "numeric",
    year: "2-digit",
  })
    .formatToParts(date)
    .map(({ type, value }) =>
      type === "year" ? `\u2019${value.replace(/^[\u2019']/, "")}` : value,
    )
    .join("")
    .replace(/,?\s*[\u2019']+(?=\p{Nd})/u, " \u2019");
}
