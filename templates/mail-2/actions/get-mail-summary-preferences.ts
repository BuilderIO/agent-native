import { defineAction, fail } from "@agent-native/core/action";

import {
  mailSummaryPreferencesInputSchema,
  mailSummaryPreferencesSchema,
  readMailSummaryPreferences,
} from "../server/lib/mail-summary-preferences.js";
import { MailSummaryScopeError } from "../server/lib/mail-summary-scope.js";

export default defineAction({
  description:
    "Read the signed-in user's account-scoped conversation-summary preferences. Returns two booleans and never message content.",
  schema: mailSummaryPreferencesInputSchema,
  outputSchema: mailSummaryPreferencesSchema,
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail }) => {
    try {
      return await readMailSummaryPreferences(accountEmail);
    } catch (error) {
      if (error instanceof MailSummaryScopeError) {
        fail("Unable to summarize conversation.", {
          errorCode: "mail_summary_scope_changed",
          statusCode: 409,
        });
      }
      throw error;
    }
  },
});
