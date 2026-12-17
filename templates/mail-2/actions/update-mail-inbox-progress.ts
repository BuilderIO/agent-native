import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { recordMailInboxZeroHit } from "../server/lib/mail-inbox-progress.js";
import { mailInboxProgressInputSchema } from "../shared/mail-inbox-progress-settings.js";

export default defineAction({
  description:
    "Record one Inbox Zero hit for the account. A repeat record in the same week is a no-op.",
  schema: mailInboxProgressInputSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to record Inbox Zero progress.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return {
      accountEmail,
      progress: await recordMailInboxZeroHit(ownerEmail, accountEmail),
    };
  },
});
