import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { listBlockFilters } from "../server/lib/gmail-sender-controls.js";
import {
  readStoredBlockedSenders,
  storeBlockedSenders,
} from "../server/lib/mail-blocked-senders.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";

export default defineAction({
  description:
    "List the senders and domains blocked by a Gmail filter on a connected account.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .optional()
        .describe(
          "Connected Gmail account whose blocked senders should be listed. Omit to use the account last used in Mail.",
        ),
    })
    .strict(),
  outputSchema: z.object({ senders: z.array(z.string()) }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  persistInBrowser: false,
  userTurn: "read",
  run: async ({ accountEmail: requestedAccountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to list blocked senders.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const stored = await readStoredBlockedSenders(ownerEmail, accountEmail);
      if (stored) return { senders: stored };
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const seeded = await listBlockFilters(connection);
      return {
        senders: await storeBlockedSenders(
          ownerEmail,
          accountEmail,
          seeded.senders,
        ),
      };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details === undefined ? {} : { details: error.details }),
      });
    }
  },
});
