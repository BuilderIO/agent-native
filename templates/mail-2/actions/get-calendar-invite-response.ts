import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  CalendarRsvpError,
  readCalendarInviteResponse,
} from "../server/lib/google-calendar-rsvp.js";

export default defineAction({
  description:
    "Read the signed-in attendee’s current answer on a Google Calendar invitation.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      uid: z.string().min(1).max(1024),
      occurrenceStart: z.string().datetime({ offset: true }).optional(),
    })
    .strict(),
  outputSchema: z
    .object({
      response: z.enum(["accepted", "tentative", "declined"]).nullable(),
    })
    .strict(),
  uiOnly: true,
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  http: { method: "POST" },
  run: async (input) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail)
      fail("Sign in to read calendar invite responses.", { statusCode: 401 });
    try {
      return {
        response: await readCalendarInviteResponse(viewerEmail, {
          ...input,
          scope: "this",
        }),
      };
    } catch (error) {
      if (!(error instanceof CalendarRsvpError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
