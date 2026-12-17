import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readMailMotionSettings } from "../server/lib/mail-motion-settings.js";
import { mailMotionInputSchema } from "../shared/mail-motion-settings.js";

export default defineAction({
  description: "Read the account-scoped Inbox Zero motion preference.",
  schema: mailMotionInputSchema,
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
      reduceMotion: await readMailMotionSettings(ownerEmail, accountEmail),
    };
  },
});
