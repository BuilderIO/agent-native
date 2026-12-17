import { defineAction } from "@agent-native/core/action";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_PROFILE_PHOTO_KEY,
  parseProfilePhotoUrl,
} from "../shared/profile-photo.js";

export default defineAction({
  description:
    "Read the current user's Calendar profile photo URL, or null when none is set.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // reads an in-app profile setting
  run: async (_args, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    const stored = await getUserSetting(userEmail, CALENDAR_PROFILE_PHOTO_KEY);
    return { url: parseProfilePhotoUrl(stored) };
  },
});
