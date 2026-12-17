import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { saveMailAutoBcc } from "../server/lib/mail-auto-bcc.js";
import {
  mailAutoBccSettingsSchema,
  mailAutoBccUpdateSchema,
  type MailAutoBccSettings,
} from "../shared/mail-auto-bcc.js";

export default defineAction({
  description:
    "Save the signed-in user's account-scoped Auto Bcc addresses and exclusions.",
  schema: mailAutoBccUpdateSchema,
  outputSchema: mailAutoBccSettingsSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail, config }): Promise<MailAutoBccSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Auto Bcc settings.", {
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
      ...(await saveMailAutoBcc(ownerEmail, accountEmail, config)),
    };
  },
});
