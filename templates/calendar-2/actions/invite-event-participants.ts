import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  calendarWriteUsesDraft,
  stageCalendarDraft,
} from "../server/calendar-agent-drafts.js";
import {
  calendarDraftReviewSummary,
  calendarEventDraftPreview,
} from "../server/calendar-draft-preview.js";
import {
  canonicalEventId,
  requireUserEmail,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { resolveShortEventRef } from "../server/event-short-ref.js";
import { inviteGoogleEventParticipants } from "../server/google-calendar.js";
import { readStoredCalendarEvent } from "../server/stored-calendar-event.js";
import { callerMustAsk } from "../shared/agent-caller.js";

export const inviteParticipantsSchema = z
  .object({
    eventId: z.string().min(1),
    emails: z.array(z.string().trim().email().max(320)).min(1).max(20),
    sendUpdates: z.enum(["all", "externalOnly", "none"]).default("all"),
  })
  .strict();

export default defineAction({
  // Inviting people is one of the three things that must ask first (Steve: send, delete, invite). Without
  // this the agent could invite anyone with no prompt, while mail-2's send and delete already declare it.
  needsApproval: async (args, ctx) => {
    if (
      !callerMustAsk(ctx?.caller) ||
      calendarWriteUsesDraft("invite-event-participants", ctx)
    )
      return false;
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    await canonicalEventId(
      ownerEmail,
      await resolveShortEventRef(ownerEmail, args.eventId),
    );
    return true;
  },
  allowPersistentApproval: false,
  userTurn: "approval",
  mcpTool: true,
  description:
    "Add participants to an invitation that permits guests to invite others. Calendar chat opens a draft so the person can review and approve the invitation.",
  schema: inviteParticipantsSchema,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  run: async (input, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    if (ctx && calendarWriteUsesDraft("invite-event-participants", ctx)) {
      const stored = await readStoredCalendarEvent(ownerEmail, input.eventId);
      const preview = calendarEventDraftPreview(stored, {
        attendees: [
          ...(stored?.attendees ?? []),
          ...input.emails.map((email) => ({ email })),
        ],
      });
      return stageCalendarDraft({
        ownerEmail,
        ctx,
        write: {
          action: "invite-event-participants",
          args: { ...input, eventId: stored!.id },
        },
        preview,
        summary: calendarDraftReviewSummary(
          `Invite ${input.emails.join(", ")}.`,
          input,
        ),
        message: `I drafted the invitations for “${preview.title}.” Say yes or click Save in Calendar to confirm.`,
      });
    }
    return withCallerOrgContext(ownerEmail, async () =>
      inviteGoogleEventParticipants({
        ...input,
        eventId: await canonicalEventId(
          ownerEmail,
          await resolveShortEventRef(ownerEmail, input.eventId),
        ),
      }),
    );
  },
});
