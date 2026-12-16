import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { cancelScheduledGmailSend } from "../server/lib/gmail-scheduled-send.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Unschedule a scheduled Gmail send by its scheduled send id (from schedule-gmail-send or list-scheduled-gmail-sends). The message is not sent and stays in Gmail Drafts under the returned draftId.",
  schema: z.object({ id: z.string().min(1).max(256) }).strict(),
  outputSchema: z.object({
    id: z.string(),
    draftId: z.string(),
    accountEmail: z.string(),
  }),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ id }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to unschedule a send.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      return await cancelScheduledGmailSend({ ownerEmail, id });
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
