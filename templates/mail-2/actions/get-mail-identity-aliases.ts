import { defineAction, fail } from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { listGmailSendAsForConnection } from "../server/lib/gmail-send-as.js";
import { navigationAllowsMailRead } from "../server/lib/mail-selection-guard.js";
import {
  InvalidMailIdentityAliasesError,
  parseMailIdentityAliases,
} from "../shared/mail-identity.js";

export default defineAction({
  description:
    "Read the signed-in account's sendable Mail identities for contact selection and for choosing the From identity when composing, replying or saving a draft. Pass the returned alias exactly as navigate { compose: 'new', from } or manage-gmail-draft { from }.",
  schema: z.object({ accountEmail: z.string().email() }),
  http: { method: "POST" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to view account identities.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const navigation = await readAppStateForCurrentTab("navigation");
    if (!navigationAllowsMailRead(navigation)) {
      fail("Open Mail to view account identities.", {
        errorCode: "mail_view_not_active",
        statusCode: 409,
      });
    }
    try {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const aliases = parseMailIdentityAliases(
        await listGmailSendAsForConnection(connection),
        accountEmail,
      );
      const current = await readAppStateForCurrentTab("navigation");
      if (!navigationAllowsMailRead(current)) {
        fail("Open Mail to view account identities.", {
          errorCode: "mail_view_not_active",
          statusCode: 409,
        });
      }
      return { aliases: aliases ?? null };
    } catch (error) {
      if (error instanceof GmailReadError) {
        if (error.statusCode === 401 || error.statusCode === 403) {
          fail(error.message, {
            errorCode: error.errorCode,
            statusCode: error.statusCode,
            ...(error instanceof GmailReadError && error.details
              ? { details: error.details }
              : {}),
          });
        }
        return { aliases: null };
      }
      if (error instanceof InvalidMailIdentityAliasesError)
        return { aliases: null };
      throw error;
    }
  },
});
