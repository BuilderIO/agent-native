import { defineAction } from "@agent-native/core/action";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_USERNAME_KEY,
  suggestCalendarUsername,
} from "../shared/calendar-username.js";

export default defineAction({
  description:
    "Read the signed-in user's Calendar username (part of their scheduling links). Returns the saved username, or a suggestion from their email when none is saved yet.",
  schema: z.object({}),
  outputSchema: z.object({
    username: z.string(),
    saved: z.boolean(),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // reads an in-app profile setting
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const stored = await getUserSetting(userEmail, CALENDAR_USERNAME_KEY);
    const username =
      typeof stored?.username === "string" ? stored.username : "";
    return username
      ? { username, saved: true }
      : { username: suggestCalendarUsername(userEmail), saved: false };
  },
});
