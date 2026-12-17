import { defineAction } from "@agent-native/core/action";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_VIEW_SETTINGS_KEY,
  parseCalendarViewSettings,
} from "../shared/calendar-view-settings.js";

export default defineAction({
  description:
    "Read the current user's Calendar view, navigation, time-format, and upcoming-meeting preferences.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // reads an in-app setting
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const settings = await getUserSetting(
      userEmail,
      CALENDAR_VIEW_SETTINGS_KEY,
    );
    return parseCalendarViewSettings(settings);
  },
});
