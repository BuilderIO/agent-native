import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { runAsGmailOpen } from "../server/lib/gmail-call-source.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import {
  discoverAutoLabelMappings,
  listGmailLabels,
} from "../server/lib/gmail-labels.js";
import { readMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import { readPausedConfiguration } from "../server/lib/mail-paused-cache.js";
import { projectMailSplitLabelMetadata } from "../server/lib/mail-split-label-metadata.js";
import {
  MailSplitSettingsInvalidError,
  mailSplitAccountEmailSchema,
  readMailSplitSettings,
} from "../server/lib/mail-split-settings.js";
import type { MailAutoLabelEntry } from "../shared/mail-auto-label-settings.js";
import type { MailSplitConfiguration } from "../shared/mail-local-types.js";

function mergeAutoLabelEntries(
  configured: readonly MailAutoLabelEntry[],
  discovered: ReadonlyArray<{
    id: string;
    name: string;
    providerId: string | null;
  }>,
): MailAutoLabelEntry[] {
  const seenIds = new Set<string>();
  const merged: MailAutoLabelEntry[] = [];
  for (const entry of configured) {
    if (entry.id) seenIds.add(entry.id);
    merged.push(entry);
  }
  for (const entry of discovered) {
    if (!entry.id || seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    merged.push(entry);
  }
  return merged;
}

export const GetMailSplitConfigInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema
      .optional()
      .describe(
        "Connected Gmail account whose split settings should be read. Omit to use the account last used in Mail.",
      ),
    allLabels: z
      .boolean()
      .optional()
      .describe(
        "Include every Gmail label (the split settings editor). Otherwise only the labels the splits name, from the synced mailbox.",
      ),
  })
  .strict();

export default defineAction({
  description:
    "Read the signed-in user's ordered, account-scoped Mail split settings and available labels.",
  schema: GetMailSplitConfigInputSchema,
  http: { method: "GET" },
  readOnly: true,
  userTurn: "read",
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({
    accountEmail: requestedAccountEmail,
    allLabels,
  }): Promise<MailSplitConfiguration> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Mail split settings.", {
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
      // Every inbox load reads this: serve the durable settings and the label
      // ids the splits already name, with no Gmail call. Only the settings
      // editor asks for the full label list, which is an explicit open.
      if (!allLabels) {
        const stored = await readPausedConfiguration({
          ownerEmail,
          accountEmail,
          connectionId: connection.id,
          requireSyncedAccount: false,
        });
        if (stored) return stored;
      }
      const [{ labels }, autoLabels, settings] = await Promise.all([
        runAsGmailOpen("settings", () =>
          listGmailLabels({ ownerEmail, accountEmail }),
        ),
        readMailAutoLabelSettings(ownerEmail, accountEmail),
        readMailSplitSettings(ownerEmail, accountEmail),
      ]);
      const discoveredAutoLabels = discoverAutoLabelMappings(
        labels,
        autoLabels.labels,
      );
      const effectiveAutoLabels = mergeAutoLabelEntries(
        autoLabels.labels,
        discoveredAutoLabels,
      );
      const internalAutoLabelIds = new Set(
        effectiveAutoLabels.flatMap((label) =>
          label.providerId ? [label.providerId] : [],
        ),
      );
      return {
        accountEmail,
        settings,
        canUseAutoLabels:
          autoLabels.canUseAutoLabels || discoveredAutoLabels.length > 0,
        labels: projectMailSplitLabelMetadata(labels, internalAutoLabelIds),
        autoLabels: effectiveAutoLabels.flatMap((label) =>
          label.id ? [{ id: label.id, providerId: label.providerId }] : [],
        ),
      };
    } catch (error) {
      if (error instanceof GmailReadError) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
          ...(error.details === undefined ? {} : { details: error.details }),
        });
      }
      if (error instanceof MailSplitSettingsInvalidError) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
        });
      }
      throw error;
    }
  },
});
