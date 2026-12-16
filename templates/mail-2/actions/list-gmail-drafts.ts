import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { listGmailDrafts } from "../server/lib/gmail-draft-list.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";

export default defineAction({
  description:
    "List saved Gmail draft metadata. To find a draft by subject, pass a Gmail query such as subject:\"Project update\" without reading the open composer. Match the subject in the result and pass its draftId and accountEmail to get-gmail-draft for the complete body. When continuing a search, pass the same query with the next page token. For a new compose, email, or heads-up request, use navigate ({ compose: 'new', to, subject, body }) instead of reusing a draft.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .optional()
        .describe(
          "Connected Gmail account that owns the drafts. Omit to use the account last used in Mail.",
        ),
      pageToken: z
        .string()
        .min(1)
        .max(6000)
        .optional()
        .describe("Gmail page token from the previous drafts page."),
      query: z
        .string()
        .trim()
        .min(1)
        .max(1024)
        .optional()
        .describe('Gmail draft search, for example subject:"Project update".'),
    })
    .strict(),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ accountEmail: requestedAccountEmail, pageToken, query }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view Gmail drafts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const page = await listGmailDrafts({
        ownerEmail,
        accountEmail,
        ...(pageToken !== undefined ? { pageToken } : {}),
        ...(query !== undefined ? { query } : {}),
      });
      return { ...page, accountEmail };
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
