import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  createSampleCalendar,
  requireUserEmail,
} from "../server/calendar-store.js";
import { isKnownTimeZone } from "../shared/zoned-wall-time.js";

export default defineAction({
  description:
    "Agent-only: no browser control. Add fictional sample calendars and events only when the user has no calendars and no connected calendar provider; requires anchorDate (YYYY-MM-DD) and timeZone (IANA) from view-screen. This never overwrites existing calendar data. An account with a connected provider is a real account, so it is refused (created false, refused connected-account) rather than seeded: fictional calendars and events must never mix into a reader's own calendars. Agent and QA use only: the app has no control for it, and its empty state does not offer it.",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // QA and demo sample calendar seeding stays in-app
  schema: z.object({
    anchorDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe(
        "Required YYYY-MM-DD date from view-screen to anchor the fictional sample events",
      ),
    timeZone: z
      .string()
      .min(1)
      .refine(isKnownTimeZone, {
        message: 'Unknown time zone; use an IANA name like "America/New_York".',
      })
      .describe(
        "Required browser IANA time zone from view-screen, such as America/Los_Angeles",
      ),
  }),
  run: async (args, ctx) =>
    createSampleCalendar({
      ownerEmail: requireUserEmail(ctx?.userEmail),
      anchorDate: args.anchorDate,
      timeZone: args.timeZone,
    }),
});
