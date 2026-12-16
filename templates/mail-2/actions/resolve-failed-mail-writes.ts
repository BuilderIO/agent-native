import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { resolveFailedGmailOutboxWrites } from "../server/lib/gmail-outbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Retry or dismiss the failed Gmail changes (not sends) for the selected connected account. UI-only.",
  schema: z
    .object({
      accountEmail: z.string().email(),
      mode: z.enum(["retry", "dismiss"]),
    })
    .strict(),
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  audit: { recordInputs: false },
  run: async ({ accountEmail, mode }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to resolve failed Gmail changes.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      return await resolveFailedGmailOutboxWrites({
        ownerEmail,
        accountEmail,
        mode,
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
