import { readAppState } from "@agent-native/core/application-state";
import { LOCALIZATION_SETTING_KEY } from "@agent-native/core/localization/shared";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

const travelTimeZoneSchema = z.string().refine(isKnownTimeZone).nullish();

export function travelTimeZone(navigation: unknown): string | null {
  if (!navigation || typeof navigation !== "object") return null;
  const { travelTimeZone: zone } = navigation as Record<string, unknown>;
  return travelTimeZoneSchema.parse(zone) ?? null;
}

/**
 * The zone the signed-in user reads times in: their primary display zone, else the browser zone the
 * UI last reported. Null when neither is known, so a caller can say so instead of guessing UTC.
 */
export async function resolveDisplayTimeZone(
  ownerEmail: string,
): Promise<string | null> {
  const navigation = await readAppState("navigation");
  const travelZone = travelTimeZone(navigation);
  if (travelZone) return travelZone;
  const settings = parseCalendarViewSettings(
    await getUserSetting(ownerEmail, CALENDAR_VIEW_SETTINGS_KEY),
  );
  const primary = settings.displayTimeZones.find(
    ({ role }) => role === "primary",
  );
  if (primary) return primary.id;
  const browserZone =
    navigation && typeof navigation === "object"
      ? (navigation as Record<string, unknown>).timeZone
      : undefined;
  if (typeof browserZone === "string" && browserZone) return browserZone;
  const storedZone = (
    await getUserSetting(ownerEmail, LOCALIZATION_SETTING_KEY)
  )?.timezone;
  if (
    typeof storedZone === "string" &&
    storedZone !== "system" &&
    isKnownTimeZone(storedZone)
  )
    return storedZone;
  return null;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const allDayFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});

const wallTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const rangeLabelFormatters = new Map<string, Intl.DateTimeFormat>();

type RangeFormatter = Intl.DateTimeFormat & {
  formatRange(start: Date, end: Date): string;
};

function getWallTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = wallTimeFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
    wallTimeFormatters.set(timeZone, fmt);
  }
  return fmt;
}

/**
 * "Tue Nov 17, 2:00 PM PST" for an instant in `timeZone`, so an agent quotes the wall clock instead of
 * doing offset arithmetic on a UTC stamp. All-day values are dates and carry no zone: "Tue Nov 17 (all day)".
 * Null when the value or zone cannot be formatted; callers omit the field rather than invent one.
 */
export function formatLocalWallTime(
  value: string,
  timeZone: string,
  allDay = false,
): string | null {
  try {
    if (allDay || DATE_ONLY.test(value)) {
      const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
      if (!Number.isFinite(date.getTime())) return null;
      const parts = allDayFormatter.formatToParts(date);
      const part = (type: string) =>
        parts.find((entry) => entry.type === type)?.value ?? "";
      const day = `${part("weekday")} ${part("month")} ${part("day")}`;
      return `${day} (all day)`;
    }
    const instant = new Date(value);
    if (!Number.isFinite(instant.getTime())) return null;
    const parts = getWallTimeFormatter(timeZone).formatToParts(instant);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    return `${get("weekday")} ${get("month")} ${get("day")}, ${get("hour")}:${get("minute")} ${get("dayPeriod")} ${get("timeZoneName")}`;
  } catch {
    // coercion-ok: an unknown zone omits the optional local-time fields; the UTC stamps stay authoritative
    return null;
  }
}

/**
 * The visible range as the calendar header reads it: "Dec 13 – 19, 2026".
 * `to` is exclusive, so the label ends on the last day actually shown. Null
 * when the range or zone cannot be formatted; callers omit the field rather
 * than invent a range.
 */
export function formatVisibleRangeLabel(
  from: string,
  to: string,
  timeZone: string,
): string | null {
  try {
    const start = new Date(from);
    const end = new Date(Date.parse(to) - 1);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
      return null;
    let formatter = rangeLabelFormatters.get(timeZone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(undefined, {
        timeZone,
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      rangeLabelFormatters.set(timeZone, formatter);
    }
    return (formatter as RangeFormatter).formatRange(start, end);
  } catch {
    // coercion-ok: an unknown zone omits the optional label; the raw range stays authoritative
    return null;
  }
}

function lastIncludedDay(start: string, exclusiveEnd: string): string {
  const end = new Date(`${exclusiveEnd.slice(0, 10)}T00:00:00.000Z`);
  if (
    !Number.isFinite(end.getTime()) ||
    exclusiveEnd.slice(0, 10) <= start.slice(0, 10)
  )
    return exclusiveEnd;
  end.setUTCDate(end.getUTCDate() - 1);
  return end.toISOString().slice(0, 10);
}

export type LocalTimeZoneSource = "display" | "event" | "utc";

export function resolveEventTimeZone(
  displayTimeZone: string | null,
  event?: {
    timeZone?: string | undefined;
    startTimeZone?: string | undefined;
    endTimeZone?: string | undefined;
  } | null,
): { timeZone: string; source: LocalTimeZoneSource } {
  if (displayTimeZone && isKnownTimeZone(displayTimeZone)) {
    return { timeZone: displayTimeZone, source: "display" };
  }
  const eventZone =
    event?.startTimeZone ?? event?.endTimeZone ?? event?.timeZone;
  if (eventZone && isKnownTimeZone(eventZone)) {
    return { timeZone: eventZone, source: "event" };
  }
  return { timeZone: "UTC", source: "utc" };
}

export function localTimeFields(
  event: {
    startAt: string;
    endAt: string;
    allDay?: boolean | undefined;
    startDate?: string | undefined;
    endDate?: string | undefined;
    timeZone?: string | undefined;
    startTimeZone?: string | undefined;
    endTimeZone?: string | undefined;
  },
  displayTimeZone: string | null,
): {
  startLocal?: string;
  endLocal?: string;
  localTimeZone?: string;
  localTimeZoneSource?: LocalTimeZoneSource;
} {
  const resolved = resolveEventTimeZone(displayTimeZone, event);
  const startLocal = formatLocalWallTime(
    event.allDay ? (event.startDate ?? event.startAt) : event.startAt,
    resolved.timeZone,
    event.allDay,
  );
  const endLocal = formatLocalWallTime(
    event.allDay
      ? lastIncludedDay(
          event.startDate ?? event.startAt,
          event.endDate ?? event.endAt,
        )
      : event.endAt,
    resolved.timeZone,
    event.allDay,
  );
  return {
    ...(startLocal ? { startLocal } : {}),
    ...(endLocal ? { endLocal } : {}),
    ...(!event.allDay &&
    (startLocal || endLocal) &&
    resolved.source !== "display"
      ? {
          localTimeZone: resolved.timeZone,
          localTimeZoneSource: resolved.source,
        }
      : {}),
  };
}
