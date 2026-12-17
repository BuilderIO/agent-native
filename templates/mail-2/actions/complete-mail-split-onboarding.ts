import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  GmailReadError,
  requireMail2GmailReadConnection,
} from "../server/lib/gmail-connection.js";
import { assertMailLocalFirstEnabled } from "../server/lib/mail-local-first-flag.js";
import {
  completeMailSplitOnboarding,
  MailSplitSettingsConflictError,
  MailSplitSettingsInvalidError,
  mailSplitAccountEmailSchema,
} from "../server/lib/mail-split-settings.js";
import type { MailSplitSettings } from "../shared/mail-local-types.js";

export const CompleteMailSplitOnboardingInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema,
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();

export default defineAction({
  description:
    "Acknowledge keeping the current account-scoped Mail split settings.",
  schema: CompleteMailSplitOnboardingInputSchema,
  http: { method: "PUT" },
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // an in-app onboarding step that needs the open screen
  run: async ({
    accountEmail,
    expectedRevision,
  }): Promise<{ accountEmail: string; settings: MailSplitSettings }> => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Mail split settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await assertMailLocalFirstEnabled();
    try {
      await requireMail2GmailReadConnection(ownerEmail, accountEmail);
      const settings = await completeMailSplitOnboarding(
        ownerEmail,
        accountEmail,
        expectedRevision,
      );
      return { accountEmail, settings };
    } catch (error) {
      if (
        error instanceof GmailReadError ||
        error instanceof MailSplitSettingsConflictError ||
        error instanceof MailSplitSettingsInvalidError
      ) {
        fail(error.message, {
          errorCode: error.errorCode,
          statusCode: error.statusCode,
          ...(error instanceof GmailReadError && error.details
            ? { details: error.details }
            : {}),
        });
      }
      throw error;
    }
  },
});
