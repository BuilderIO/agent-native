import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailAccountPreferences } from "../server/lib/mail-account-preferences.js";

export default defineAction({
  description:
    "Read the user's connected-account order and per-account colours for the account switcher.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read account preferences.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return readMailAccountPreferences(email);
  },
});
