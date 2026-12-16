import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { enqueueGmailOutbox } from "../server/lib/gmail-outbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { GmailOutboxOperationSchema } from "../shared/gmail-outbox.js";

export const EnqueueGmailOutboxInputSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .describe("Connected Gmail account email to queue the operation for."),
    clientMutationId: z
      .string()
      .uuid()
      .describe("Stable UUID used to deduplicate this client operation."),
    expectedConnectionId: z
      .string()
      .trim()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "Observed connection ID; reject if the selected account has changed connections.",
      ),
    operation: GmailOutboxOperationSchema.describe(
      "Archive, unread, star, label, snooze, or send operation.",
    ),
  })
  .strict();

export default defineAction({
  description:
    "Queue a Gmail operation for the selected connected account. A send is represented by a body-free marker; the UI keeps its send payload locally and supplies it transiently when flushing. This action is UI-only.",
  schema: EnqueueGmailOutboxInputSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  run: async ({
    accountEmail,
    clientMutationId,
    operation,
    expectedConnectionId,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to queue a Gmail operation.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      // Storing the change needs no Gmail call. The client applies it
      // optimistically with a pending flag and flushes it; the retry sweep
      // takes anything the client leaves behind.
      return await enqueueGmailOutbox({
        ownerEmail,
        accountEmail,
        clientMutationId,
        ...(expectedConnectionId ? { expectedConnectionId } : {}),
        operation,
      });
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
