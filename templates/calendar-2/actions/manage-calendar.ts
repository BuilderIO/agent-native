import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  clearCalendarColorPreference,
  setCalendarColorPreference,
} from "../server/calendar-color-store.js";
import {
  createCalendar,
  requireUserEmail,
  updateCalendar,
} from "../server/calendar-store.js";
import { setCalendarVisibility } from "../server/calendar-visibility-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { updateGoogleCalendarColor } from "../server/google-calendar.js";
import { CALENDAR_COLORS, type CalendarColor } from "../shared/types.js";

const calendarColorSchema = z.enum(CALENDAR_COLORS);

function isGoogleCalendarColorScopeMissing(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === "google_calendar_color_scope_missing"
  );
}

async function applyGoogleCalendarColor(
  ownerEmail: string,
  calendarId: string,
  color: CalendarColor,
) {
  try {
    const colored = await updateGoogleCalendarColor({ calendarId, color });
    await clearCalendarColorPreference(ownerEmail, calendarId);
    return colored;
  } catch (error) {
    if (isGoogleCalendarColorScopeMissing(error)) {
      return setCalendarColorPreference(ownerEmail, calendarId, color);
    }
    throw error;
  }
}

export default defineAction({
  description:
    "Create a local calendar with a name, or update a calendar by id with a name, color, or visibility; Google Calendar entries support visibility and color updates.",
  schema: z
    .discriminatedUnion("operation", [
      z
        .object({
          operation: z.literal("create"),
          name: z
            .string()
            .trim()
            .min(1)
            .describe("Required name for the new local calendar"),
          color: calendarColorSchema
            .optional()
            .describe("Optional accent color for the new local calendar"),
        })
        .strict(),
      z
        .object({
          operation: z.literal("update"),
          calendarId: z
            .string()
            .trim()
            .min(1)
            .describe(
              "Required calendar id from list-events; Google Calendar entries support visibility and color updates",
            ),
          name: z
            .string()
            .trim()
            .min(1)
            .optional()
            .describe("New name for a local calendar"),
          color: calendarColorSchema
            .optional()
            .describe(
              "New accent color; written through to the provider for a Google calendar",
            ),
          visible: z
            .boolean()
            .optional()
            .describe(
              "Whether events are visible in the grid; stored as a preference for the current user",
            ),
        })
        .strict(),
    ])
    .superRefine((args, context) => {
      if (
        args.operation === "update" &&
        args.name === undefined &&
        args.color === undefined &&
        args.visible === undefined
      ) {
        context.addIssue({
          code: "custom",
          path: ["name"],
          message: "Provide a calendar name, color, or visibility to update.",
        });
      }
    }),
  // Edits the user's own calendars, so a granted turn runs them at once.
  userTurn: "direct",
  needsApproval: () => false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  mcpTool: false, // changes in-app calendar list settings
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    if (args.operation === "create") {
      if (!args.name.trim()) fail("A name is required to create a calendar.");
      return createCalendar({
        ownerEmail,
        name: args.name,
        ...(args.color !== undefined ? { color: args.color } : {}),
      });
    }
    if (!args.calendarId.trim()) fail("Choose a calendar to update.");
    if (
      args.name === undefined &&
      args.color === undefined &&
      args.visible === undefined
    ) {
      fail("Provide a calendar name, color, or visibility to update.");
    }
    const isGoogle = args.calendarId.startsWith("gcal_calendar_");
    if (isGoogle && args.name !== undefined) {
      fail(
        "Google Calendar entries support visibility and color updates only.",
      );
    }
    return withCallerOrgContext(ownerEmail, async () => {
      if (args.visible !== undefined) {
        const calendars = await setCalendarVisibility(
          ownerEmail,
          [{ calendarId: args.calendarId, visible: args.visible }],
          !isGoogle && (args.name !== undefined || args.color !== undefined)
            ? {
                calendarId: args.calendarId,
                ...(args.name !== undefined ? { name: args.name } : {}),
                ...(args.color !== undefined ? { color: args.color } : {}),
              }
            : undefined,
        );
        const calendar = calendars.find((item) => item.id === args.calendarId);
        if (!calendar)
          fail("Calendar not found.", {
            errorCode: "calendar_not_found",
            statusCode: 404,
          });
        if (isGoogle && args.color !== undefined) {
          const colored = await applyGoogleCalendarColor(
            ownerEmail,
            args.calendarId,
            args.color,
          );
          return { ...colored, visible: args.visible };
        }
        return {
          ...calendar,
          ...(args.name !== undefined ? { name: args.name } : {}),
          ...(args.color !== undefined ? { color: args.color } : {}),
          visible: args.visible,
        };
      }
      if (isGoogle && args.color !== undefined) {
        return applyGoogleCalendarColor(
          ownerEmail,
          args.calendarId,
          args.color,
        );
      }
      return updateCalendar({
        ownerEmail,
        calendarId: args.calendarId,
        ...(args.name !== undefined ? { name: args.name } : {}),
        ...(args.color !== undefined ? { color: args.color } : {}),
      });
    });
  },
});
