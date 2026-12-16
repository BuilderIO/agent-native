import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { listGmailLabels } from "../server/lib/gmail-labels.js";
import { listGmailSendAsForConnection } from "../server/lib/gmail-send-as.js";
import { readMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { projectMailSplitLabelMetadata } from "../server/lib/mail-split-label-metadata.js";
import {
  MailSplitQueryBudgetError,
  MailSplitQueryConflictError,
  MailSplitSettingsConflictError,
  MailSplitSettingsInvalidError,
  mailSplitAccountEmailSchema,
  mailSplitSettingsWriteSchema,
  readMailSplitSettings,
  updateMailSplitSettings,
} from "../server/lib/mail-split-settings.js";
import {
  importantIdentityAddresses,
  importantIdentityAddressesForAliases,
} from "../shared/mail-important-split.js";
import {
  assertMailQueryAutoLabelsMapped,
  discoverBracketedAutoLabelMappings,
  MailSplitQueryError,
} from "../shared/mail-local-model.js";
import type { MailSplitConfiguration } from "../shared/mail-local-types.js";

export const UpdateMailSplitConfigInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema
      .optional()
      .describe(
        "Connected Gmail account whose split settings should be updated. Omit to use the account last used in Mail.",
      ),
    expectedRevision: z.number().int().nonnegative(),
    settings: mailSplitSettingsWriteSchema,
  })
  .strict();

export default defineAction({
  description:
    "Save an ordered, account-scoped Mail split configuration if its revision is current.",
  schema: UpdateMailSplitConfigInputSchema,
  userTurn: "direct",
  needsApproval: async (input, ctx) => {
    const ownerEmail = ctx?.userEmail ?? getRequestUserEmail();
    if (!ownerEmail) return true;
    const accountEmail =
      input.accountEmail ??
      (await resolveDefaultMailAccount(ownerEmail)).accountEmail;
    const previous = await readMailSplitSettings(ownerEmail, accountEmail);
    if (previous.revision !== input.expectedRevision) return true;
    const nextIds = new Set(
      input.settings.splits.map((split) => split.externalId),
    );
    return previous.splits.some((split) => !nextIds.has(split.externalId));
  },
  allowPersistentApproval: false,
  http: { method: "PUT" },
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async ({
    accountEmail: requestedAccountEmail,
    expectedRevision,
    settings,
  }): Promise<MailSplitConfiguration> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Mail split settings.", {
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
      const [{ labels }, autoLabels, aliases] = await Promise.all([
        listGmailLabels({ ownerEmail, accountEmail }),
        readMailAutoLabelSettings(ownerEmail, accountEmail),
        listGmailSendAsForConnection(connection),
      ]);
      const effectiveMappings = discoverBracketedAutoLabelMappings(
        labels,
        autoLabels.labels,
      ).map(({ id, providerId }) => ({ id, providerId }));
      const internalAutoLabelIds = new Set(
        effectiveMappings.flatMap((label) =>
          label.providerId ? [label.providerId] : [],
        ),
      );
      for (const split of settings.splits) {
        if (!split.isDisabled)
          assertMailQueryAutoLabelsMapped(split.query, effectiveMappings);
      }
      const updatedSettings = await updateMailSplitSettings(
        ownerEmail,
        accountEmail,
        expectedRevision,
        settings,
        {
          labels,
          autoLabels: effectiveMappings,
          mine: importantIdentityAddresses([
            connection.accountId,
            ...importantIdentityAddressesForAliases(aliases),
          ]),
        },
      );
      return {
        accountEmail,
        settings: updatedSettings,
        canUseAutoLabels:
          autoLabels.canUseAutoLabels || effectiveMappings.length > 0,
        labels: projectMailSplitLabelMetadata(labels, internalAutoLabelIds),
        autoLabels: effectiveMappings,
      };
    } catch (error) {
      if (error instanceof MailSplitQueryError) {
        fail(error.message, {
          errorCode: "mail_split_auto_label_unresolved",
          statusCode: 409,
        });
      }
      if (error instanceof GmailReadError) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
          ...(error instanceof GmailReadError && error.details
            ? { details: error.details }
            : {}),
        });
      }
      if (
        error instanceof MailSplitQueryConflictError ||
        error instanceof MailSplitQueryBudgetError ||
        error instanceof MailSplitSettingsConflictError ||
        error instanceof MailSplitSettingsInvalidError
      ) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
        });
      }
      throw error;
    }
  },
});
