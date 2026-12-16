import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  listMail2GmailConnections,
} from "../server/lib/gmail-connection.js";
import {
  evaluateAiSplitBatch,
  ownsAiSplitAccount,
} from "../server/lib/mail-ai-split.js";
import {
  EvaluateAiSplitInputSchema,
  type EvaluateAiSplitBatchResult,
} from "../shared/mail-ai-split.js";

export default defineAction({
  description:
    "Read persisted matching threads for a configured split from the local mailbox store.",
  readOnly: true,
  schema: EvaluateAiSplitInputSchema,
  http: { method: "POST" },
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({
    accountEmail,
    splitId,
    humanPreview,
    offset,
    batchSize,
  }): Promise<EvaluateAiSplitBatchResult> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to evaluate AI inbox filters.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const connections = await listMail2GmailConnections(ownerEmail);
      if (!ownsAiSplitAccount(connections, ownerEmail, accountEmail)) {
        fail("The selected Gmail connection is not available to this member.", {
          errorCode: "gmail_connection_unavailable",
          statusCode: 403,
        });
      }
      return await evaluateAiSplitBatch({
        ownerEmail,
        accountEmail,
        splitId,
        humanPreview,
        offset,
        batchSize,
      });
    } catch (error) {
      if (error instanceof GmailReadError) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
          ...(error.details ? { details: error.details } : {}),
        });
      }
      throw error;
    }
  },
});
