import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailOutboxStatus } from "../server/lib/gmail-outbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Read queued Gmail operation statuses for the selected connected account; returns status metadata only and is UI-only.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .describe(
          "Connected Gmail account email that owns the queued operations.",
        ),
      clientMutationIds: z
        .array(z.string().uuid())
        .min(1)
        .max(100)
        .describe("Client mutation UUIDs whose persisted status to read."),
      // A conversation whose writes never land has to be diagnosable from outside: the pending rows
      // themselves are what say which one is blocking the ordered claim. Metadata only, never content.
      recentPendingLimit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe(
          "Also return the newest pending operations for this account, metadata only.",
        ),
    })
    .strict(),
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  run: async ({ accountEmail, clientMutationIds, recentPendingLimit }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to check Gmail operation status.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      return await getGmailOutboxStatus({
        ownerEmail,
        accountEmail,
        ...(recentPendingLimit !== undefined ? { recentPendingLimit } : {}),
        clientMutationIds,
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
