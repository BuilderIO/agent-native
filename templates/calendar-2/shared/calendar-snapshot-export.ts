import { z } from "zod";

import {
  calendarSnapshotIcsText,
  calendarSnapshotUidForSize,
} from "./calendar-snapshot-ics.js";
import type { CalendarEvent } from "./types.js";

export const CALENDAR_SNAPSHOT_INPUT_BYTES = 128 * 1024;
// A request-size bound, not the export guarantee: the file a selection produces
// is measured against CALENDAR_SNAPSHOT_FILE_BYTES before it is offered, because
// escaping and folding make the file larger than the payload it came from.
export const CALENDAR_SNAPSHOT_BUNDLE_BYTES = 512 * 1024;
export const CALENDAR_SNAPSHOT_BUNDLE_EVENTS = 50;
export const CALENDAR_SNAPSHOT_FILE_BYTES = 256 * 1024;
export const CALENDAR_SNAPSHOT_MIME = "text/calendar;charset=utf-8";
const encoder = new TextEncoder();
const validText = (value: string) =>
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) &&
  [...value].every((character) => {
    const point = character.codePointAt(0);
    return point === undefined || point < 0xd800 || point > 0xdfff;
  });
const text = (max: number) =>
  z.string().max(max).refine(validText, "Unsupported text encoding.");
const identity = text(1024)
  .min(1)
  .refine((value) => value.trim() === value && !/[\r\n]/.test(value));
const date = z.iso.date();
const instant = z.iso.datetime({ offset: true }).refine((value) => {
  const parsed = new Date(value);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.getUTCMilliseconds() === 0 &&
    /^\d{4}-/.test(parsed.toISOString())
  );
}, "Use an exact timestamp with whole-second precision.");

const snapshotFields = z
  .object({
    id: identity
      .refine((value) => !value.startsWith("__"), "Choose a saved event.")
      .describe(
        "Saved event identifier; internal draft identifiers are unsupported.",
      ),
    calendarId: identity.describe(
      "The snapshot's calendar identifier; no calendar lookup is performed.",
    ),
    title: text(1024).describe(
      "Saved title, or an empty string for an untitled event.",
    ),
    location: text(8192).describe("Saved location, or an empty string."),
    description: text(32768).describe(
      "Saved plain text or HTML description; exported as plain text.",
    ),
    startAt: instant.describe(
      "Saved start instant with an explicit UTC offset and whole-second precision.",
    ),
    endAt: instant.describe(
      "Saved end instant, later than startAt, with an explicit UTC offset.",
    ),
    calendarEventUid: identity
      .nullable()
      .optional()
      .describe(
        "Original iCalendar UID when known; absent/null produces a stable caller-scoped copy UID.",
      ),
    eventType: z
      .literal("default")
      .optional()
      .describe("Only ordinary default events are supported."),
    recurrence: z
      .array(z.string())
      .max(0)
      .optional()
      .describe("Must be absent or empty; recurring masters are unsupported."),
    recurringEventId: z
      .never()
      .optional()
      .describe("Must be absent; recurring occurrences are unsupported."),
    endTimeUnspecified: z
      .literal(false)
      .optional()
      .describe("Must be absent or false; an explicit end is required."),
    accessRole: z
      .enum(["owner", "writer", "reader"])
      .optional()
      .describe(
        "Readable event access, when known; free/busy-only records are unsupported.",
      ),
    status: z
      .enum(["confirmed", "tentative"])
      .optional()
      .describe("Optional saved status; cancelled records are unsupported."),
    transparency: z
      .enum(["opaque", "transparent"])
      .optional()
      .describe("Optional saved busy/free status."),
    visibility: z
      .enum(["default", "public", "private", "confidential"])
      .optional()
      .describe("Optional saved event visibility."),
  })
  .strict();
export const calendarSnapshotSchema = z
  .discriminatedUnion("allDay", [
    snapshotFields.extend({
      allDay: z
        .literal(true)
        .describe(
          "An all-day snapshot with canonical inclusive/exclusive dates.",
        ),
      startDate: date.describe("Inclusive start date as YYYY-MM-DD."),
      endDate: date.describe("Exclusive end date as YYYY-MM-DD."),
    }),
    snapshotFields.extend({
      allDay: z
        .literal(false)
        .describe("A timed snapshot with absolute start/end instants."),
      startDate: z.never().optional(),
      endDate: z.never().optional(),
    }),
  ])
  .superRefine((snapshot, ctx) => {
    if (Date.parse(snapshot.endAt) <= Date.parse(snapshot.startAt))
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "The event must end after it starts.",
      });
    if (snapshot.allDay && snapshot.endDate <= snapshot.startDate)
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "The exclusive end date must follow the start date.",
      });
    if (
      encoder.encode(JSON.stringify(snapshot)).byteLength >
      CALENDAR_SNAPSHOT_INPUT_BYTES
    )
      ctx.addIssue({
        code: "custom",
        message: "The event snapshot is too large.",
      });
  });
