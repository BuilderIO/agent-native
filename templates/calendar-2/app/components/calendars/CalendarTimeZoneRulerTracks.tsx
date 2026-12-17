import type {
  CalendarDisplayTimeZone,
  CalendarHourCycle,
} from "@shared/calendar-view-settings";
import { Fragment, memo, useMemo, type ReactNode } from "react";

import { calendarPreferredLocale } from "../../lib/calendar-dates";

import "./calendar-time-zone-ruler-tracks.css";
import {
  calendarDayKey,
  zonedWallTimeToTimestamp,
} from "../calendar-grid-time-zone";
import { zoneCityLabel } from "../calendar-time-zones";

/** Parts read back as numbers or joined into a key, so the format must not follow the reader's locale. */
const HOUR_PARTS_LOCALE = "en-US";

export interface CalendarTimeZoneRulerHeaderCellProps {
  className?: string;
  "data-time-zone-track"?: string;
  "data-time-zone-role"?: CalendarDisplayTimeZone["role"];
  "data-temporary"?: true;
}

export type CalendarTimeZoneRulerHeaderRenderer = (
  timeZone: CalendarDisplayTimeZone,
  defaultLabel: string,
  cellProps: CalendarTimeZoneRulerHeaderCellProps,
) => ReactNode;

export interface CalendarTimeZoneRulerTracksProps {
  addControl?: ReactNode;
  currentTimeLabel?: ReactNode;
  currentTimeMinute?: number;
  date: Date;
  hourCycle?: CalendarHourCycle;
  surface: "header" | "hours";
  timeZones: CalendarDisplayTimeZone[];
  temporaryTimeZoneId?: string | null | undefined;
  renderHeader?: CalendarTimeZoneRulerHeaderRenderer;
  showZoneCity?: boolean;
}

const HOURS_PER_DAY = 24;
const FORMATTER_CACHE_LIMIT = 64;
const hourFormatters = new Map<
  string,
  [Intl.DateTimeFormat, Intl.DateTimeFormat]
>();
const hour24Formatters = new Map<string, Intl.DateTimeFormat>();
const zoneNameFormatters = new Map<string, Intl.DateTimeFormat>();

function getHour24Formatter(timeZoneId: string) {
  let formatter = hour24Formatters.get(timeZoneId);
  if (!formatter) {
    if (hour24Formatters.size >= FORMATTER_CACHE_LIMIT) {
      hour24Formatters.clear();
    }
    formatter = new Intl.DateTimeFormat(HOUR_PARTS_LOCALE, {
      timeZone: timeZoneId,
      hour: "numeric",
      hourCycle: "h23",
    });
    hour24Formatters.set(timeZoneId, formatter);
  }
  return formatter;
}

