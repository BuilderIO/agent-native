import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  CalendarReadError,
  listMailCalendarEvents,
} from "../server/lib/google-calendar-events.js";
import { CalendarEventsInputSchema } from "../shared/mail-calendar-events.js";

export default defineAction({
  description:
    "List the signed-in user's Google Calendar events that overlap a time window (at most 8 days), from their connected Google Calendars through the Google Calendar connection granted to Mail. Returns status not_connected or needs_reauth, never an empty list, when the calendar is not readable.",
  schema: CalendarEventsInputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  userTurn: "read",
  mcpTool: false, // reads Calendar through the in-app Calendar peer
  run: async ({
    timeMin,
    timeMax,
    includeDeclined,
    includeSecondaryCalendars,
  }) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to view calendar events.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return await listMailCalendarEvents(viewerEmail, {
        timeMin,
        timeMax,
        includeDeclined: includeDeclined === true,
        includeSecondaryCalendars: includeSecondaryCalendars !== false,
      });
    } catch (error) {
      if (!(error instanceof CalendarReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
