import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { listScheduledGmailSendsPage } from "../server/lib/gmail-scheduled-send.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "List the Gmail sends the user has scheduled and that are still pending (id, draftId, subject, recipients, sendAt, status). A status of failed carries an errorCode; unschedule it with cancel-scheduled-gmail-send.",
  schema: z
    .object({
      accountEmail: z
        .string()
        .email()
        .optional()
        .describe("Only list sends scheduled from this connected account."),
      cursor: z
        .string()
        .optional()
        .describe(
          "nextCursor from the previous page; omit for the first page.",
        ),
    })
    .strict(),
  outputSchema: z.object({
    items: z.array(
      z.object({
        id: z.string(),
        accountEmail: z.string(),
        draftId: z.string(),
        subject: z.string(),
        recipients: z.array(z.string()),
        sendAt: z.string(),
        status: z.enum(["queued", "processing", "failed"]),
        errorCode: z.string().optional(),
      }),
    ),
    nextCursor: z.string().nullable(),
  }),
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail, cursor }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view scheduled sends.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    return listScheduledGmailSendsPage({
      ownerEmail,
      ...(accountEmail ? { accountEmail } : {}),
      ...(cursor ? { cursor } : {}),
    });
  },
});
