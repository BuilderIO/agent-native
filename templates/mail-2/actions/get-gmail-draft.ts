import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { getGmailDraft } from "../server/lib/gmail-draft-list.js";

export default defineAction({
  description:
    "Read one saved Gmail draft's recipients, subject and complete body. Use the draftId from list-gmail-drafts as id and keep the same accountEmail. This read neither opens the composer nor edits or sends the draft.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .describe("Connected Gmail account that owns the draft."),
      id: z.string().min(1).max(256).describe("Gmail draft ID to open."),
    })
    .strict(),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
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
  run: async ({ accountEmail, id }, ctx) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to open a Gmail draft.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return await getGmailDraft({
        ownerEmail,
        accountEmail,
        draftId: id,
        includeAttachmentData:
          ctx?.caller === "frontend" || ctx?.caller === "http",
      });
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
