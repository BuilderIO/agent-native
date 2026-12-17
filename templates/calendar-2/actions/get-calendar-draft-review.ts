import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { readCalendarDraftReview } from "../server/calendar-agent-drafts.js";
import { requireUserEmail } from "../server/calendar-store.js";

export default defineAction({
  description:
    "Read the staged Calendar operations and editor preview for this chat's review.",
  schema: z
    .object({
      reviewId: z.string().uuid(),
      threadId: z.string().min(1).max(512),
    })
    .strict(),
  outputSchema: z
    .object({
      reviewId: z.string().uuid(),
      threadId: z.string(),
      draft: z.object({
        title: z.string().optional(),
        startAt: z.string(),
        endAt: z.string(),
        allDay: z.boolean().optional(),
        attendees: z.array(z.string()).optional(),
        location: z.string().optional(),
        description: z.string().optional(),
        calendarId: z.string().optional(),
      }),
      summary: z.string(),
      operations: z.array(
        z.object({
          action: z.enum([
            "create-event",
            "manage-event",
            "invite-event-participants",
          ]),
          args: z.unknown(),
        }),
      ),
    })
    .nullable(),
  http: { method: "GET" },
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  toolCallable: false,
  persistInBrowser: false,
  run: (review, ctx) =>
    readCalendarDraftReview(requireUserEmail(ctx?.userEmail), review),
});
