import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { consumeCalendarDrafts } from "../server/calendar-agent-drafts.js";
import { requireUserEmail } from "../server/calendar-store.js";
import createEvent, { createEventSchema } from "./create-event.js";
import inviteParticipants, {
  inviteParticipantsSchema,
} from "./invite-event-participants.js";
import manageEvent, { manageEventSchema } from "./manage-event.js";

export default defineAction({
  description:
    "Apply the existing Calendar drafts when this turn is the person's direct yes. Call with no arguments. The server verifies the reply and uses the original draft values.",
  schema: z
    .object({
      reviewId: z.string().uuid().optional(),
      threadId: z.string().min(1).max(512).optional(),
      discard: z.boolean().optional(),
    })
    .strict(),
  outputSchema: z.record(z.string(), z.unknown()),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  mcpTool: false,
  requiresSignedInBrowser: true,
  toolCallable: false,
  run: async (input, ctx) => {
    if (!ctx) {
      fail("Open Calendar to confirm this draft.", {
        errorCode: "calendar_draft_confirmation_required",
        statusCode: 403,
      });
    }
    const ownerEmail = requireUserEmail(ctx.userEmail);
    return consumeCalendarDrafts(ownerEmail, ctx, input, async (write) => {
      switch (write.action) {
        case "create-event":
          return createEvent.run(createEventSchema.parse(write.args), ctx);
        case "manage-event":
          return manageEvent.run(manageEventSchema.parse(write.args), ctx);
        case "invite-event-participants":
          return inviteParticipants.run(
            inviteParticipantsSchema.parse(write.args),
            ctx,
          );
      }
    });
  },
});
