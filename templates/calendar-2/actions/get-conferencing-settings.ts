import { defineAction } from "@agent-native/core/action";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_CONFERENCING_SETTINGS_KEY,
  calendarConferencingSettingsSchema,
  parseCalendarConferencingSettings,
} from "../shared/calendar-conferencing-settings.js";

export default defineAction({
  description:
    "Read the signed-in user's default conferencing provider and saved custom links.",
  schema: z.object({}),
  outputSchema: calendarConferencingSettingsSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // reads an in-app setting
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    return parseCalendarConferencingSettings(
      await getUserSetting(userEmail, CALENDAR_CONFERENCING_SETTINGS_KEY),
    );
  },
});
