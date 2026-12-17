import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import {
  formatLocalWallTime,
  resolveDisplayTimeZone,
} from "../server/display-time-zone.js";
import { getGoogleMeetingAvailability } from "../server/google-calendar.js";

const MAX_RANGE_MS = 31 * 24 * 60 * 60 * 1000;
const errors = defineActionErrors("invalid_range");

export default defineAction({
  description:
    "Check a selected time for a writable Google Calendar and its meeting participants, returning free, busy, or unknown for each calendar.",
  schema: z
    .object({
      calendarId: z
        .string()
        .min(1)
        .describe("Writable Google Calendar id used for the query."),
      participants: z
        .array(z.string().email())
        .max(49)
        .describe(
          "Participant email addresses whose calendar availability should be checked.",
        ),
      from: z
        .string()
        .datetime({ offset: true })
        .describe("Inclusive ISO start timestamp for the time to check."),
      to: z
        .string()
        .datetime({ offset: true })
        .describe(
          "Exclusive ISO end timestamp for the time to check, at most 31 days after the start.",
        ),
    })
    .refine((args) => Date.parse(args.from) < Date.parse(args.to), {
      message: "The range must end after it starts.",
      path: ["to"],
    })
    .refine(
      (args) => Date.parse(args.to) - Date.parse(args.from) <= MAX_RANGE_MS,
      { message: "The range can be at most 31 days.", path: ["to"] },
    ),
  errors,
  readOnly: true,
  userTurn: "read",
  mcpTool: true,
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const fromMs = Date.parse(args.from);
    const toMs = Date.parse(args.to);
    if (toMs <= fromMs) {
      return errors.fail("`to` must be after `from`.", "invalid_range", {
        statusCode: 400,
      });
    }
    if (toMs - fromMs > MAX_RANGE_MS) {
      return errors.fail(
        "The range can span at most 31 days.",
        "invalid_range",
        {
          statusCode: 400,
        },
      );
    }
    const result = await withCallerOrgContext(ownerEmail, () =>
      getGoogleMeetingAvailability(args),
    );
    const displayTimeZone = await resolveDisplayTimeZone(ownerEmail);
    if (!displayTimeZone) return result;
    const fromLocal = formatLocalWallTime(args.from, displayTimeZone);
    const toLocal = formatLocalWallTime(args.to, displayTimeZone);
    // The checked window in the user's wall clock, so the answer can be quoted without offset arithmetic.
    return {
      ...result,
      displayTimeZone,
      ...(fromLocal ? { fromLocal } : {}),
      ...(toLocal ? { toLocal } : {}),
    };
  },
});
