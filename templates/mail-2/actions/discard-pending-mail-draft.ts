import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { discardPendingMailDraft } from "../server/lib/gmail-drafts.js";
import { retireAgentDraftSignal } from "../server/lib/mail-draft-navigation.js";

export default defineAction({
  description:
    "Discard the unique draft saved by an interrupted Mail composer request.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      clientCreateId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
      threadId: z.string().min(1).max(256).optional(),
    })
    .strict(),
  outputSchema: z
    .object({
      draftId: z.string().min(1),
      messageId: z.string().min(1),
      outcome: z.enum(["deleted", "not_found"]),
    })
    .strict(),
  http: { method: "POST" },
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  audit: { recordInputs: false },
  run: async ({ accountEmail, clientCreateId, threadId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to discard this draft.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    try {
      const result = await discardPendingMailDraft({
        ownerEmail,
        accountEmail,
        clientCreateId,
        ...(threadId ? { threadId } : {}),
      });
      await retireAgentDraftSignal({ accountEmail, draftId: result.draftId });
      return result;
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
  },
});
