import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  NAV_PREFERENCES_KEY,
  navPreferencesSchema,
  parseStoredNavPreferences,
} from "../shared/nav-preferences.js";

export default defineAction({
  description:
    "Read the current user's Design sidebar preferences: the organizations where they dismissed the invite-members card.",
  schema: z.object({}),
  outputSchema: navPreferencesSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      throw Object.assign(new Error("Not authenticated"), { statusCode: 401 });
    }
    return parseStoredNavPreferences(
      await getUserSetting(email, NAV_PREFERENCES_KEY),
    );
  },
});
