import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { saveMailMotionSettings } from "../server/lib/mail-motion-settings.js";
import { mailMotionUpdateSchema } from "../shared/mail-motion-settings.js";

export default defineAction({
  description: "Save the account-scoped Inbox Zero motion preference.",
  schema: mailMotionUpdateSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ accountEmail, reduceMotion }) => {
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
      reduceMotion: await saveMailMotionSettings(
        ownerEmail,
        accountEmail,
        reduceMotion,
      ),
    };
  },
});