export type CalendarSnapshot = z.infer<typeof calendarSnapshotSchema>;

export const calendarSnapshotBundleSchema = z
  .array(calendarSnapshotSchema)
  .min(1)
  .max(CALENDAR_SNAPSHOT_BUNDLE_EVENTS)
  .refine(
    (snapshots) =>
      encoder.encode(JSON.stringify(snapshots)).byteLength <=
      CALENDAR_SNAPSHOT_BUNDLE_BYTES,
    "The event selection is too large to export.",
  );
export type CalendarSnapshotBundle = z.infer<
  typeof calendarSnapshotBundleSchema
>;

export const calendarSnapshotFileSchema = z
  .object({
    ownerEmail: z.string().min(1).max(320),
    filename: z
      .string()
      .min(5)
      .max(160)
      .endsWith(".ics")
      .refine(
        (value) =>
          !/[<>:"/\\|?*\u0000-\u001f\u007f]/.test(value) &&
          !value.startsWith(".") &&
          encoder.encode(value).byteLength <= 120,
      ),
    contentType: z.literal(CALENDAR_SNAPSHOT_MIME),
    content: z
      .string()
      .startsWith("BEGIN:VCALENDAR\r\n")
      .endsWith("END:VCALENDAR\r\n")
      .refine(
        (value) =>
          encoder.encode(value).byteLength <= CALENDAR_SNAPSHOT_FILE_BYTES,
      ),
    uidSource: z.enum(["original", "copy"]),
  })
  .strict();
export type CalendarSnapshotFile = z.infer<typeof calendarSnapshotFileSchema>;

const fileBytes = (snapshots: readonly CalendarSnapshot[]): number =>
  encoder.encode(calendarSnapshotIcsText(snapshots, calendarSnapshotUidForSize))
    .byteLength;

/** Whether the file this selection produces stays within the served cap. */
const fitsOneFile = (snapshots: readonly CalendarSnapshot[]): boolean =>
  fileBytes(snapshots) <= CALENDAR_SNAPSHOT_FILE_BYTES;

export function calendarSnapshotForExport(
  event: CalendarEvent,
): CalendarSnapshot | null {
  const result = calendarSnapshotSchema.safeParse({
    id: event.id,
    calendarId: event.calendarId,
    title: event.titleMissing ? "" : event.title,
    location: event.location,
    description: event.description,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    startDate: event.startDate,
    endDate: event.endDate,
    calendarEventUid: event.calendarEventUid,
    eventType: event.eventType,
    recurrence: event.recurrence,
    recurringEventId: event.recurringEventId,
    endTimeUnspecified: event.endTimeUnspecified,
    accessRole: event.accessRole,
    status: event.status,
    transparency: event.transparency,
    visibility: event.visibility,
  });
  return result.success && fitsOneFile([result.data]) ? result.data : null;
}

/**
 * Maps the current selection to the snapshots one export request carries.
 * Returns null when the selection cannot be exported as a whole: an empty
 * selection, more events than a file may hold, an event type the file cannot
 * describe, a file larger than the served cap, or a UID that would appear twice
 * (a selection is a set, and one file must never repeat a UID). The UID check
 * is on the UID the file would emit, not the saved event's row id, so two saved
 * events that share an iCal UID are refused instead of producing an invalid
 * calendar.
 */
export function calendarSnapshotsForExport(
  events: readonly CalendarEvent[],
): CalendarSnapshotBundle | null {
  if (events.length === 0 || events.length > CALENDAR_SNAPSHOT_BUNDLE_EVENTS)
    return null;
  const seen = new Set<string>();
  const snapshots: CalendarSnapshot[] = [];
  for (const event of events) {
    // The file keeps the event's own UID when it has one and a per-event copy
    // UID otherwise, so that is the identity a repeat has to be measured on.
    const uid = event.calendarEventUid
      ? `uid:${event.calendarEventUid}`
      : `id:${event.id}`;
    if (seen.has(uid)) return null;
    seen.add(uid);
    const snapshot = calendarSnapshotForExport(event);
    if (!snapshot) return null;
    snapshots.push(snapshot);
  }
  const bundle = calendarSnapshotBundleSchema.safeParse(snapshots);
  return bundle.success && fitsOneFile(bundle.data) ? bundle.data : null;
}
