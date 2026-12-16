import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError, getGmailThread } from "../server/lib/gmail-inbox.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Read the selected Gmail conversation through the authorized connection after an explicit open. The action requires the active Mail view and selected thread; message bodies return to the active UI only and are not stored server-side or exposed to AgentKit or MCP.",
  schema: z.object({
    accountEmail: z.string().email(),
    threadId: z.string().min(1).max(256),
  }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, threadId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view this conversation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    const [navigation, selection] = await Promise.all([
      readAppStateForCurrentTab("navigation"),
      readAppStateForCurrentTab("mail-selection"),
    ]);
    if (
      !navigationAllowsMailRead(navigation) ||
      selection?.selectedThreadId !== threadId
    ) {
      fail("Select this conversation before viewing its messages.", {
        errorCode: "mail_thread_not_selected",
        statusCode: 409,
      });
    }

    try {
      await ensureMail2Database();
      const result = await getGmailThread({
        ownerEmail,
        accountEmail,
        threadId,
      });
      const [currentNavigation, currentSelection] = await Promise.all([
        readAppStateForCurrentTab("navigation"),
        readAppStateForCurrentTab("mail-selection"),
      ]);
      if (
        !navigationAllowsMailRead(currentNavigation) ||
        currentSelection?.selectedThreadId !== threadId
      ) {
        fail("Select this conversation before viewing its messages.", {
          errorCode: "mail_thread_not_selected",
          statusCode: 409,
        });
      }
      return result;
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details ? { details: error.details } : {}),
      });
    }
  },
});
