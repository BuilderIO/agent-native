import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailQuickTipsSettings } from "../server/lib/mail-quick-tips-settings.js";

export const GetMailQuickTipsOutputSchema = z
  .object({ enabled: z.boolean() })
  .strict();

export default defineAction({
  description:
    "Read whether the signed-in user's Quick Tips bar is turned on; it defaults to on until the user dismisses it.",
  schema: z.object({}).strict(),
  outputSchema: GetMailQuickTipsOutputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read Quick Tips settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return readMailQuickTipsSettings(email);
  },
});
