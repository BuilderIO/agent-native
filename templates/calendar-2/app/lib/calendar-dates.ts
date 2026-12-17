import { LOCALE_HYDRATION_GLOBAL } from "@agent-native/core/localization/shared";
import {
  calendarHiddenWeekdays,
  type CalendarHourCycle,
  type CalendarTodayAction,
  type CalendarWeekday,
  type CalendarWeekStartsOn,
} from "../../shared/calendar-view-settings";
import { CALENDAR_VIEW_MODES } from "../../shared/types";
import type {
  CalendarDayCount,
  CalendarDayCountViewMode,
  CalendarStandardViewMode,
  CalendarViewMode,
} from "../../shared/types";

import { cachedDateTimeFormat } from "./cached-intl";

export type {
  CalendarDayCount,
  CalendarDayCountViewMode,
  CalendarStandardViewMode,
  CalendarViewMode,
} from "../../shared/types";

const MIN_DATE_KEY_YEAR = 1001;
const MAX_DATE_KEY_YEAR = 9998;

const calendarViewModeSet = new Set<string>(CALENDAR_VIEW_MODES);

export function calendarDayCountFromViewMode(
  mode: string,
): CalendarDayCount | null {
  if (!mode.startsWith("days-") || !calendarViewModeSet.has(mode)) {
    return null;
  }
  return Number(mode.slice("days-".length)) as CalendarDayCount;
}

export function calendarDayCountViewMode(
  count: CalendarDayCount,
): CalendarDayCountViewMode {
  return `days-${count}`;
}

export function isCalendarViewMode(
  value: string | null,
): value is CalendarViewMode {
  return value !== null && calendarViewModeSet.has(value);
}

export function toCalendarStandardViewMode(
  mode: CalendarViewMode,
): CalendarStandardViewMode {
  if (mode === "week" || mode === "month") return mode;
  return "day";
}

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function calendarTodayNavigation(
  action: CalendarTodayAction,
  today = new Date(),
  alternateAction = false,
) {
  return {
    date: today,
    alignDateToStart: alternateAction
      ? action !== "align-today"
      : action === "align-today",
  };
}

export function parseDateKey(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return null;
  }
  if (year < MIN_DATE_KEY_YEAR || year > MAX_DATE_KEY_YEAR) return null;
  const parsed = new Date(year, month - 1, day);
  return dateKey(parsed) === value ? parsed : null;
}

function hiddenWeekdaySet(
  showWeekends: boolean,
  hiddenWeekdays: readonly number[],
): Set<number> {
  // Fold the legacy weekend flag through the one canonical, capped helper the
  // settings surface uses. Folding it locally without the cap let the date
  // domain hide all seven weekdays and stall the synchronous navigation loops.
  return new Set(
    calendarHiddenWeekdays({
      showWeekends,
      hiddenWeekdays: [...hiddenWeekdays] as CalendarWeekday[],
    }),
  );
}

export function shiftVisibleDay(
  date: Date,
  direction: -1 | 1,
  showWeekends: boolean,
  hiddenWeekdays: readonly number[] = [],
): Date {
  const hidden = hiddenWeekdaySet(showWeekends, hiddenWeekdays);
  let next = addDays(date, direction);
  for (let guard = 0; hidden.has(next.getDay()) && guard < 7; guard++) {
    next = addDays(next, direction);
  }
  return next;
}

export function shiftVisibleDays(
  date: Date,
  amount: number,
  showWeekends: boolean,
  hiddenWeekdays: readonly number[] = [],
): Date {
  if (showWeekends && hiddenWeekdays.length === 0) return addDays(date, amount);
  let result = date;
  const direction = amount < 0 ? -1 : 1;
  for (let i = 0; i < Math.abs(amount); i++) {
    result = shiftVisibleDay(result, direction, showWeekends, hiddenWeekdays);
  }
  return result;
}

export function addDays(date: Date, days: number): Date {
  const value = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  value.setDate(value.getDate() + days);
  return value;
}

export function expandedWeekDates(
  periodStart: Date,
  backwardPeriods: number,
  forwardPeriods: number,
): { from: Date; to: Date } {
  return {
    from: addDays(periodStart, -7 * backwardPeriods),
    to: addDays(periodStart, 7 * (forwardPeriods + 1)),
  };
}

