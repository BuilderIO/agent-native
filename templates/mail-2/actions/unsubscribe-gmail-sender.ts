import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import {
  chooseUnsubscribeTarget,
  unsubscribeFromList,
} from "../server/lib/gmail-sender-controls.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { mailDirectWriteNeedsReview } from "../server/lib/mail-no-approvals.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

export default defineAction({
  description:
    "Unsubscribe from a mailing list using a message's List-Unsubscribe headers: a one-click HTTPS POST when the sender supports it, otherwise an unsubscribe email through the send path, otherwise the https link to open.",
  schema: z
    .object({
      accountEmail: z.string().email().optional(),
      listUnsubscribe: z.string().min(1).max(4096),
      listUnsubscribePost: z.boolean().default(false),
    })
    .strict(),
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: true,
  },
  userTurn: "direct",
  http: { method: "POST" },
  needsApproval: (args, ctx) => {
    const target = chooseUnsubscribeTarget(args);
    if (target?.kind === "one-click" || target?.kind === "mailto") return true;
    return mailDirectWriteNeedsReview(args, ctx);
  },
  allowPersistentApproval: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({
    accountEmail: requestedAccountEmail,
    listUnsubscribe,
    listUnsubscribePost,
  }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to unsubscribe.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      await ensureMail2Database();
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      return await unsubscribeFromList({
        ownerEmail,
        accountEmail,
        listUnsubscribe,
        listUnsubscribePost,
      });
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
