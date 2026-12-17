import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  listExportableLocalCalendars,
  requireUserEmail,
} from "../server/calendar-store.js";

export default defineAction({
  description:
    "List the signed-in user's local calendars available for ICS export.",
  schema: z.object({}).strict(),
  outputSchema: z.object({
    calendars: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  run: async (_, ctx) => ({
    calendars: await listExportableLocalCalendars(
      requireUserEmail(ctx?.userEmail),
    ),
  }),
});
