import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailWriteConnection,
} from "../server/lib/gmail-connection.js";
import { removeBlockFilter } from "../server/lib/gmail-sender-controls.js";
import { updateStoredBlockedSenders } from "../server/lib/mail-blocked-senders.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { mailReversibleWriteClearsReview } from "../server/lib/mail-no-approvals.js";

export default defineAction({
  description:
    "Unblock a sender or domain: removes the Gmail filter that block-gmail-sender created.",
  schema: z
    .object({
      accountEmail: z.string().email().optional(),
      kind: z.enum(["sender", "domain"]),
      value: z
        .string()
        .trim()
        .min(1)
        .max(320)
        .describe(
          "Sender address for kind sender, bare domain for kind domain.",
        ),
    })
    .strict(),
  outputSchema: z.object({ removed: z.boolean() }),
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
  needsApproval: mailReversibleWriteClearsReview,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ accountEmail: requestedAccountEmail, kind, value }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to unblock senders.", {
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
      const result = await removeBlockFilter(
        connection,
        kind === "sender" ? { kind, email: value } : { kind, domain: value },
      );
      await updateStoredBlockedSenders(ownerEmail, accountEmail, {
        remove: value,
      });
      return result;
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
