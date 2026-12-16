import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailForwardAttachments } from "../server/lib/gmail-forward-attachments.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";

export default defineAction({
  description:
    "Read every attachment of a Gmail message so it can be forwarded. List a conversation's attachments with read-mail-thread and pass the message id and thread id it returns. Returns each file's name, MIME type and base64 data.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      messageId: z.string().min(1).max(256),
      threadId: z.string().min(1).max(256),
    })
    .strict(),
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, messageId, threadId }, ctx) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to forward a message.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const fromFrontend = (ctx?.caller ?? "frontend") === "frontend";
    const assertSelectedThread = async () => {
      if (!fromFrontend) return;
      const [navigation, selection] = await Promise.all([
        readAppStateForCurrentTab("navigation"),
        readAppStateForCurrentTab("mail-selection"),
      ]);
      if (
        !navigationAllowsMailRead(navigation) ||
        selection?.selectedThreadId !== threadId
      )
        fail("Select this conversation before forwarding its attachments.", {
          errorCode: "mail_thread_not_selected",
          statusCode: 409,
        });
    };
    await assertSelectedThread();
    try {
      const attachments = await getGmailForwardAttachments({
        ownerEmail,
        accountEmail,
        messageId,
        threadId,
      });
      await assertSelectedThread();
      return { attachments };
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
