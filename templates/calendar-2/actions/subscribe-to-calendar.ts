import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { subscribeToGoogleCalendar } from "../server/google-calendar.js";

export default defineAction({
  description:
    "Add an accessible shared Google Calendar to the signed-in user's Google calendar list.",
  schema: z
    .object({
      connectionId: z.string().trim().min(1).max(1024),
      calendarEmail: z.string().trim().max(254).email(),
    })
    .strict(),
  outputSchema: z.object({ name: z.string(), alreadySubscribed: z.boolean() }),
  http: { method: "POST" },
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(ownerEmail, () =>
      subscribeToGoogleCalendar({ ...args, ownerEmail }),
    );
  },
});
