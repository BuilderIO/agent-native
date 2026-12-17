import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  listCalendarEventBlockRules,
  requireUserEmail,
} from "../server/calendar-store.js";

export default defineAction({
  description:
    "List the current user's calendar-pair event blocking rules: each source calendar mirrored onto a destination calendar, with whether details are copied.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: true,
  run: async (_args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return { rules: await listCalendarEventBlockRules({ ownerEmail }) };
  },
});