export function startOfWeek(
  date: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
): Date {
  return addDays(date, -((date.getDay() - weekStartsOn + 7) % 7));
}

export function fitDayCountPeriodStart(
  date: Date,
  dayCount: number,
  weekStartsOn: CalendarWeekStartsOn = 0,
): Date {
  if (dayCount < 5) return date;
  const weekStart = startOfWeek(date, weekStartsOn);
  return Math.round((date.getTime() - weekStart.getTime()) / 86_400_000) <
    dayCount
    ? weekStart
    : date;
}

export function monthGridDays(
  date: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
): Date[] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const firstDayOffset = (first.getDay() - weekStartsOn + 7) % 7;
  const gridStart = addDays(first, -firstDayOffset);
  const daysInMonth = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
  ).getDate();
  const count = Math.max(35, Math.ceil((firstDayOffset + daysInMonth) / 7) * 7);
  return Array.from({ length: count }, (_, index) => addDays(gridStart, index));
}

/**
 * The dates a view actually displays. Month view fills a six-week grid so
 * events in the final row remain readable; other views delegate to visibleDays.
 */
export function displayedDays(
  mode: CalendarViewMode,
  date: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
  alignDateToStart = false,
  showWeekends = true,
  hiddenWeekdays: readonly number[] = [],
): Date[] {
  if (mode !== "month") {
    return visibleDays(
      mode,
      date,
      weekStartsOn,
      alignDateToStart,
      showWeekends,
      hiddenWeekdays,
    );
  }
  const first = monthGridDays(date, weekStartsOn)[0];
  if (!first) throw new Error("The month view has no visible dates.");
  return Array.from({ length: 42 }, (_, index) => addDays(first, index));
}

/**
 * The date whose month names a day/week period: today when today is visible,
 * otherwise the period's first visible day (not the selected date, which can
 * sit in the later month of a week that straddles two).
 */
export function calendarPeriodTitleDate(
  days: Date[],
  showWeekends: boolean,
  today = new Date(),
  hiddenWeekdays: readonly number[] = [],
): Date {
  const hidden = hiddenWeekdaySet(showWeekends, hiddenWeekdays);
  const shown = days.filter((day) => !hidden.has(day.getDay()));
  const visibleToday = shown.find((day) => dateKey(day) === dateKey(today));
  return visibleToday ?? shown[0] ?? days[0]!;
}

/**
 * The month a month grid is titled after: the month most of its six weeks
 * start in, the later month winning a tie, starting from the first week's.
 */
export function mostVisibleMonth(
  periodStart: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
): Date {
  const monthStart = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), 1);
  const firstWeek = startOfWeek(periodStart, weekStartsOn);
  let winner = monthStart(periodStart);
  const counts = new Map<number, number>();
  for (let week = 0; week < 6; week += 1) {
    const month = monthStart(addDays(firstWeek, week * 7)).getTime();
    const count = (counts.get(month) ?? 0) + 1;
    counts.set(month, count);
    if (count >= (counts.get(winner.getTime()) ?? 0)) winner = new Date(month);
  }
  return winner;
}

export function visibleDays(
  mode: CalendarViewMode,
  date: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
  alignDateToStart = false,
  showWeekends = true,
  hiddenWeekdays: readonly number[] = [],
): Date[] {
  if (mode === "day") {
    const hidden = hiddenWeekdaySet(showWeekends, hiddenWeekdays);
    let day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    for (let guard = 0; hidden.has(day.getDay()) && guard < 7; guard++) {
      day = addDays(day, 1);
    }
    return [day];
  }
  if (mode === "month") return monthGridDays(date, weekStartsOn);
  const dayCount = calendarDayCountFromViewMode(mode);
  const first =
    dayCount === null
      ? alignDateToStart
        ? new Date(date.getFullYear(), date.getMonth(), date.getDate())
        : startOfWeek(date, weekStartsOn)
      : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (dayCount !== null) {
    const hidden = hiddenWeekdaySet(showWeekends, hiddenWeekdays);
    let start = first;
    while (hidden.has(start.getDay())) start = addDays(start, 1);
    return Array.from({ length: dayCount }, (_, index) =>
      shiftVisibleDays(start, index, showWeekends, hiddenWeekdays),
    );
  }
  const week = Array.from({ length: 7 }, (_, index) => addDays(first, index));
  const hidden = hiddenWeekdaySet(showWeekends, hiddenWeekdays);
  if (hidden.size === 0) return week;
  return week.filter((day) => !hidden.has(day.getDay()));
}