export function CalendarTimeZoneRulerTracks({
  addControl,
  currentTimeLabel,
  currentTimeMinute,
  date,
  hourCycle,
  surface,
  timeZones,
  renderHeader,
  temporaryTimeZoneId,
  showZoneCity = true,
}: CalendarTimeZoneRulerTracksProps) {
  const locale = calendarPreferredLocale();
  const primaryTimeZone = timeZones.find(({ role }) => role === "primary");
  if (!primaryTimeZone) {
    throw new Error("Calendar time-zone ruler tracks require a primary zone.");
  }

  const dayKey = calendarDayKey(date);
  const hasSecondaryHourTracks =
    surface === "hours" && timeZones.some(({ role }) => role !== "primary");
  const hourInstants = useMemo(
    () =>
      hasSecondaryHourTracks
        ? Array.from({ length: HOURS_PER_DAY }, (_, hour) =>
            zonedWallTimeToTimestamp(dayKey, hour * 60, primaryTimeZone.id),
          )
        : undefined,
    [dayKey, primaryTimeZone.id, hasSecondaryHourTracks],
  );

  return (
    <div
      className={`calendar-timezone-ruler calendar-timezone-ruler--${surface}`}
      data-surface={surface}
      data-time-zone-count={timeZones.length}
    >
      {surface === "header" ? (
        <div className="calendar-timezone-ruler-add">{addControl ?? null}</div>
      ) : null}
      {timeZones.map((timeZone) => {
        const temporary = timeZone.id === temporaryTimeZoneId;
        const showCurrentTimeInTrack = temporaryTimeZoneId
          ? temporary
          : timeZone.role === "primary";
        if (surface === "header" && renderHeader) {
          return (
            <Fragment key={timeZone.id}>
              {renderHeader(
                timeZone,
                formatTimeZoneName(timeZone.id, dayKey, locale),
                {
                  className:
                    "calendar-timezone-ruler-track calendar-timezone-ruler-track--header",
                  "data-time-zone-track": timeZone.id,
                  "data-time-zone-role": timeZone.role,
                  ...(temporary ? { "data-temporary": true as const } : {}),
                },
              )}
            </Fragment>
          );
        }
        return (
          <div
            className={`calendar-timezone-ruler-track calendar-timezone-ruler-track--${surface}`}
            data-time-zone-track={timeZone.id}
            data-time-zone-role={timeZone.role}
            data-temporary={temporary || undefined}
            key={timeZone.id}
          >
            {surface === "hours" && showCurrentTimeInTrack
              ? currentTimeLabel
              : null}
            {surface === "header" ? (
              <span className="calendar-timezone-name">
                {formatTimeZoneName(timeZone.id, dayKey, locale, showZoneCity)}
              </span>
            ) : (
              <CalendarHourTicks
                timeZoneId={timeZone.role === "primary" ? "UTC" : timeZone.id}
                hourCycle={hourCycle}
                locale={locale}
                hourInstants={
                  timeZone.role === "primary" ? undefined : hourInstants
                }
                currentTimeMinute={
                  showCurrentTimeInTrack ? currentTimeMinute : undefined
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

const CalendarHourTicks = memo(function CalendarHourTicks({
  timeZoneId,
  hourCycle,
  locale,
  hourInstants,
  currentTimeMinute,
}: {
  timeZoneId: string;
  hourCycle: CalendarHourCycle | undefined;
  locale: string | undefined;
  hourInstants: number[] | undefined;
  currentTimeMinute: number | undefined;
}) {
  const labels = useMemo(
    () =>
      Array.from({ length: HOURS_PER_DAY - 1 }, (_, index) => {
        const hour = index + 1;
        const instant = hourInstants?.[hour] ?? Date.UTC(2000, 0, 1, hour);
        return formatHourParts(instant, timeZoneId, hourCycle, locale);
      }),
    [hourCycle, hourInstants, locale, timeZoneId],
  );
  return (
    <>
      <span aria-hidden="true" />
      {labels.map(({ time, postfix }, index) => {
        const hour = index + 1;
        return (
          <span
            className="calendar-time-label"
            data-primary-hour={hour}
            style={{
              visibility:
                currentTimeMinute !== undefined &&
                Math.abs(currentTimeMinute - hour * 60) <= 15
                  ? "hidden"
                  : undefined,
            }}
            key={hour}
          >
            <span className="calendar-time-label-time">{time}</span>
            {postfix ? (
              <span className="calendar-time-label-postfix">{postfix}</span>
            ) : null}
          </span>
        );
      })}
    </>
  );
});

function formatHour(
  instant: number,
  timeZoneId: string,
  hourCycle?: CalendarHourCycle,
  locale?: string,
) {
  const key = `${timeZoneId}:${hourCycle ?? "system"}:${locale ?? "system"}`;
  let formatters = hourFormatters.get(key);
  if (!formatters) {
    if (hourFormatters.size >= FORMATTER_CACHE_LIMIT) {
      hourFormatters.clear();
    }
    const options: Intl.DateTimeFormatOptions = {
      hour: "numeric",
      ...(hourCycle ? { hourCycle } : {}),
      timeZone: timeZoneId,
    };
    const use24Hour =
      new Intl.DateTimeFormat(locale, options).resolvedOptions().hour12 ===
      false;
    const hourOptions: Intl.DateTimeFormatOptions = use24Hour
      ? { ...options, hour: "2-digit" }
      : options;
    formatters = [
      new Intl.DateTimeFormat(locale, hourOptions),
      new Intl.DateTimeFormat(locale, { ...hourOptions, minute: "2-digit" }),
    ];
    hourFormatters.set(key, formatters);
  }
  const [hour, withMinutes] = formatters;
  if (locale?.toLowerCase() === "es-la") {
    const parts = withMinutes.formatToParts(instant);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const resolved = hour.resolvedOptions();
    const minutes = value("minute");
    const displayHour = value("hour");
    if (resolved.hour12 === false) {
      return `${displayHour.padStart(2, "0")}:${minutes}`;
    }
    // The reader's own locale supplies the day-period text; the numeric hour decides which
    // half of the day it is. Only a locale that renders no day period falls back to the
    // English pair (team-QA sweep SWEEP-SIB-LOCALE-1).
    const periodIndex = parts.findIndex((part) => part.type === "dayPeriod");
    const minuteIndex = parts.findIndex((part) => part.type === "minute");
    const periodText =
      parts[periodIndex]?.value ??
      (Number(getHour24Formatter(timeZoneId).format(instant)) < 12
        ? "AM"
        : "PM");
    const periodSeparator = parts
      .slice(minuteIndex + 1, periodIndex)
      .map((part) => part.value)
      .join("");
    return `${displayHour}${minutes === "00" ? "" : `:${minutes}`}${periodSeparator}${periodText}`;
  }
  const minutes = withMinutes
    .formatToParts(instant)
    .find((part) => part.type === "minute")?.value;
  const resolved = hour.resolvedOptions();
  return resolved.hour12 === false ||
    minutes !== "00" ||
    /^(ja|de)(-|$)/i.test(locale ?? resolved.locale)
    ? withMinutes.format(instant)
    : hour.format(instant);
}

/**
 * Renders an hour tick as a time span plus a separate meridian span (e.g. `1` + `AM`), not one text
 * run.
 */
function formatHourParts(
  instant: number,
  timeZoneId: string,
  hourCycle?: CalendarHourCycle,
  locale?: string,
): { time: string; postfix: string } {
  const text = formatHour(instant, timeZoneId, hourCycle, locale);
  const match = /^(.*?)(\s?)(AM|PM)$/i.exec(text);
  if (!match) return { time: text, postfix: "" };
  return { time: (match[1] ?? "").trim(), postfix: match[3] ?? "" };
}

function formatTimeZoneName(
  timeZoneId: string,
  dayKey: string,
  locale?: string,
  showCity = true,
) {
  const effectiveLocale = locale ?? calendarPreferredLocale();
  const key = `${effectiveLocale ?? ""}:${timeZoneId}`;
  let formatter = zoneNameFormatters.get(key);
  if (!formatter) {
    if (zoneNameFormatters.size >= FORMATTER_CACHE_LIMIT) {
      zoneNameFormatters.clear();
    }
    formatter = new Intl.DateTimeFormat(effectiveLocale, {
      timeZone: timeZoneId,
      timeZoneName: "short",
    });
    zoneNameFormatters.set(key, formatter);
  }
  const noon = zonedWallTimeToTimestamp(dayKey, 12 * 60, timeZoneId);
  const shortName =
    formatter.formatToParts(noon).find((part) => part.type === "timeZoneName")
      ?.value ?? "";
  const city = zoneCityLabel(timeZoneId);
  if (!shortName) return city;
  if (!showCity) return shortName;
  return shortName === city || shortName.includes(city)
    ? shortName
    : `${shortName} ${city}`;
}
