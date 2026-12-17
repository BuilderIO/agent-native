import { cachedDateTimeFormat } from "./cached-intl";
import { calendarPreferredLocale, isDayFirstLocale } from "./calendar-dates";
import {
  formatGregorianRange,
  gregorianLocale,
} from "./calendar-gregorian-locale";

export type PageTitleTranslate = (
  key: string,
  options?: Record<string, unknown>,
) => string;

/**
 * U+2009 thin space placed around the range delimiter.
 */
export const PAGE_TITLE_THIN_SPACE = "\u2009";
/** U+2013 en dash between the two ends of a range. */
export const PAGE_TITLE_EN_DASH = "\u2013";
export const PAGE_TITLE_SEPARATOR = "\u00B7";

function isEnglishLocale(locale: string): boolean {
  return /^en(-|$)/i.test(locale);
}

function shortMonth(date: Date): string {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    month: "short",
  }).format(date);
}

function dayMonth(date: Date): string {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    month: "short",
    day: "numeric",
  }).format(date);
}

function dayNumber(date: Date): string {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    day: "numeric",
  }).format(date);
}

function sameDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function formatDayFirstPeriodTitle(startDate: Date, endDate: Date): string {
  const range = `${PAGE_TITLE_THIN_SPACE}${PAGE_TITLE_EN_DASH}${PAGE_TITLE_THIN_SPACE}`;
  const startYear = startDate.getFullYear();
  if (sameDay(startDate, endDate)) {
    return `${dayMonth(startDate)} ${startYear}`;
  }
  if (startYear !== endDate.getFullYear()) {
    return `${dayMonth(startDate)} ${startYear}${range}${dayMonth(endDate)} ${endDate.getFullYear()}`;
  }
  if (startDate.getMonth() === endDate.getMonth()) {
    return `${dayNumber(startDate)}${range}${dayMonth(endDate)} ${startYear}`;
  }
  return `${dayMonth(startDate)}${range}${dayMonth(endDate)} ${startYear}`;
}

/**
 * The visible period for a day or week view: one day, a range in one month,
 * a range in one year, or a range across years.
 */
export function formatCalendarPeriodTitle(
  startDate: Date,
  endDate: Date,
  t: PageTitleTranslate,
): string {
  const locale = calendarPreferredLocale();
  if (!isEnglishLocale(locale)) {
    return formatGregorianRange(startDate, endDate, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  if (isDayFirstLocale(locale)) {
    return formatDayFirstPeriodTitle(startDate, endDate);
  }
  const startMonth = shortMonth(startDate);
  const startDay = startDate.getDate();
  const startYear = startDate.getFullYear();

  if (sameDay(startDate, endDate)) {
    return t("calendarStudio.pageTitle.oneDay", {
      day: startDay,
      month: startMonth,
      year: startYear,
    });
  }

  const endMonth = shortMonth(endDate);
  const endDay = endDate.getDate();
  const endYear = endDate.getFullYear();

  if (startYear === endYear) {
    if (startDate.getMonth() === endDate.getMonth()) {
      return t("calendarStudio.pageTitle.sameMonth", {
        startDay,
        endDay,
        month: startMonth,
        year: startYear,
        thinSpace: PAGE_TITLE_THIN_SPACE,
        enDash: PAGE_TITLE_EN_DASH,
      });
    }
    return t("calendarStudio.pageTitle.sameYear", {
      startDay,
      startMonth,
      endDay,
      endMonth,
      year: startYear,
      thinSpace: PAGE_TITLE_THIN_SPACE,
      enDash: PAGE_TITLE_EN_DASH,
    });
  }

  return t("calendarStudio.pageTitle.differentYears", {
    startDay,
    startMonth,
    startYear,
    endDay,
    endMonth,
    endYear,
    thinSpace: PAGE_TITLE_THIN_SPACE,
    enDash: PAGE_TITLE_EN_DASH,
  });
}

/** The month grid title: the month most of the grid shows. */
export function formatCalendarMonthTitle(
  monthDate: Date,
  t: PageTitleTranslate,
): string {
  const locale = calendarPreferredLocale();
  if (!isEnglishLocale(locale)) {
    return cachedDateTimeFormat(gregorianLocale(locale), {
      month: "short",
      year: "numeric",
    }).format(monthDate);
  }
  return t("calendarStudio.pageTitle.month", {
    month: shortMonth(monthDate),
    year: monthDate.getFullYear(),
  });
}

export function formatCalendarDocumentTitle(
  periodTitle: string,
  appName: string,
): string {
  return periodTitle
    ? `${periodTitle} ${PAGE_TITLE_SEPARATOR} ${appName}`
    : appName;
}

export const CALENDAR_ROUTE_TITLE_KEYS: readonly {
  test: (pathname: string) => boolean;
  key: string;
}[] = [
  {
    test: (pathname) => /(^|\/)search\/?$/.test(pathname),
    key: "calendarStudio.routeTitle.search",
  },
  {
    test: (pathname) => /(^|\/)shortcuts\/?$/.test(pathname),
    key: "calendarStudio.routeTitle.shortcuts",
  },
  {
    test: (pathname) => /(^|\/)add-calendar-account\/?$/.test(pathname),
    key: "calendarStudio.routeTitle.addCalendarAccount",
  },
  {
    test: (pathname) => /(^|\/)event\/create\/?$/.test(pathname),
    key: "calendarStudio.routeTitle.createEvent",
  },
];

/** The window-title key a route names by itself, if it names one. */
export function calendarRouteTitleKey(pathname: string): string | null {
  return (
    CALENDAR_ROUTE_TITLE_KEYS.find(({ test }) => test(pathname))?.key ?? null
  );
}
