import { defineAction, fail } from "@agent-native/core/action";
import {
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { z } from "zod";

import {
  CALENDAR_VISIBILITY_APP_STATE_KEY,
  EMPTY_CALENDAR_VISIBILITY,
  sanitizeCalendarVisibility,
  toggleHiddenCalendar,
} from "../shared/calendar-visibility.js";

const schema = z.object({
  hiddenCalendarIds: z
    .array(z.string().max(320))
    .max(500)
    .optional()
    .describe(
      "Full list of hidden calendar ids. Replaces the saved list when provided.",
    ),
  calendarId: z
    .string()
    .max(320)
    .optional()
    .describe(
      "A single calendar id to toggle: hidden becomes visible and visible becomes hidden.",
    ),
});

const outputSchema = z.object({
  hiddenCalendarIds: z.array(z.string()),
});

export default defineAction({
  description:
    "Change which calendars are hidden in the Calendar rail. Pass hiddenCalendarIds to replace the list, or calendarId to toggle one calendar. The result is the saved hidden calendar id list.",
  schema,
  outputSchema,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async (args) => {
    if (args.hiddenCalendarIds === undefined && args.calendarId === undefined) {
      fail(
        "Provide hiddenCalendarIds or calendarId to change calendar visibility.",
        {
          errorCode: "invalid_calendar_visibility_update",
        },
      );
    }
    const current =
      args.hiddenCalendarIds === undefined
        ? sanitizeCalendarVisibility(
            await readAppState(CALENDAR_VISIBILITY_APP_STATE_KEY),
          )
        : EMPTY_CALENDAR_VISIBILITY;
    const next = args.calendarId
      ? toggleHiddenCalendar(current, args.calendarId)
      : sanitizeCalendarVisibility({
          hiddenCalendarIds: args.hiddenCalendarIds ?? [],
        });
    await writeAppState(CALENDAR_VISIBILITY_APP_STATE_KEY, {
      hiddenCalendarIds: [...next.hiddenCalendarIds],
    });
    return next;
  },
});
