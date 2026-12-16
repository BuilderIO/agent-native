import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { flushGmailOutbox } from "../server/lib/gmail-outbox.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { FlushGmailOutboxSchema } from "../shared/gmail-outbox.js";

export default defineAction({
  description:
    "Process due Gmail operations for the selected connected account; requires the explicit Gmail modify grant and is UI-only. Send payloads arrive transiently from the browser and are not retained server-side.",
  schema: FlushGmailOutboxSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  audit: { recordInputs: false },
  run: async ({
    accountEmail,
    clientMutationIds,
    clientSendMutationIds,
    clientSendOperations,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to process Gmail operations.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      return await flushGmailOutbox({
        ownerEmail,
        accountEmail,
        ...(clientMutationIds !== undefined ? { clientMutationIds } : {}),
        ...(clientSendMutationIds !== undefined
          ? { clientSendMutationIds }
          : {}),
        ...(clientSendOperations !== undefined ? { clientSendOperations } : {}),
      });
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
  },
});
