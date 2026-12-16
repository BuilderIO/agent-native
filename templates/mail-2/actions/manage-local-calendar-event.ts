import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import {
  getRequestTimezone,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  createLocalCalendarEvent,
  deleteLocalCalendarEvent,
  LocalCalendarEventConflictError,
  LocalCalendarEventRecurrenceError,
  LOCAL_CALENDAR_EVENT_ID,
  localCalendarRecurrenceSchema,
  updateLocalCalendarEvent,
  updateLocalCalendarEventThisAndFollowing,
} from "../server/lib/local-calendar-events.js";

const schema = z.object({
  operation: z
    .enum(["create", "update", "delete"])
    .describe(
      'Operation: "create", "update", or "delete" a local calendar event.',
    ),
  id: z
    .string()
    .regex(LOCAL_CALENDAR_EVENT_ID)
    .optional()
    .describe(
      'Local event ID, starting with "local-cal-"; required for update and delete.',
    ),
  title: z
    .string()
    .trim()
    .min(1)
    .max(250)
    .optional()
    .describe("Event title; required when creating, optional when updating."),
  startAt: z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe("Event start as an ISO 8601 date-time with a timezone offset."),
  endAt: z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe("Event end as an ISO 8601 date-time after startAt."),
  description: z
    .string()
    .max(10_000)
    .optional()
    .describe("Optional event notes; set an empty string to clear on update."),
  location: z
    .string()
    .max(1_000)
    .optional()
    .describe("Optional location; set an empty string to clear on update."),
  attendees: z
    .array(z.string().email())
    .max(100)
    .optional()
    .describe(
      "Optional attendee email addresses; set an empty array to clear.",
    ),
  recurrence: localCalendarRecurrenceSchema
    .nullable()
    .optional()
    .describe(
      "Optional repeat settings stored with this local event; this does not schedule an event with a provider.",
    ),
  recurrenceScope: z
    .enum(["all", "thisAndFollowing"])
    .optional()
    .describe(
      'How a recurring event update applies: "all" (default) edits the whole series; "thisAndFollowing" keeps earlier occurrences and moves this occurrence and every later one to an edited remainder, which requires occurrenceStartAt.',
    ),
  occurrenceStartAt: z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe(
      'The start instant of the occurrence being edited; required when recurrenceScope is "thisAndFollowing".',
    ),
});

