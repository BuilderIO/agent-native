import type { CalendarEvent } from "@shared/types";

import { parseDateKey } from "@/lib/calendar-dates";

const RANGE_SEPARATOR = "\u200a–\u200a";
const UNIT_SEPARATOR = "\u200a";
const PERIOD_SEPARATOR = "\u2009";
const WHOLE_HOUR_MINUTE_LANGUAGES = new Set(["ja", "de"]);

const agendaUnitNumberFormatters = new Map<string, Intl.NumberFormat>();
const agendaMinuteCheckFormatters = new Map<string, Intl.DateTimeFormat>();
const agendaTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function getAgendaUnitNumberFormatter(
  locale: string | undefined,
  unit: "hour" | "minute" | "day",
): Intl.NumberFormat {
  const key = `${locale ?? ""}|${unit}`;
  let formatter = agendaUnitNumberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "short",
    });
    if (agendaUnitNumberFormatters.size > 64) {
      agendaUnitNumberFormatters.clear();
    }
    agendaUnitNumberFormatters.set(key, formatter);
  }
  return formatter;
}

function getAgendaMinuteCheckFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = agendaMinuteCheckFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
      minute: "2-digit",
      timeZone,
    });
    if (agendaMinuteCheckFormatters.size > 64) {
      agendaMinuteCheckFormatters.clear();
    }
    agendaMinuteCheckFormatters.set(timeZone, formatter);
  }
  return formatter;
}

function getAgendaTimeFormatter(
  locale: string | undefined,
  timeZone: string,
  format24HourTime: boolean,
  includeMinute: boolean,
): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${timeZone}|${format24HourTime ? 1 : 0}|${includeMinute ? 1 : 0}`;
  let formatter = agendaTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: format24HourTime ? "2-digit" : "numeric",
      hourCycle: format24HourTime ? "h23" : "h12",
      ...(format24HourTime ? { numberingSystem: "latn" as const } : {}),
      ...(includeMinute ? { minute: "2-digit" as const } : {}),
      timeZone,
    });
    if (agendaTimeFormatters.size > 128) {
      agendaTimeFormatters.clear();
    }
    agendaTimeFormatters.set(key, formatter);
  }
  return formatter;
}

type AgendaEventTime = Pick<
  CalendarEvent,
  "startAt" | "endAt" | "endTimeUnspecified"
>;

type AgendaEventDuration = Pick<
  CalendarEvent,
  | "allDay"
  | "startAt"
  | "endAt"
  | "endTimeUnspecified"
  | "startDate"
  | "endDate"
>;

export function formatAgendaEventTime(
  event: AgendaEventTime,
  timeZone: string,
  format24HourTime = false,
  locale?: string,
): string {
  const start = new Date(event.startAt);
  if (!Number.isFinite(start.getTime())) {
    throw new Error("Invalid agenda event start time.");
  }

  const startParts = formatAgendaTimeParts(
    start,
    timeZone,
    format24HourTime,
    locale,
  );
  if (event.endTimeUnspecified) return startParts.formatted;

  const end = new Date(event.endAt);
  if (!Number.isFinite(end.getTime())) {
    throw new Error("Invalid agenda event end time.");
  }

  const endParts = formatAgendaTimeParts(
    end,
    timeZone,
    format24HourTime,
    locale,
  );
  const sharesPeriod =
    startParts.dayPeriod !== undefined &&
    startParts.dayPeriod === endParts.dayPeriod &&
    startParts.dayPeriodIsSuffix;
  const compactStart = sharesPeriod
    ? startParts.withoutDayPeriod
    : startParts.formatted;

  return `${compactStart}${RANGE_SEPARATOR}${endParts.formatted}`;
}

export function formatAgendaEventDuration(
  duration: { unit: "days" | "minutes"; amount: number },
  locale?: string,
): string {
  if (duration.unit === "minutes") {
    const hours = Math.floor(duration.amount / 60);
    const minutes = duration.amount % 60;
    const useEnglishLabels = !locale || /^en(?:-|$)/i.test(locale);
    const parts: string[] = [];

    if (hours > 0) {
      parts.push(
        useEnglishLabels
          ? `${hours}${UNIT_SEPARATOR}h`
          : getAgendaUnitNumberFormatter(locale, "hour").format(hours),
      );
    }

    if (minutes > 0 || hours === 0) {
      parts.push(
        useEnglishLabels
          ? `${minutes}${UNIT_SEPARATOR}min`
          : getAgendaUnitNumberFormatter(locale, "minute").format(minutes),
      );
    }

    return parts.join(" ");
  }

  return getAgendaUnitNumberFormatter(locale, "day").format(duration.amount);
}

export function getAgendaEventDuration(
  event: AgendaEventDuration,
): { unit: "days" | "minutes"; amount: number } | null {
  if (event.allDay) {
    const start = event.startDate ? parseDateKey(event.startDate) : null;
    const end = event.endDate ? parseDateKey(event.endDate) : null;
    if (!start || !end) return null;

    const days = Math.round(
      (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
        Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
        86_400_000,
    );
    return days > 1 ? { unit: "days", amount: days } : null;
  }

  if (event.endTimeUnspecified) return null;

  const start = Date.parse(event.startAt);
  const end = Date.parse(event.endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }

  return {
    unit: "minutes",
    amount: Math.round((end - start) / 60_000),
  };
}

function formatAgendaTimeParts(
  date: Date,
  timeZone: string,
  format24HourTime: boolean,
  locale?: string,
) {
  const minute = getAgendaMinuteCheckFormatter(timeZone)
    .formatToParts(date)
    .find((part) => part.type === "minute")?.value;
  const includeMinute =
    format24HourTime ||
    (locale !== undefined &&
      WHOLE_HOUR_MINUTE_LANGUAGES.has(
        locale.split("-")[0]?.toLowerCase() ?? "",
      )) ||
    minute !== "0";
  const formatter = getAgendaTimeFormatter(
    locale,
    timeZone,
    format24HourTime,
    includeMinute,
  );
  const parts = formatter.formatToParts(date);
  const dayPeriod = parts.find((part) => part.type === "dayPeriod")?.value;
  const lastValuePart = [...parts]
    .reverse()
    .find((part) => part.type !== "literal");
  const withoutDayPeriod = parts
    .filter((part) => part.type !== "dayPeriod")
    .map((part) => part.value)
    .join("")
    .trim();
  const dayPeriodIsSuffix = lastValuePart?.type === "dayPeriod";

  return {
    formatted:
      dayPeriod && dayPeriodIsSuffix
        ? `${withoutDayPeriod}${PERIOD_SEPARATOR}${dayPeriod}`
        : formatter.format(date),
    withoutDayPeriod,
    dayPeriod,
    dayPeriodIsSuffix,
  };
}

/** How the current user answered the invite; drives the ribbon style on an agenda card. */
export function getAgendaEventSelfResponse(
  event: Pick<CalendarEvent, "responseStatus" | "attendees">,
): "needsAction" | "tentative" | undefined {
  const response =
    event.attendees?.find((attendee) => attendee.self)?.responseStatus ??
    event.responseStatus;
  return response === "needsAction" || response === "tentative"
    ? response
    : undefined;
}
