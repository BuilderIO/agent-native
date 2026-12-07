import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  NAV_PREFERENCES_KEY,
  navPreferencesSchema,
  parseStoredNavPreferences,
  withDismissedInviteOrg,
} from "../shared/nav-preferences.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Hide the Add members to your team card in the sidebar for one organization. The dismissal belongs to the current user only.",
  schema: z.object({ orgId: z.string().min(1) }),
  outputSchema: navPreferencesSchema,
  http: { method: "PUT" },
  mcpTool: false,
  run: async ({ orgId }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change your sidebar preferences.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    let next = parseStoredNavPreferences(null);
    await mutateUserSetting(email, NAV_PREFERENCES_KEY, (current) => {
      next = withDismissedInviteOrg(parseStoredNavPreferences(current), orgId);
      return next;
    });
    return next;
  },
});