export default defineAction({
  description:
    "Create, update, or delete fictional local calendar events stored in this user's app state. This action never reads or writes Google Calendar or any other provider.",
  schema,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  run: async (args) => {
    if (!getRequestUserEmail()) {
      fail("Sign in to manage local calendar events.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    const timeZone = getRequestTimezone();
    const operation = args.operation;
    if (!args.id && operation !== "create") {
      fail(`An id is required for ${operation}.`, {
        errorCode: "calendar_event_id_required",
        statusCode: 400,
      });
    }

    try {
      if (operation === "create") {
        if (!args.title || !args.startAt || !args.endAt) {
          fail("Creating a local event requires title, startAt, and endAt.", {
            errorCode: "calendar_event_fields_required",
            statusCode: 400,
          });
        }
        const event = await createLocalCalendarEvent(
          {
            title: args.title,
            startAt: args.startAt,
            endAt: args.endAt,
            ...(args.description !== undefined
              ? { description: args.description }
              : {}),
            ...(args.location !== undefined ? { location: args.location } : {}),
            ...(args.attendees !== undefined
              ? { attendees: args.attendees }
              : {}),
            ...(args.recurrence !== undefined
              ? { recurrence: args.recurrence }
              : {}),
            ...(timeZone ? { timeZone } : {}),
          },
          args.id,
        );
        const _receipt: WriteReceipt = {
          changed: true,
          verified: true,
          summary: "Created a local calendar event.",
          subject: event.id,
        };
        return {
          event,
          message:
            "Local calendar event saved; it was not added to Google Calendar.",
          _receipt,
        };
      }

      if (operation === "update") {
        const hasPatch =
          args.title !== undefined ||
          args.startAt !== undefined ||
          args.endAt !== undefined ||
          args.description !== undefined ||
          args.location !== undefined ||
          args.attendees !== undefined ||
          args.recurrence !== undefined;
        if (!hasPatch) {
          fail("Update requires at least one event field.", {
            errorCode: "calendar_event_update_empty",
            statusCode: 400,
          });
        }
        const patch = {
          ...(args.title !== undefined ? { title: args.title } : {}),
          ...(args.startAt !== undefined ? { startAt: args.startAt } : {}),
          ...(args.endAt !== undefined ? { endAt: args.endAt } : {}),
          ...(args.description !== undefined
            ? { description: args.description }
            : {}),
          ...(args.location !== undefined ? { location: args.location } : {}),
          ...(args.attendees !== undefined
            ? { attendees: args.attendees }
            : {}),
          ...(args.recurrence !== undefined
            ? { recurrence: args.recurrence }
            : {}),
        };
        if (args.recurrenceScope === "thisAndFollowing") {
          if (!args.occurrenceStartAt) {
            fail(
              'occurrenceStartAt is required when recurrenceScope is "thisAndFollowing".',
              {
                errorCode: "calendar_event_occurrence_required",
                statusCode: 400,
              },
            );
          }
          const result = await updateLocalCalendarEventThisAndFollowing(
            args.id!,
            args.occurrenceStartAt!,
            patch,
            timeZone,
          );
          if (!result) {
            fail("Local calendar event was not found.", {
              errorCode: "calendar_event_not_found",
              statusCode: 404,
            });
          }
          const _receipt: WriteReceipt = {
            changed: true,
            verified: true,
            summary: result.remainder
              ? "Moved the local calendar event from this occurrence onward."
              : "Updated the whole local calendar event series.",
            subject: result.series.id,
          };
          return {
            event: result.series,
            remainder: result.remainder,
            message: result.remainder
              ? "Earlier occurrences kept their old time; this occurrence and later ones were moved. Nothing was sent to a provider."
              : "Local calendar event series updated; it was not sent to a provider.",
            _receipt,
          };
        }
        const event = await updateLocalCalendarEvent(args.id!, patch);
        if (!event) {
          fail("Local calendar event was not found.", {
            errorCode: "calendar_event_not_found",
            statusCode: 404,
          });
        }
        const _receipt: WriteReceipt = {
          changed: true,
          verified: true,
          summary: "Updated the local calendar event.",
          subject: event.id,
        };
        return {
          event,
          message:
            "Local calendar event updated; it was not sent to a provider.",
          _receipt,
        };
      }

      const deleted = await deleteLocalCalendarEvent(args.id!);
      if (!deleted) {
        fail("Local calendar event was not found.", {
          errorCode: "calendar_event_not_found",
          statusCode: 404,
        });
      }
      const _receipt: WriteReceipt = {
        changed: true,
        verified: true,
        summary: "Deleted the local calendar event.",
        subject: args.id!,
      };
      return { id: args.id, deleted: true, _receipt };
    } catch (error) {
      if (error instanceof LocalCalendarEventRecurrenceError) {
        fail(error.message, {
          errorCode:
            error.code === "missing_recurrence"
              ? "calendar_event_not_recurring"
              : "calendar_event_occurrence_not_found",
          statusCode: 400,
        });
      }
      if (error instanceof LocalCalendarEventConflictError) {
        fail(error.message, {
          errorCode:
            error.code === "id_conflict"
              ? "calendar_event_id_conflict"
              : "calendar_event_concurrent_update",
          statusCode: error.code === "id_conflict" ? 409 : 503,
        });
      }
      if (error instanceof z.ZodError) {
        const invalidDateOrder = error.issues.some(
          (issue) => issue.code === "custom" && issue.path.length === 0,
        );
        const invalidDateRange = error.issues.some((issue) =>
          ["startAt", "endAt", "recurrenceAnchorStartAt"].includes(
            String(issue.path[0]),
          ),
        );
        const message = invalidDateOrder
          ? "Event end must be after its start."
          : invalidDateRange
            ? "The event date is outside the supported range. Choose a date between years 0000 and 9999."
            : "The event details are invalid. Check the dates and repeat settings, then try again.";
        fail(message, {
          errorCode: "invalid_local_calendar_event",
          statusCode: 400,
        });
      }
      throw error;
    }
  },
});
