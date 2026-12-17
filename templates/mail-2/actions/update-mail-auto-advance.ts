import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { saveMailAutoAdvance } from "../server/lib/mail-auto-advance.js";
import { mailAutoAdvanceUpdateSchema } from "../shared/mail-auto-advance.js";

export default defineAction({
  description: "Save the account-scoped Auto Advance preference.",
  schema: mailAutoAdvanceUpdateSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail, autoAdvance }) => {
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
      autoAdvance: await saveMailAutoAdvance(
        ownerEmail,
        accountEmail,
        autoAdvance,
      ),
    };
  },
});
