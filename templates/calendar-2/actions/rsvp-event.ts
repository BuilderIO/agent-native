import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { calendarWriteUsesDraft } from "../server/calendar-agent-drafts.js";
import { calendarRsvpReview } from "../server/calendar-draft-preview.js";
import {
  canonicalEventId,
  requireUserEmail,
} from "../server/calendar-store.js";
import {
  formatLocalWallTime,
  resolveDisplayTimeZone,
  resolveEventTimeZone,
} from "../server/display-time-zone.js";
import { resolveShortEventRef } from "../server/event-short-ref.js";
import { manageEventReviewGate } from "../server/own-event-write-review.js";
import { readStoredCalendarEvent } from "../server/stored-calendar-event.js";
import { callerMustAsk } from "../shared/agent-caller.js";
import manageEvent from "./manage-event.js";

const response = z
  .enum(["accepted", "declined", "tentative"])
  .describe(
    'The answer to the invitation: "accepted" (Yes), "declined" (No), or "tentative" (Maybe).',
  );

export default defineAction({
  description:
    "Answer a Google Calendar invitation for the signed-in user as accepted, declined, or tentative, optionally with a response note. Calendar chat opens a draft for the person to confirm. Use this when the person asks to accept, decline, or maybe an invitation; do not replace the guest list.",
  schema: z
    .object({
      eventId: z
        .string()
        .min(1)
        .describe(
          "Google Calendar event id from list-events, search-events, or view-screen.selectedEvent.id.",
        ),
      response,
      note: z
        .string()
        .max(1024)
        .optional()
        .describe(
          "Optional note to include with the response. Omit when the person gave no note.",
        ),
      responseScope: z
        .enum(["single", "all"])
        .optional()
        .describe(
          'How far the answer reaches on a recurring invitation: "single" answers only this occurrence; "all" answers the whole series. Omit for this occurrence.',
        ),
    })
    .strict(),
  outputSchema: z.record(z.string(), z.unknown()),
  userTurn: "direct",
  allowPersistentApproval: false,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: true,
  },
  approvalLabel: () => "Respond to this calendar invitation?",
  approvalNotice: async (args, ctx) => {
    const owner = requireUserEmail(ctx.userEmail);
    const [stored, displayZone] = await Promise.all([
      readStoredCalendarEvent(owner, args.eventId),
      resolveDisplayTimeZone(owner),
    ]);
    if (!stored) {
      fail("Could not read this calendar invitation.", {
        errorCode: "calendar_approval_notice_unavailable",
        statusCode: 400,
      });
    }
    const title = stored.title.trim() || "Calendar event";
    const time = formatLocalWallTime(
      stored.startAt,
      resolveEventTimeZone(displayZone, stored).timeZone,
      stored.allDay,
    );
    const isSeries =
      args.responseScope === "all" ||
      (stored.recurrence?.length && !stored.recurringEventId);
    const scope = isSeries
      ? " Applies to all events in the series."
      : stored.recurringEventId
        ? " This event only."
        : "";
    const note = args.note ? ` Response note: ${args.note}` : "";
    return `${calendarRsvpReview(args.response, title, time)}${scope}${note}`;
  },
  needsApproval: async (args, ctx) => {
    if (
      !callerMustAsk(ctx?.caller) ||
      calendarWriteUsesDraft("manage-event", ctx)
    )
      return false;
    const owner = requireUserEmail(ctx?.userEmail);
    const eventId = await canonicalEventId(
      owner,
      await resolveShortEventRef(owner, args.eventId),
    );
    return manageEventReviewGate(
      {
        operation: "update",
        eventId,
        selfResponseStatus: args.response,
        ...(args.responseScope !== undefined
          ? { responseScope: args.responseScope }
          : {}),
      },
      ctx,
    );
  },
  audit: {
    target: (args) => ({ type: "calendar_event", id: args.eventId }),
    summary: (args) =>
      `rsvp ${args.response} to calendar event ${args.eventId}`,
  },
  run: async (args, ctx) =>
    manageEvent.run(
      {
        operation: "update",
        eventId: args.eventId,
        selfResponseStatus: args.response,
        ...(args.note !== undefined ? { selfResponseComment: args.note } : {}),
        ...(args.responseScope !== undefined
          ? { responseScope: args.responseScope }
          : {}),
      },
      ctx,
    ),
});
