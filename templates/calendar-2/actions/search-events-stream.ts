import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  normalizeTimestamp,
  requireUserEmail,
  searchCalendarStream,
} from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";

export default defineAction({
  description: "Read one directional page of calendar search results.",
  schema: z.object({
    query: z
      .string()
      .regex(/\S/, { error: "Invalid input" })
      .max(500, { error: "Search text is too long" }),
    direction: z.enum(["forward", "reverse"]),
    anchor: z.string(),
    until: z.string(),
    cursors: z
      .array(
        z.object({
          calendarId: z.string().min(1),
          pageToken: z.string().min(1).max(4096),
        }),
      )
      .max(2000)
      .optional(),
  }),
  http: { method: "POST" },
  readOnly: true,
  mcpTool: false, // streaming endpoint for the in-app search screen
  run: async (args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    const anchor = normalizeTimestamp(args.anchor, "anchor");
    const until = normalizeTimestamp(args.until, "until");
    if (Date.parse(until) <= Date.parse(anchor))
      fail("The end of the search range must be after its start.", {
        errorCode: "calendar_input_invalid",
        statusCode: 400,
      });
    return withCallerOrgContext(ownerEmail, () =>
      searchCalendarStream({
        ownerEmail,
        query: args.query,
        direction: args.direction,
        anchor,
        until,
        ...(args.cursors !== undefined ? { cursors: args.cursors } : {}),
      }),
    );
  },
});
