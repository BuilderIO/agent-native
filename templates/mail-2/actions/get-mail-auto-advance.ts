import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readMailAutoAdvance } from "../server/lib/mail-auto-advance.js";
import { mailAutoAdvanceInputSchema } from "../shared/mail-auto-advance.js";

export default defineAction({
  description: "Read the account-scoped Auto Advance preference.",
  schema: mailAutoAdvanceInputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to access Mail settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    try {
      await requireMail2GmailReadConnection(ownerEmail, accountEmail);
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
    return {
      accountEmail,
      autoAdvance: await readMailAutoAdvance(ownerEmail, accountEmail),
    };
  },
});
