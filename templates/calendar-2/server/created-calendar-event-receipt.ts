/// <reference lib="es2021.intl" />

import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";

import {
  formatLocalWallTime,
  resolveEventTimeZone,
} from "./display-time-zone.js";

const MAX_RECEIPT_LABEL_LENGTH = 60;
const MAX_TIMING_LENGTH =
  MAX_RECEIPT_LABEL_LENGTH - 'Created "" ()'.length - 10;

function formatReceiptTiming(
  event: Record<string, unknown>,
  displayTimeZone: string | null,
): string | undefined {
  const {
    startAt,
    endAt,
    allDay,
    startDate,
    startTimeZone,
    endTimeZone,
    timeZone,
  } = event;
  if (allDay === true) {
    const date = typeof startDate === "string" ? startDate : startAt;
    return typeof date === "string"
      ? formatLocalWallTime(date, "UTC", true)?.replace(
          " (all day)",
          ", all day",
        )
      : undefined;
  }
  if (typeof startAt !== "string" || typeof endAt !== "string")
    return undefined;
  const start = Date.parse(startAt);
  const end = Date.parse(endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
    return undefined;

  const zone = resolveEventTimeZone(displayTimeZone, {
    timeZone: typeof timeZone === "string" ? timeZone : undefined,
    startTimeZone:
      typeof startTimeZone === "string" ? startTimeZone : undefined,
    endTimeZone: typeof endTimeZone === "string" ? endTimeZone : undefined,
  });
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone.timeZone,
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      ...options,
    })
      .formatRange(start, end)
      .replace(/\s+/g, " ")
      .replace(/ *,?– */g, "–");
  const range = format({ weekday: "short", month: "short" }).replace(
    /(\b[A-Za-z]{3}), (?=[A-Za-z]{3} \d)/g,
    "$1 ",
  );
  const zoneLabel = zone.source === "utc" ? " UTC" : "";
  return (
    (range.length + zoneLabel.length > MAX_TIMING_LENGTH
      ? format({ month: "numeric", hourCycle: "h23" })
      : range) + zoneLabel
  );
}

export function createdCalendarEventReceipt(
  event: unknown,
  displayTimeZone: string | null = null,
) {
  if (
    !event ||
    typeof event !== "object" ||
    !("id" in event) ||
    typeof event.id !== "string" ||
    !event.id
  ) {
    return undefined;
  }
  const title =
    "title" in event && typeof event.title === "string"
      ? event.title.replace(/\s+/g, " ").trim()
      : "";
  const timing = formatReceiptTiming(event, displayTimeZone);
  const suffix = timing ? ` (${timing})` : "";
  const titleLimit =
    MAX_RECEIPT_LABEL_LENGTH - 'Created ""'.length - suffix.length;
  const shortTitle =
    title.length > titleLimit ? `${title.slice(0, titleLimit - 1)}…` : title;
  const isGoogleSeries =
    event.id.startsWith("gcal_event_") &&
    "recurrence" in event &&
    Array.isArray(event.recurrence) &&
    event.recurrence.length > 0;

  return actionReceipt(
    `Created ${shortTitle ? `"${shortTitle}"` : "event"}${suffix}`,
    {
      action: "manage-event",
      args: {
        operation: "delete",
        eventId: event.id,
        sendUpdates: "none",
        ...(isGoogleSeries ? { recurrenceScope: "all" } : {}),
      },
    },
  );
}
