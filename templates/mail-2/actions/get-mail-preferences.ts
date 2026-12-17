import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailPreferences } from "../server/lib/mail-preferences.js";

export default defineAction({
  description:
    "Read the signed-in user's account-level Mail settings, such as Week starts on, Send and Done, and the reminder defaults.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ preferences: z.record(z.string(), z.unknown()) }),
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read Mail settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { preferences: await readMailPreferences(email) };
  },
});
