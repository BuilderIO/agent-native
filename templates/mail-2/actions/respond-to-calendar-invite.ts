import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  CalendarRsvpError,
  respondToCalendarInvite,
} from "../server/lib/google-calendar-rsvp.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";

export default defineAction({
  description:
    "Answer a calendar invite for the signed-in user: set their own attendee response (accepted, tentative or declined) on the invite's Google Calendar event, identified by the invite's iCalUID. For a recurring event, scope 'this' answers only the invited occurrence and 'all' answers the whole series. Fails with a typed error code when the calendar is not connected, the event cannot be found, or the user is not an attendee; it never reports success without Google accepting the change.",
  schema: z
    .object({
      accountEmail: z.string().email().optional(),
      uid: z.string().min(1).max(1024),
      response: z.enum(["accepted", "tentative", "declined"]),
      scope: z.enum(["this", "all"]).default("this"),
      occurrenceStart: z.string().datetime({ offset: true }).optional(),
    })
    .strict(),
  outputSchema: z
    .object({
      eventId: z.string(),
      response: z.enum(["accepted", "tentative", "declined"]),
      scope: z.enum(["this", "all"]),
      recurring: z.boolean(),
    })
    .strict(),
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  userTurn: "direct",
  allowPersistentApproval: false,
  needsApproval: () => true,
  http: { method: "POST" },
  run: async (input) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to answer calendar invites.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        input.accountEmail ??
        (await resolveDefaultMailAccount(viewerEmail)).accountEmail;
      return await respondToCalendarInvite(viewerEmail, {
        ...input,
        accountEmail,
      });
    } catch (error) {
      if (!(error instanceof CalendarRsvpError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
