import type { CalendarEvent } from "@shared/types";

import { addDays, parseDateKey } from "@/lib/calendar-dates";
import { allDayEventDateKeys } from "@/lib/calendar-event-day-overlap";

const copiedEventDateFormatters = new Map<string, Intl.DateTimeFormat>();
const copiedEventTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getCopiedEventDateFormatter(
  locale: string,
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone ?? ""}`;
  let formatter = copiedEventDateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      ...(timeZone ? { timeZone } : {}),
    });
    if (copiedEventDateFormatters.size > 64) copiedEventDateFormatters.clear();
    copiedEventDateFormatters.set(key, formatter);
  }
  return formatter;
}

function getCopiedEventTimeFormatter(
  locale: string,
  hourCycle?: "h12" | "h23" | "h24",
  timeZone?: string,
): Intl.DateTimeFormat {
  const key = `${locale}|${hourCycle ?? ""}|${timeZone ?? ""}`;
  let formatter = copiedEventTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      ...(hourCycle ? { hourCycle } : {}),
      ...(timeZone ? { timeZone } : {}),
    });
    if (copiedEventTimeFormatters.size > 64) copiedEventTimeFormatters.clear();
    copiedEventTimeFormatters.set(key, formatter);
  }
  return formatter;
}

export type CopiedEventFormat = {
  locale?: string;
  hourCycle?: "h12" | "h23" | "h24";
  timeZone?: string;
};

function copiedAllDayDates(event: CalendarEvent, locale: string) {
  const keys = allDayEventDateKeys(event);
  const first = parseDateKey(keys.start);
  const end = parseDateKey(keys.end);
  if (!first || !end) return null;
  const date = getCopiedEventDateFormatter(locale);
  const from = date.format(first);
  const to = date.format(keys.end > keys.start ? addDays(end, -1) : first);
  return from === to ? from : `${from} - ${to}`;
}

export function formatCopiedEvents(
  events: CalendarEvent[],
  options: CopiedEventFormat = {},
) {
  const locale = options.locale ?? "en-US";
  const date = getCopiedEventDateFormatter(locale, options.timeZone);
  const time = getCopiedEventTimeFormatter(
    locale,
    options.hourCycle,
    options.timeZone,
  );
  const timedRange = (event: CalendarEvent) => {
    const start = new Date(event.startAt);
    const end = new Date(event.endAt);
    const endDate =
      date.format(start) === date.format(end) ? "" : `${date.format(end)} at `;
    return `${date.format(start)} at ${time.format(start)} - ${endDate}${time.format(end)}`;
  };
  return events
    .map((event) => {
      const when =
        (event.allDay ? copiedAllDayDates(event, locale) : null) ??
        timedRange(event);
      return `${event.title ? `${event.title} on ` : ""}${when}\n${event.description ? `\n${event.description}\n` : ""}`;
    })
    .join("\n");
}
