// guard:allow-result-contract - a Gmail label has no page of its own to link to.
import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { createGmailLabel } from "../server/lib/gmail-labels.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { notifyMailInboxChanged } from "../server/lib/mail-inbox-notify.js";
import { mailReversibleWriteClearsReview } from "../server/lib/mail-no-approvals.js";

export const CreateGmailLabelInputSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Connected Gmail account that gets the new label. Defaults to the account last used in Mail.",
      ),
    name: z.string().trim().min(1).max(225).describe("Display name."),
  })
  .strict();

export default defineAction({
  description:
    "Create a user label in a connected Gmail account. A signed-in MCP connector with write access can create labels without an open Mail tab. Returns the new label's immutable ID and display name.",
  schema: CreateGmailLabelInputSchema,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  http: { method: "POST" },
  authorize: authorizeMailConnectorWrite,
  needsApproval: mailReversibleWriteClearsReview,
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ accountEmail: requestedAccountEmail, name }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to create a Gmail label.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      const created = await createGmailLabel({
        ownerEmail,
        accountEmail,
        name,
      });
      notifyMailInboxChanged(ownerEmail, accountEmail);
      return created;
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
