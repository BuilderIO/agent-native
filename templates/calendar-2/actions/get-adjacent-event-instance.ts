import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  canonicalEventId,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  getGoogleAdjacentInstance,
  getGoogleCalendarEvent,
} from "../server/google-calendar.js";
import { visibleEventOrNull } from "../shared/event-status.js";

export default defineAction({
  description:
    "Find the occurrence before or after a connected Google Calendar occurrence in its series; null at either end of the series or for a one-time event.",
  schema: z.object({
    eventId: z.string().min(1).describe("Calendar event id from list-events."),
    direction: z.enum(["before", "after"]),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async ({ eventId, direction }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(ownerEmail, async () => {
      const adjacent = await getGoogleAdjacentInstance({
        eventId: await canonicalEventId(ownerEmail, eventId),
        direction,
      });
      if (!adjacent) return { event: null };
      // A deleted occurrence in the series is still readable as a cancellation. The series arrows
      // already treat a null here as "that occurrence was deleted", so hand them the null rather
      // than stepping onto a record the calendar has dropped.
      const event = await getGoogleCalendarEvent({ eventId: adjacent.eventId });
      return { event: visibleEventOrNull(event) };
    });
  },
});
