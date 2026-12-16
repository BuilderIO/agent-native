import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { readGmailVacation } from "../server/lib/gmail-vacation.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  mailVacationAccountSchema,
  type MailVacationSettings,
} from "../shared/mail-vacation.js";

export default defineAction({
  description:
    "Read the account's Out of Office Reply (Gmail vacation responder): enabled, message, contacts-only and date range.",
  schema: mailVacationAccountSchema.partial(),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  userTurn: "read",
  persistInBrowser: false,
  run: async ({
    accountEmail: requestedAccountEmail,
  }): Promise<MailVacationSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Out of Office Reply settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      return await readGmailVacation(connection);
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error.details === undefined ? {} : { details: error.details }),
      });
    }
  },
});