export function dateRange(
  mode: CalendarViewMode,
  date: Date,
  weekStartsOn: CalendarWeekStartsOn = 0,
  alignDateToStart = false,
): {
  from: string;
  to: string;
} {
  const days = visibleDays(mode, date, weekStartsOn, alignDateToStart);
  const from = new Date(
    days[0]!.getFullYear(),
    days[0]!.getMonth(),
    days[0]!.getDate(),
  );
  const last = days[days.length - 1]!;
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function formatDateLabel(
  date: Date,
  options: Intl.DateTimeFormatOptions,
) {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    calendar: "gregory",
    ...options,
  }).format(date);
}

export function formatWeekdayMonthDay(
  date: Date,
  options: { locale?: string; timeZone?: string } = {},
): string {
  const parts = cachedDateTimeFormat(
    options.locale ?? calendarPreferredLocale(),
    {
      weekday: "short",
      month: "short",
      day: "numeric",
      ...(options.timeZone ? { timeZone: options.timeZone } : {}),
    },
  ).formatToParts(date);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const dayFirst =
    parts.findIndex((part) => part.type === "day") <
    parts.findIndex((part) => part.type === "month");
  return [
    value("weekday"),
    ...(dayFirst
      ? [value("day"), value("month")]
      : [value("month"), value("day")]),
  ]
    .filter(Boolean)
    .join(" ");
}

export function localDateTimeInput(
  date: Date,
  hour: number,
  minute = 0,
): string {
  const value = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hour,
    minute,
  );
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

export function dateFromLocalInput(value: string): Date | null {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatTime(date: Date): string {
  return cachedDateTimeFormat(calendarPreferredLocale(), {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isSameDate(left: Date, right: Date): boolean {
  return dateKey(left) === dateKey(right);
}

export function isDayFirstLocale(locale: string): boolean {
  const parts = cachedDateTimeFormat(locale, {
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(2026, 10, 25));
  return (
    parts.findIndex((part) => part.type === "day") <
    parts.findIndex((part) => part.type === "month")
  );
}

type LocaleHydration = { locale?: unknown; preference?: { locale?: unknown } };

function appLocaleHydration(): LocaleHydration | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as Record<string, LocaleHydration | undefined>)[
    LOCALE_HYDRATION_GLOBAL
  ];
}

function explicitAppLocale(): string | undefined {
  const preference = appLocaleHydration()?.preference?.locale;
  return typeof preference === "string" && preference !== "system"
    ? preference
    : undefined;
}

export function calendarPreferredLocale(): string {
  const documentLocale =
    typeof document !== "undefined"
      ? ("dataset" in document.documentElement
          ? document.documentElement.dataset.locale
          : undefined) ||
        document.documentElement.lang ||
        ""
      : "";
  const hydratedLocale = appLocaleHydration()?.locale;
  if (
    typeof hydratedLocale === "string" &&
    hydratedLocale &&
    documentLocale &&
    hydratedLocale !== documentLocale
  ) {
    return documentLocale;
  }
  const explicitLocale = explicitAppLocale();
  if (explicitLocale) return explicitLocale;
  if (
    documentLocale &&
    documentLocale.split(/[-_]/)[0]?.toLowerCase() !== "en"
  ) {
    return documentLocale;
  }
  if (typeof navigator !== "undefined" && navigator.languages?.[0]) {
    return navigator.languages[0];
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  if (documentLocale) return documentLocale;
  return Intl.DateTimeFormat().resolvedOptions().locale;
}

export function is24HourCycle(
  locale: string,
  hourCycle: CalendarHourCycle | undefined,
): boolean {
  return hourCycle
    ? hourCycle === "h23" || hourCycle === "h24"
    : !cachedDateTimeFormat(locale, { hour: "numeric" }).resolvedOptions()
        .hour12;
}
