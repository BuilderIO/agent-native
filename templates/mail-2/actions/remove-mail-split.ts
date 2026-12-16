import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  removeMailSplit,
  failFromMailSplitError,
} from "../server/lib/mail-split-mutations.js";
import { mailSplitAccountEmailSchema } from "../server/lib/mail-split-settings.js";
import type { MailSplitConfiguration } from "../shared/mail-local-types.js";

export const RemoveMailSplitInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema
      .optional()
      .describe(
        "Connected Gmail account whose split should be removed. Omit to use the account last used in Mail.",
      ),
    split: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .describe(
        "The split to remove: its externalId, id, or name (case-insensitive).",
      ),
  })
  .strict();

export default defineAction({
  description:
    "Remove a custom Mail split (filter tab) by name, id or externalId in one call. Use this instead of rebuilding the whole configuration with update-mail-split-config: it reads the current settings, drops the split from splits and order, and saves with the current revision itself. Splits that share the name are duplicates and are all removed. Built-in splits (Important, Other, Inbox) cannot be removed. Returns the updated configuration and the removed split names.",
  schema: RemoveMailSplitInputSchema,
  userTurn: "direct",
  needsApproval: () => true,
  allowPersistentApproval: false,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async (
    input,
  ): Promise<MailSplitConfiguration & { removed: string[] }> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Mail split settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return await removeMailSplit({
        ownerEmail,
        accountEmail: input.accountEmail,
        split: input.split,
      });
    } catch (error) {
      return failFromMailSplitError(error);
    }
  },
});
