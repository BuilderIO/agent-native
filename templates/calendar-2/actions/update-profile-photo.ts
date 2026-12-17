import { defineAction } from "@agent-native/core/action";
import { deleteUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import {
  CALENDAR_PROFILE_PHOTO_KEY,
  profilePhotoUrlSchema,
} from "../shared/profile-photo.js";

export default defineAction({
  description:
    "Set the current user's Calendar profile photo to an already-uploaded image URL, or pass null to remove it.",
  schema: z.object({ url: profilePhotoUrlSchema.nullable() }),
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app profile setting
  run: async ({ url }, ctx) => {
    const userEmail = requireUserEmail(ctx?.userEmail);
    if (url === null) {
      await deleteUserSetting(userEmail, CALENDAR_PROFILE_PHOTO_KEY);
    } else {
      await putUserSetting(userEmail, CALENDAR_PROFILE_PHOTO_KEY, { url });
    }
    return { url };
  },
});
