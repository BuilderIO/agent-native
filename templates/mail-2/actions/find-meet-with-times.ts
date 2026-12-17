import { defineAction, fail } from "@agent-native/core/action";
import { isValidTimezone } from "@agent-native/core/jobs/cron";
import {
  getRequestTimezone,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  CalendarReadError,
  listMailCalendarEvents,
  queryAttendeeBusy,
} from "../server/lib/google-calendar-events.js";
import { readMailPreferences } from "../server/lib/mail-preferences.js";
import {
  computeAvailableSlots,
  workingHoursFromPreferences,
  type FindMeetWithTimesResult,
} from "../shared/calendar-find-time.js";
import { isValidRecipientAddress } from "../shared/mail-recipient.js";

const schema = z.object({
  attendees: z
    .array(
      z.object({
        email: z
          .string()
          .max(320)
          .refine(isValidRecipientAddress, "Enter a valid attendee email."),
      }),
    )
    .min(1)
    .max(100)
    .describe("The Calendar Meet With attendee list to find times for."),
  timeMin: z.string().describe("ISO instant the search window starts."),
  timeMax: z.string().describe("ISO instant the search window ends."),
  meetingDuration: z
    .number()
    .int()
    .min(1)
    .max(600)
    .describe("Meeting length in minutes; candidate slots are this long."),
});

const outputSchema = z.object({
  status: z.enum([
    "ok",
    "not_connected",
    "needs_reauth",
    "partial_grant",
    "unavailable",
  ]),
  slots: z.array(z.object({ start: z.string(), end: z.string() })),
  unavailableAttendees: z.array(z.string()),
});

/**
 * The Calendar Meet With `Find Time` read: the viewer's own busy events plus each attendee's
 * free/busy, reduced to meeting-length slots in working hours.
 */
export default defineAction({
  description:
    "Find meeting slots for the Calendar Meet With attendees: reads the viewer's and the attendees' busy events and returns candidate slots of the requested length inside working hours.",
  schema,
  outputSchema,
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // reads Calendar through the in-app Calendar peer
  run: async ({
    attendees,
    timeMin,
    timeMax,
    meetingDuration,
  }): Promise<FindMeetWithTimesResult> => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to find meeting times.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const viewer = await listMailCalendarEvents(viewerEmail, {
        timeMin,
        timeMax,
      });
      if (viewer.status !== "connected") {
        return {
          status: viewer.status,
          slots: [],
          unavailableAttendees: [],
        };
      }
      const viewerAddress = viewerEmail.trim().toLowerCase();
      const attendeeEmails = [
        ...new Set(
          attendees
            .map((attendee) => attendee.email.trim().toLowerCase())
            .filter((email) => email !== viewerAddress),
        ),
      ];
      const timeZone = getRequestTimezone();
      const busy = viewer.events.map((event) => ({
        start: event.startAt,
        end: event.endAt,
      }));
      let unavailableAttendees: string[] = [];
      if (attendeeEmails.length > 0) {
        const attendeeBusy = await queryAttendeeBusy(viewerEmail, {
          timeMin,
          timeMax,
          attendeeEmails,
        });
        busy.push(...attendeeBusy.busy);
        unavailableAttendees = attendeeBusy.unavailable;
      }
      const workingHours = workingHoursFromPreferences(
        await readMailPreferences(viewerEmail),
      );
      return {
        status: "ok",
        slots: computeAvailableSlots({
          rangeStart: new Date(timeMin),
          rangeEnd: new Date(timeMax),
          meetingDuration,
          busy,
          ...(workingHours ? { workingHours } : {}),
          timeZone:
            timeZone && isValidTimezone(timeZone) ? timeZone : undefined,
        }),
        unavailableAttendees,
      };
    } catch (error) {
      if (error instanceof CalendarReadError) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
        });
      }
      throw error;
    }
  },
});
