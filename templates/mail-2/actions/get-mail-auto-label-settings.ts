import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { classifyGmailCall } from "../server/lib/gmail-call-source.js";
import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import {
  discoverAutoLabelMappings,
  listGmailLabelsForConnection,
  readCachedGmailLabels,
} from "../server/lib/gmail-labels.js";
import { readStoredMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import {
  DEFAULT_MAIL_AUTO_LABEL_CONFIG,
  mailAutoLabelSettingsInputSchema,
  type MailAutoLabelSettings,
} from "../shared/mail-auto-label-settings.js";

export default defineAction({
  description:
    "Read the signed-in user's account-scoped Auto Label capabilities and explicit or cached Gmail providerId mappings.",
  schema: mailAutoLabelSettingsInputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async ({ accountEmail }): Promise<MailAutoLabelSettings> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Auto Labels settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        accountEmail,
      );
      const stored = await readStoredMailAutoLabelSettings(
        ownerEmail,
        accountEmail,
      );
      if (stored !== null) return { accountEmail, ...stored };
      const cached = await readCachedGmailLabels({
        connectionId: connection.id,
        accountEmail,
      });
      const labels =
        cached ??
        (classifyGmailCall("/users/me/labels", "GET").refuse
          ? []
          : (await listGmailLabelsForConnection(connection)).labels);
      const discovered = discoverAutoLabelMappings(labels, []).slice(0, 100);
      return {
        accountEmail,
        ...DEFAULT_MAIL_AUTO_LABEL_CONFIG,
        canUseAutoLabels: discovered.length > 0,
        labels: discovered,
      };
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
