import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import {
  deleteGmailLabel,
  isGmailSystemLabelId,
} from "../server/lib/gmail-labels.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { notifyMailInboxChanged } from "../server/lib/mail-inbox-notify.js";

export const DeleteGmailLabelInputSchema = z
  .object({
    accountEmail: z
      .string()
      .email()
      .optional()
      .describe(
        "Connected Gmail account that owns the label. Defaults to the account last used in Mail.",
      ),
    labelId: z
      .string()
      .trim()
      .min(1)
      .max(256)
      .describe("Immutable ID of the user label, from list-gmail-labels."),
  })
  .strict();

export default defineAction({
  description:
    "Delete a user label from a connected Gmail account. Conversations keep their other labels. System labels cannot be deleted.",
  schema: DeleteGmailLabelInputSchema,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: true,
  },
  // A delete asks first (Steve's rule: send, delete and invite).
  needsApproval: true,
  allowPersistentApproval: false,
  audit: { recordInputs: false },
  persistInBrowser: false,
  http: { method: "POST" },
  run: async ({ accountEmail: requestedAccountEmail, labelId }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to delete a Gmail label.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (isGmailSystemLabelId(labelId)) {
      fail("System labels cannot be deleted.", {
        errorCode: "system_label",
        statusCode: 400,
      });
    }
    try {
      const accountEmail =
        requestedAccountEmail ??
        (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
      await deleteGmailLabel({ ownerEmail, accountEmail, labelId });
      notifyMailInboxChanged(ownerEmail, accountEmail);
      return { labelId, accountEmail };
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
