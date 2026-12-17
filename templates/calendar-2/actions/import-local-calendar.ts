import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  parseCalendarImport,
  type CalendarImportEvent,
} from "../server/calendar-import.js";
import {
  importLocalCalendarEvents,
  requireUserEmail,
} from "../server/calendar-store.js";
import { CALENDAR_IMPORT_MAX_BYTES } from "../shared/calendar-import.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

export default defineAction({
  description:
    "Import standalone events from one ICS or Google Calendar CSV file into a signed-in user's local calendar.",
  schema: z
    .object({
      calendarId: z
        .string()
        .trim()
        .min(1)
        .max(1024)
        .describe("Destination local calendar ID."),
      format: z.enum(["ics", "csv"]).describe("Calendar file format."),
      text: z
        .string()
        .min(1)
        .max(CALENDAR_IMPORT_MAX_BYTES)
        .describe("UTF-8 text of the selected calendar file."),
      timeZone: z
        .string()
        .max(100)
        .refine(isKnownTimeZone)
        .describe("Browser time zone for CSV and floating iCalendar times."),
    })
    .strict(),
  outputSchema: z
    .object({
      imported: z.number().int().nonnegative(),
      skipped: z.number().int().nonnegative(),
    })
    .strict(),
  http: { method: "POST" },
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  maxBodyBytes: 6 * CALENDAR_IMPORT_MAX_BYTES + 2048,
  run: async ({ calendarId, format, text, timeZone }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    let events: CalendarImportEvent[];
    try {
      events = parseCalendarImport(text, format, timeZone);
    } catch (error) {
      fail(
        error instanceof Error
          ? error.message
          : "Could not read the calendar file.",
        {
          errorCode: "calendar_import_invalid_file",
          statusCode: 422,
        },
      );
    }
    if (events.length === 0) {
      fail("The file has no events to import.", {
        errorCode: "calendar_import_empty_file",
        statusCode: 422,
      });
    }
    return importLocalCalendarEvents(ownerEmail, calendarId, events);
  },
});
