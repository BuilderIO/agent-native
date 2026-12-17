import { defineAction } from "@agent-native/core/action";
import { getSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  calendarUsernameClaimKey,
  calendarUsernameSchema,
} from "../shared/calendar-username.js";

export default defineAction({
  description:
    "Check whether a Calendar username is free to claim. A username the signed-in user already holds counts as available.",
  schema: z.object({
    username: calendarUsernameSchema.describe(
      "Username to check: 2-32 letters, numbers, '-' or '_', with at least one letter.",
    ),
  }),
  outputSchema: z.object({ available: z.boolean() }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // in-app settings helper for username checks
  run: async ({ username }, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail).trim().toLowerCase();
    const claim = await getSetting(calendarUsernameClaimKey(username));
    return { available: !claim || claim.email === userEmail };
  },
});
