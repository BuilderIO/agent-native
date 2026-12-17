import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  canonicalEventId,
  createCalendarEventBlock,
  getCalendarEvent,
  removeCalendarEventBlock,
  requireUserEmail,
  reconcileCalendarEventBlockRule,
  unblockCalendarEventBlockRule,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { getGoogleCalendarEvent } from "../server/google-calendar.js";
import { manageEventBlockReviewGate } from "../server/own-event-write-review.js";

/**
 * The calendar a named event belongs to. A calendar-pair rule is named by one
 * of its source events, so the pair's source calendar is resolved from that
 * event rather than taking a second argument that could disagree with it.
 */
async function resolveSourceCalendarId(input: {
  ownerEmail: string;
  eventId: string;
}): Promise<string> {
  const event = input.eventId.startsWith("gcal_event_")
    ? await getGoogleCalendarEvent({ eventId: input.eventId })
    : await getCalendarEvent({
        ownerEmail: input.ownerEmail,
        eventId: input.eventId,
      });
  if (!event) {
    fail("The source event could not be found.", {
      errorCode: "calendar_event_not_found",
      statusCode: 404,
    });
  }
  if (event.status === "cancelled") {
    fail("A cancelled event cannot be blocked.", {
      errorCode: "calendar_input_invalid",
      statusCode: 400,
    });
  }
  return event.calendarId;
}

const schema = z
  .object({
    operation: z
      .enum(["block", "remove"])
      .describe(
        'Operation: "block" or "remove" one event on a destination calendar.',
      ),
    eventId: z
      .string()
      .min(1)
      .optional()
      .describe(
        'Source event id from list-events. Required unless scope is "all-events" and sourceCalendarId names the source calendar.',
      ),
    sourceCalendarId: z
      .string()
      .min(1)
      .optional()
      .describe(
        'Source calendar id for a calendar-pair rule; only valid with scope "all-events".',
      ),
    destinationCalendarId: z
      .string()
      .min(1)
      .describe(
        "Destination calendar id; local calendars must be writable by the signed-in user, and Google calendars require confirmed write access from the connected account.",
      ),
    scope: z
      .enum(["this-event", "all-events"])
      .describe(
        'Block scope: "this-event" blocks one event. "all-events" mirrors every event on the source event\'s calendar onto the destination calendar as a calendar-pair rule.',
      ),
    details: z
      .enum(["include-details", "busy-only"])
      .optional()
      .describe(
        'For a new block, choose "include-details" to copy title, location, and description, or "busy-only" to copy only the time range. Required when operation is "block".',
      ),
  })
  .superRefine((args, context) => {
    if (args.scope === "this-event" && !args.eventId) {
      context.addIssue({
        code: "custom",
        path: ["eventId"],
        message: "Name the event to block.",
      });
    }
    if (args.scope === "this-event" && args.sourceCalendarId) {
      context.addIssue({
        code: "custom",
        path: ["sourceCalendarId"],
        message: "A source calendar is only used by an all-events rule.",
      });
    }
    if (
      args.scope === "all-events" &&
      !args.eventId &&
      !args.sourceCalendarId
    ) {
      context.addIssue({
        code: "custom",
        path: ["sourceCalendarId"],
        message: "Name the source calendar or one of its events.",
      });
    }
    if (args.operation === "block" && !args.details) {
      context.addIssue({
        code: "custom",
        path: ["details"],
        message: "Choose whether the block includes event details.",
      });
    }
    if (args.operation === "remove" && args.details !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["details"],
        message: "Details are only used when creating a block.",
      });
    }
  });

export default defineAction({
  description:
    'Create or remove an event block on a writable local calendar or a Google calendar where the connected account has confirmed write access. scope "this-event" blocks the named event; scope "all-events" mirrors every event on the source event\'s calendar onto the destination as a calendar-pair rule and removes it again on "remove". Choose details "include-details" or "busy-only".',
  schema,
  userTurn: "direct",
  allowPersistentApproval: false,
  mcpTool: true,
  needsApproval: (_args, ctx) => manageEventBlockReviewGate(ctx),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(ownerEmail, async () => {
      if (args.scope === "all-events") {
        // The pair's source calendar is named directly, or is the one the named
        // event belongs to.
        const source =
          args.sourceCalendarId ??
          (await resolveSourceCalendarId({
            ownerEmail,
            eventId: await canonicalEventId(ownerEmail, args.eventId!),
          }));
        if (args.operation === "remove") {
          return unblockCalendarEventBlockRule({
            ownerEmail,
            sourceCalendarId: source,
            destinationCalendarId: args.destinationCalendarId,
          });
        }
        return reconcileCalendarEventBlockRule({
          ownerEmail,
          sourceCalendarId: source,
          destinationCalendarId: args.destinationCalendarId,
          details: args.details!,
        });
      }
      const eventId = await canonicalEventId(ownerEmail, args.eventId!);
      if (args.operation === "block") {
        return createCalendarEventBlock({
          ownerEmail,
          eventId,
          destinationCalendarId: args.destinationCalendarId,
          details: args.details!,
        });
      }
      return removeCalendarEventBlock({
        ownerEmail,
        eventId,
        destinationCalendarId: args.destinationCalendarId,
      });
    });
  },
});
