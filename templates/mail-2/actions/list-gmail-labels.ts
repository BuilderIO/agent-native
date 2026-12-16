import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { listGmailLabels } from "../server/lib/gmail-labels.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";

export const ListGmailLabelsInputSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Connected Gmail account whose labels should be listed. Omit to use the account last used in Mail.",
      ),
  })
  .strict();

export default defineAction({
  description:
    "List the system and user labels from a connected Gmail account. Returns each label's immutable ID, display name, and optional type.",
  schema: ListGmailLabelsInputSchema,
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
      fail("Sign in to list Gmail labels.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      return await listGmailLabels({ ownerEmail, accountEmail });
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
