import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { localCalendarExportFile } from "../server/calendar-snapshot-file.js";
import {
  readLocalCalendarForExport,
  requireUserEmail,
} from "../server/calendar-store.js";
import { calendarSnapshotFileSchema } from "../shared/calendar-snapshot-export.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

const maxEvents = 1_000;

export default defineAction({
  description:
    "Export all events from one of the signed-in user's local calendars as an ICS file.",
  schema: z
    .object({
      calendarId: z
        .string()
        .trim()
        .min(1)
        .max(1024)
        .describe("Local calendar ID from list-exportable-calendars."),
      timeZone: z
        .string()
        .max(100)
        .refine(isKnownTimeZone)
        .default("UTC")
        .describe(
          "Browser time zone for legacy all-day dates; defaults to UTC.",
        ),
    })
    .strict(),
  outputSchema: z
    .object({ file: calendarSnapshotFileSchema.nullable() })
    .strict(),
  http: { method: "POST" },
  readOnly: true,
  mcpTool: false,
  run: async ({ calendarId, timeZone }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const { calendar, events } = await readLocalCalendarForExport(
      ownerEmail,
      calendarId,
      maxEvents + 1,
    );
    if (events.length > maxEvents) {
      fail("This calendar is too large to export as one file.", {
        errorCode: "calendar_export_too_large",
        statusCode: 422,
      });
    }
    return {
      file: events.length
        ? localCalendarExportFile(
            calendar.name,
            events,
            ownerEmail.trim().toLowerCase(),
            timeZone,
          )
        : null,
    };
  },
});
