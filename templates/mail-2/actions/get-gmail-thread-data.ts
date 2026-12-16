import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { readGmailThreadData } from "../server/lib/gmail-thread-data.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";

export default defineAction({
  description:
    "Read provider data for the selected Gmail conversation in the active Mail UI. Message content is returned only to that UI, without browser or chat persistence.",
  schema: z.object({
    accountEmail: z.string().email(),
    threadId: z.string().min(1).max(256),
  }),
  http: { method: "POST" },
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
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
      const result = await readGmailThreadData({
        ownerEmail,
        accountEmail,
        threadId,
      });
      // The provider read and grant revalidation may outlive this selection.
      // Release message content only after the last asynchronous boundary.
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
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});
