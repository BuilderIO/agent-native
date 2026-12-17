import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { saveMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import {
  mailAutoLabelSettingsUpdateSchema,
  type MailAutoLabelSettings,
} from "../shared/mail-auto-label-settings.js";

export default defineAction({
  description:
    "Save account-scoped Auto Label display/use capabilities and explicit Gmail providerId mappings for a connected account.",
  schema: mailAutoLabelSettingsUpdateSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail, config }): Promise<MailAutoLabelSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Auto Labels settings.", {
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
      ...(await saveMailAutoLabelSettings(ownerEmail, accountEmail, config)),
    };
  },
});
