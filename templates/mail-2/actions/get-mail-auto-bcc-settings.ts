import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readMailAutoBcc } from "../server/lib/mail-auto-bcc.js";
import {
  mailAutoBccInputSchema,
  mailAutoBccSettingsSchema,
  type MailAutoBccSettings,
} from "../shared/mail-auto-bcc.js";

export default defineAction({
  description:
    "Read the signed-in user's account-scoped Auto Bcc addresses and exclusions.",
  schema: mailAutoBccInputSchema,
  outputSchema: mailAutoBccSettingsSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async ({ accountEmail }): Promise<MailAutoBccSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Auto Bcc settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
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
      ...(await readMailAutoBcc(ownerEmail, accountEmail)),
    };
  },
});
