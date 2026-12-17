import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { saveMailAccountPreferences } from "../server/lib/mail-account-preferences.js";
import { mailAccountPreferencesUpdateSchema } from "../shared/mail-account-preferences.js";

export default defineAction({
  description:
    "Set the user's connected-account order and per-account colours for the account switcher.",
  schema: mailAccountPreferencesUpdateSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountOrder, accountColors }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change account preferences.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const patch: {
      accountOrder?: string[];
      accountColors?: Record<string, string>;
    } = {};
    if (accountOrder !== undefined) patch.accountOrder = accountOrder;
    if (accountColors !== undefined) patch.accountColors = accountColors;
    return saveMailAccountPreferences(email, patch);
  },
});
