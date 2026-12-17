import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  canonicalEventId,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { getGoogleEventSeries } from "../server/google-calendar.js";

export default defineAction({
  description:
    "Read the recurrence rule of a connected Google Calendar series, given the series or any of its occurrences; recurrence is null for a one-time event. startAt is the series' first start when readable. exceptions lists occurrences the rule no longer describes: status cancelled (that date was removed) or confirmed with the moved startAt; exceptionsTruncated means the list is incomplete. Set includeOccurrences when asked for actual dates. It returns the provider’s actual non-cancelled starts, including moves. If occurrencesTruncated is true, the dates are incomplete.",
  schema: z.object({
    eventId: z.string().min(1).describe("Calendar event id from list-events."),
    includeOccurrences: z
      .boolean()
      .optional()
      .describe(
        "Return actual, non-cancelled occurrence starts alongside the recurrence rule.",
      ),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async ({ eventId, includeOccurrences }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(ownerEmail, async () =>
      getGoogleEventSeries({
        eventId: await canonicalEventId(ownerEmail, eventId),
        ...(includeOccurrences ? { includeOccurrences } : {}),
      }),
    );
  },
});
