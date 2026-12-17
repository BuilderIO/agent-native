import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { readMailInboxProgress } from "../server/lib/mail-inbox-progress.js";
import { mailInboxProgressInputSchema } from "../shared/mail-inbox-progress-settings.js";

export default defineAction({
  description: "Read the account's Inbox Zero progress record.",
  schema: mailInboxProgressInputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Inbox Zero progress.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return {
      accountEmail,
      progress: await readMailInboxProgress(ownerEmail, accountEmail),
    };
  },
});
