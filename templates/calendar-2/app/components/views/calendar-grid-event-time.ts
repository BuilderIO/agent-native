import type { CalendarHourCycle } from "@shared/calendar-view-settings";

import {
  clockSeparatorOf,
  dateKeyAtTimeZone,
  isZeroMinuteAtTimeZone,
} from "@/components/calendar-grid-time-zone";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

const FORMATTER_CACHE_LIMIT = 64;
const gridEventTimeFormatters = new Map<
  string,
  { formatter: Intl.DateTimeFormat; use24Hour: boolean }
>();

function getGridEventTimeFormatter(
  locale: string | undefined,
  timeZone: string,
  hourCycle: CalendarHourCycle | undefined,
) {
  const key = `${locale ?? ""}|${timeZone}|${hourCycle ?? ""}`;
  let entry = gridEventTimeFormatters.get(key);
  if (!entry) {
    if (gridEventTimeFormatters.size >= FORMATTER_CACHE_LIMIT) {
      gridEventTimeFormatters.clear();
    }
    const options: Intl.DateTimeFormatOptions = {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      ...(hourCycle ? { hourCycle } : {}),
    };
    const resolvedCycle = (
      new Intl.DateTimeFormat(
        locale,
        options,
      ).resolvedOptions() as Intl.ResolvedDateTimeFormatOptions & {
        hourCycle?: string;
      }
    ).hourCycle;
    const use24Hour = resolvedCycle === "h23" || resolvedCycle === "h24";
    entry = {
      formatter: new Intl.DateTimeFormat(locale, {
        ...options,
        ...(use24Hour ? { hour: "2-digit" } : {}),
      }),
      use24Hour,
    };
    gridEventTimeFormatters.set(key, entry);
  }
  return entry;
}

export function formatCalendarGridEventTime(
  start: Date,
  end: Date,
  timeZone: string,
  hourCycle: CalendarHourCycle | undefined,
  compact: boolean,
) {
  const locale = calendarPreferredLocale();
  const { formatter, use24Hour } = getGridEventTimeFormatter(
    locale,
    timeZone,
    hourCycle,
  );
  const time = (date: Date) => {
    const parts = formatter.formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const hour = get("hour");
    const minute = get("minute");
    const period = get("dayPeriod").toLocaleUpperCase();
    return {
      value: `${hour}${use24Hour || !isZeroMinuteAtTimeZone(date, timeZone) ? `${clockSeparatorOf(parts)}${minute}` : ""}`,
      period,
    };
  };
  const first = time(start);
  const last = time(end);
  const withPeriod = (value: typeof first) =>
    `${value.value}${value.period ? `\u2009${value.period}` : ""}`;
  if (
    compact ||
    dateKeyAtTimeZone(start, timeZone) !== dateKeyAtTimeZone(end, timeZone)
  )
    return withPeriod(first);
  const firstLabel =
    first.period && first.period === last.period
      ? first.value
      : withPeriod(first);
  return `${firstLabel}\u200a–\u200a${withPeriod(last)}`;
}
