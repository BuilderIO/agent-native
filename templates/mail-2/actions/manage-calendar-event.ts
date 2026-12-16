import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  CalendarReadError,
  writeMailCalendarEvent,
} from "../server/lib/google-calendar-events.js";

const schema = z
  .object({
    operation: z
      .enum(["update", "delete"])
      .describe('Operation: "update" or "delete" a Google Calendar event.'),
    id: z
      .string()
      .min(3)
      .describe(
        "Event id as returned by list-calendar-events (`<account email>:<provider id>`).",
      ),
    title: z.string().trim().min(1).max(250).optional(),
    startAt: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("New start as an ISO 8601 date-time; send with endAt."),
    endAt: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("New end as an ISO 8601 date-time after startAt."),
  })
  .strict();

const writeReceiptSchema = z.object({
  changed: z.boolean(),
  verified: z.union([z.boolean(), z.literal("unverified")]),
  summary: z.string(),
  subject: z.string().optional(),
});

export default defineAction({
  description:
    "Edit the title or time of, or delete, an event the signed-in user organizes on their primary Google Calendar, through the Google Calendar connection granted to Mail. Guests are not notified. Fails with calendar_write_needs_reauth when the connection lacks permission to change events.",
  schema,
  outputSchema: z
    .object({
      id: z.string(),
      operation: z.enum(["update", "delete"]),
      _receipt: writeReceiptSchema,
    })
    .strict(),
  agentTool: true,
  userTurn: "approval",
  requiresUserTurn: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async (args) => {
    const viewerEmail = getRequestUserEmail();
    if (!viewerEmail) {
      fail("Sign in to change calendar events.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (args.operation === "update") {
      const hasTime = args.startAt !== undefined || args.endAt !== undefined;
      if (hasTime) {
        if (
          !args.startAt ||
          !args.endAt ||
          Date.parse(args.endAt) <= Date.parse(args.startAt)
        ) {
          fail("A new time needs a start and an end after it.", {
            errorCode: "calendar_event_time_invalid",
            statusCode: 400,
          });
        }
      }
      if (args.title === undefined && !hasTime) {
        fail("Update requires a title or a time.", {
          errorCode: "calendar_event_update_empty",
          statusCode: 400,
        });
      }
    }
    try {
      await writeMailCalendarEvent(viewerEmail, {
        eventId: args.id,
        operation: args.operation,
        ...(args.title !== undefined ? { title: args.title } : {}),
        ...(args.startAt !== undefined ? { startAt: args.startAt } : {}),
        ...(args.endAt !== undefined ? { endAt: args.endAt } : {}),
      });
    } catch (error) {
      if (!(error instanceof CalendarReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
    const _receipt: WriteReceipt = {
      changed: true,
      verified: true,
      summary:
        args.operation === "delete"
          ? "Deleted a Google Calendar event."
          : "Updated a Google Calendar event.",
      subject: args.id,
    };
    return { id: args.id, operation: args.operation, _receipt };
  },
});
