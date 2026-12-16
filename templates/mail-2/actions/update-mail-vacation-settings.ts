import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import {
  GmailReadError,
  requireMail2GmailWriteConnection,
} from "../server/lib/gmail-connection.js";
import { writeGmailVacation } from "../server/lib/gmail-vacation.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  mailVacationAccountSchema,
  mailVacationSettingsSchema,
  type MailVacationSettings,
} from "../shared/mail-vacation.js";

export default defineAction({
  description:
    "Turn the account's Out of Office Reply (Gmail vacation responder) on or off and set its message, contacts-only restriction and optional date range.",
  schema: mailVacationSettingsSchema.extend(
    mailVacationAccountSchema.partial().shape,
  ),
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  userTurn: "direct",
  http: { method: "POST" },
  needsApproval: ({ enabled }) => enabled,
  allowPersistentApproval: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({
    accountEmail: requestedAccountEmail,
    ...settings
  }): Promise<MailVacationSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to change Out of Office Reply settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const connection = await requireMail2GmailWriteConnection(
        ownerEmail,
        accountEmail,
      );
      return await writeGmailVacation(connection, settings);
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
