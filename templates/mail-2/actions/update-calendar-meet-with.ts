import { defineAction, fail } from "@agent-native/core/action";
import {
  readAppStateForCurrentTab,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { z } from "zod";

import {
  CALENDAR_MEET_WITH_APP_STATE_KEY,
  type CalendarMeetWithSnapshot,
} from "../shared/calendar-meet-with.js";
import { isValidRecipientAddress } from "../shared/mail-recipient.js";

const schema = z.object({
  attendees: z
    .array(
      z.object({
        email: z
          .string()
          .max(320)
          .refine(isValidRecipientAddress, "Enter a valid attendee email."),
      }),
    )
    .max(100)
    .optional()
    .describe("Optional full attendee list for the Calendar Meet With panel."),
  findTime: z
    .object({ meetingDuration: z.number().int().min(1).max(600) })
    .nullable()
    .optional()
    .describe(
      "Find-time duration in minutes to open, or null to cancel find time.",
    ),
});

const outputSchema = z.object({
  attendees: z.array(z.object({ email: z.string() })),
  findTime: z.object({ meetingDuration: z.number().int() }).nullable(),
});

/**
 * Writes the shared Calendar "Meet With" snapshot for the current tab. This is
 * the agent half of the surface the workspace panel reads and writes, so an
 * agent can set attendees or open/cancel find time the same way the panel
 * does.
 */
export default defineAction({
  description:
    "Set the Calendar Meet With sidebar state for the current tab: the attendee list and/or the find-time duration (null cancels find time). Omit a field to leave it unchanged.",
  schema,
  outputSchema,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app Calendar setting
  run: async (args) => {
    if (args.attendees === undefined && args.findTime === undefined) {
      fail("Provide attendees or findTime to update the Meet With state.", {
        errorCode: "invalid_meet_with_update",
      });
    }
    const existing =
      (await readAppStateForCurrentTab(CALENDAR_MEET_WITH_APP_STATE_KEY)) ?? {};
    const current = existing as Partial<CalendarMeetWithSnapshot>;
    const attendees = args.attendees ?? current.attendees ?? [];
    const next: CalendarMeetWithSnapshot = {
      attendees: [...attendees],
      // Find time clears once the last attendee leaves; a partial update must not resurrect it.
      findTime:
        args.findTime !== undefined
          ? args.findTime
          : attendees.length === 0
            ? null
            : (current.findTime ?? null),
    };
    await writeAppStateForCurrentTab(CALENDAR_MEET_WITH_APP_STATE_KEY, {
      attendees: [...next.attendees],
      findTime: next.findTime,
    });
    return next;
  },
});
