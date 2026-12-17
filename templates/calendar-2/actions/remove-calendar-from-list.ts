import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { removeCalendarFromList } from "../server/calendar-list-removal-store.js";
import { listCalendars, requireUserEmail } from "../server/calendar-store.js";
import { decodeGoogleCalendarId } from "../server/google-calendar-contract.js";
import { getProviderCalendarCatalog } from "../server/provider-calendar-catalog.js";

/**
 * Which calendar the removal is for, and whether it is the account's primary
 * one, answered without a provider read: the calendar list read that showed the
 * row records the provider calendars (server/provider-calendar-catalog.ts), and
 * this is a local preference, so it must not need the provider to be reachable.
 */
async function resolveCalendarTarget(
  ownerEmail: string,
  calendarId: string,
): Promise<{ calendarId: string; primary: boolean }> {
  const local = await listCalendars(ownerEmail);
  if (local.some(({ id }) => id === calendarId))
    return { calendarId, primary: false };

  if (!decodeGoogleCalendarId(calendarId)) fail("Choose a valid calendar.");
  const catalog = await getProviderCalendarCatalog(ownerEmail);
  const entry = catalog.find(({ calendarId: id }) => id === calendarId);
  if (!entry) fail("Choose a valid calendar.");
  return { calendarId, primary: entry.primary };
}

export default defineAction({
  description:
    "Remove one calendar from the current user's calendar list. The provider keeps the calendar, its events drop out of the list, and the account's primary calendar cannot be removed. Showing the calendar again in the calendar account's settings returns it to the list.",
  schema: z
    .object({
      calendarId: z
        .string()
        .trim()
        .min(1)
        .describe("Required calendar id from list-events"),
    })
    .strict(),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes in-app calendar sidebar settings
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const target = await resolveCalendarTarget(ownerEmail, args.calendarId);
    if (target.primary)
      fail("The primary calendar cannot be removed from the calendar list.");
    // The write answers for itself: it refuses the primary calendar and the last
    // calendar in the list, on the value it is about to store, and its refusal
    // is the action's answer.
    let removedCalendarIds: string[];
    try {
      removedCalendarIds = await removeCalendarFromList(ownerEmail, target);
    } catch (error) {
      fail(
        error instanceof Error && error.message.trim()
          ? error.message
          : "The calendar could not be removed from the list.",
      );
    }
    return { calendarId: target.calendarId, removedCalendarIds };
  },
});
