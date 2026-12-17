import type { CalendarEvent } from "@shared/types";
import { calendarWallTimeAt } from "@shared/zoned-wall-time";
import * as rrule from "rrule";

import { wallTimeToIso } from "../../shared/zoned-wall-time";

export type SeriesDirection = "previous" | "next";

const SEARCH_WINDOW_DAYS = 400;

export function pickSeriesNeighbor(
  events: CalendarEvent[],
  current: CalendarEvent,
  direction: SeriesDirection,
): CalendarEvent | null {
  if (!current.recurringEventId) return null;
  const currentStart = Date.parse(current.startAt);
  const siblings = events
    .filter(
      (event) =>
        event.status !== "cancelled" &&
        event.recurringEventId === current.recurringEventId &&
        event.id !== current.id &&
        (direction === "next"
          ? Date.parse(event.startAt) > currentStart
          : Date.parse(event.startAt) < currentStart),
    )
    .sort((a, b) =>
      direction === "next"
        ? Date.parse(a.startAt) - Date.parse(b.startAt)
        : Date.parse(b.startAt) - Date.parse(a.startAt),
    );
  return siblings[0] ?? null;
}

const SEARCH_STEP_DAYS = 30;

/**
 * Windows to read, nearest first, when looking for the occurrence before or
 * after `current`. One wide window does not work: the event read caps its
 * result at the earliest events in the range, so a busy account's nearest
 * earlier occurrence fell past the cap and "previous" found nothing.
 */
export function seriesSearchRanges(
  current: CalendarEvent,
  direction: SeriesDirection,
): { from: string; to: string }[] {
  const dayMs = 86_400_000;
  const start = Date.parse(current.startAt);
  const ranges: { from: string; to: string }[] = [];
  for (
    let offset = 0;
    offset < SEARCH_WINDOW_DAYS;
    offset += SEARCH_STEP_DAYS
  ) {
    const span = Math.min(SEARCH_STEP_DAYS, SEARCH_WINDOW_DAYS - offset);
    ranges.push(
      direction === "next"
        ? {
            from: new Date(
              start + offset * dayMs + (offset ? 0 : 1000),
            ).toISOString(),
            to: new Date(start + (offset + span) * dayMs).toISOString(),
          }
        : {
            from: new Date(start - (offset + span) * dayMs).toISOString(),
            to: new Date(start - offset * dayMs).toISOString(),
          },
    );
  }
  return ranges;
}

function recurrenceWallTime(value: Date, timeZone: string): Date {
  const wall = calendarWallTimeAt(value, timeZone);
  const recurrenceDate = new Date(0);
  recurrenceDate.setUTCFullYear(wall.year, wall.month - 1, wall.day);
  recurrenceDate.setUTCHours(wall.hour, wall.minute, wall.second, 0);
  return recurrenceDate;
}

function recurrenceDateStamp(value: Date): string {
  return value
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "");
}

export function seriesBounds(
  recurrence: string[],
  seriesStartAt: string,
  instanceStartAt: string,
  timeZone = "UTC",
  exceptions: {
    originalStartAt: string;
    status: "cancelled" | "confirmed";
    startAt?: string;
  }[] = [],
): { first: boolean; last: boolean } | null {
  const rules = recurrence.filter((line) => /^RRULE:/i.test(line));
  const dtstart = new Date(seriesStartAt);
  const instance = new Date(instanceStartAt);
  if (
    !rules.length ||
    Number.isNaN(dtstart.getTime()) ||
    Number.isNaN(instance.getTime())
  ) {
    return null;
  }
  const parseRule =
    (rrule as unknown as { default?: typeof rrule }).default?.rrulestr ??
    rrule.rrulestr;
  const zone = seriesStartAt.length === 10 ? "UTC" : timeZone;
  try {
    const wallDate = (value: string, sourceZone = zone): string => {
      const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/i.exec(
        value,
      );
      if (!match) {
        if (/^\d{8}$/.test(value)) return value;
        throw new Error("Unreadable recurrence date");
      }
      if (!match[7] && sourceZone === zone) return value;
      const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}`;
      return recurrenceDateStamp(
        recurrenceWallTime(
          new Date(match[7] ? `${iso}Z` : wallTimeToIso(iso, sourceZone)),
          zone,
        ),
      );
    };
    const lines = recurrence
      .filter((line) => !/^DTSTART[;:]/i.test(line))
      .map((line) => {
        if (/^(?:RRULE|EXRULE):/i.test(line)) {
          return line.replace(
            /UNTIL=([^;]+)/i,
            (_field, value: string) => `UNTIL=${wallDate(value)}`,
          );
        }
        const dates = /^(EXDATE|RDATE)(?:;[^:]*)?:(.+)$/i.exec(line);
        if (!dates) throw new Error("Unreadable recurrence property");
        const sourceZone = /;TZID=([^;:]+)/i.exec(line)?.[1] ?? zone;
        return `${dates[1]}:${dates[2]
          ?.split(",")
          .map((value) => wallDate(value, sourceZone))
          .join(",")}`;
      });
    for (const exception of exceptions) {
      const original = recurrenceWallTime(
        new Date(exception.originalStartAt),
        zone,
      );
      lines.push(`EXDATE:${recurrenceDateStamp(original)}`);
    }
    const movedStarts = exceptions.flatMap((exception) =>
      exception.status === "confirmed" && exception.startAt
        ? [Date.parse(exception.startAt)]
        : [],
    );
    const start = recurrenceDateStamp(recurrenceWallTime(dtstart, zone));
    const pivot = recurrenceWallTime(instance, zone);
    const parsed = parseRule(`DTSTART:${start}\n${lines.join("\n")}`);
    const bounded = rules.every((line) =>
      /(?:^|;)(?:COUNT|UNTIL)=/i.test(line.slice(6)),
    );
    return {
      first:
        parsed.before(pivot, false) === null &&
        !movedStarts.some((startAt) => startAt < instance.getTime()),
      last:
        bounded &&
        parsed.after(pivot, false) === null &&
        !movedStarts.some((startAt) => startAt > instance.getTime()),
    };
  } catch {
    return null;
  }
}
