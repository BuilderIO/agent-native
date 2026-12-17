import { createHash } from "node:crypto";

import { fail } from "@agent-native/core/action";

import {
  CALENDAR_SNAPSHOT_FILE_BYTES,
  CALENDAR_SNAPSHOT_MIME,
  calendarSnapshotForExport,
  calendarSnapshotFileSchema,
  type CalendarSnapshot,
  type CalendarSnapshotBundle,
  type CalendarSnapshotFile,
} from "../shared/calendar-snapshot-export.js";
import {
  CALENDAR_SNAPSHOT_COPY_UID_SUFFIX,
  calendarSnapshotIcsText,
} from "../shared/calendar-snapshot-ics.js";
import type { CalendarEvent } from "../shared/types.js";
import {
  calendarWallTimeAt,
  formatWallDateKey,
} from "../shared/zoned-wall-time.js";

const encoder = new TextEncoder();

function downloadName(title: string, fallback = "Event"): string {
  const clean = title
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "-")
    .replace(/^\.+|[. ]+$/g, "")
    .trim()
    .replace(/\.ics$/i, "");
  let stem = "";
  for (const character of clean) {
    if (encoder.encode(stem + character).byteLength > 116) break;
    stem += character;
  }
  if (!stem || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem))
    stem = fallback;
  return `${stem}.ics`;
}
// The export uses the event's own UID when it has one and a stable caller-scoped copy UID
// otherwise, so re-exporting the same saved event keeps one identity in the reader's calendar.
function snapshotUid(snapshot: CalendarSnapshot, ownerEmail: string): string {
  return (
    snapshot.calendarEventUid ??
    createHash("sha256")
      .update(JSON.stringify([ownerEmail, snapshot.calendarId, snapshot.id]))
      .digest("hex") + CALENDAR_SNAPSHOT_COPY_UID_SUFFIX
  );
}

export function calendarSnapshotFile(
  snapshot: CalendarSnapshot,
  ownerEmail: string,
): CalendarSnapshotFile {
  return calendarSnapshotFileSchema.parse({
    ownerEmail,
    filename: downloadName(snapshot.title),
    contentType: "text/calendar;charset=utf-8",
    content: calendarSnapshotIcsText([snapshot], (value) =>
      snapshotUid(value, ownerEmail),
    ),
    uidSource: snapshot.calendarEventUid ? "original" : "copy",
  });
}

/**
 * One file for the whole selection: a single event keeps that event's name, several events ship as
 * "Events.ics".
 */
export function calendarSnapshotBundleFile(
  snapshots: CalendarSnapshotBundle,
  ownerEmail: string,
): CalendarSnapshotFile {
  const single = snapshots.length === 1 ? snapshots[0] : null;
  return calendarSnapshotFileSchema.parse({
    ownerEmail,
    filename: single ? downloadName(single.title) : "Events.ics",
    contentType: "text/calendar;charset=utf-8",
    content: calendarSnapshotIcsText(snapshots, (value) =>
      snapshotUid(value, ownerEmail),
    ),
    uidSource: snapshots.every((snapshot) => snapshot.calendarEventUid)
      ? "original"
      : "copy",
  });
}

function localAllDayDateKey(value: string, timeZone: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "";
  return timestamp % 86_400_000 === 0
    ? new Date(timestamp).toISOString().slice(0, 10)
    : formatWallDateKey(calendarWallTimeAt(timestamp, timeZone));
}

export function localCalendarExportFile(
  calendarName: string,
  events: CalendarEvent[],
  ownerEmail: string,
  timeZone: string,
): CalendarSnapshotFile {
  const snapshots = events.map((event) => {
    const snapshot = calendarSnapshotForExport(
      event.allDay
        ? {
            ...event,
            startDate:
              event.startDate ?? localAllDayDateKey(event.startAt, timeZone),
            endDate: event.endDate ?? localAllDayDateKey(event.endAt, timeZone),
          }
        : event,
    );
    if (!snapshot) {
      fail("An event in this calendar could not be exported.", {
        errorCode: "calendar_export_event_invalid",
        statusCode: 422,
      });
    }
    return snapshot;
  });
  const content = calendarSnapshotIcsText(snapshots, (event) =>
    snapshotUid(event, ownerEmail),
  );
  if (encoder.encode(content).byteLength > CALENDAR_SNAPSHOT_FILE_BYTES) {
    fail("This calendar is too large to export as one file.", {
      errorCode: "calendar_export_too_large",
      statusCode: 422,
    });
  }
  return calendarSnapshotFileSchema.parse({
    ownerEmail,
    filename: downloadName(calendarName, "Calendar"),
    contentType: CALENDAR_SNAPSHOT_MIME,
    content,
    uidSource: "copy",
  });
}
