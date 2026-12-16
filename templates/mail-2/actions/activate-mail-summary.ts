import { defineAction, fail } from "@agent-native/core/action";

import {
  activateMailSummary,
  mailSummaryPreferencesInputSchema,
  mailSummaryPreferencesSchema,
} from "../server/lib/mail-summary-preferences.js";
import { MailSummaryScopeError } from "../server/lib/mail-summary-scope.js";

export default defineAction({
  description:
    "Enable conversation summaries for one connected account after explicit user activation. Preserves the education-dismissed flag and never writes message content.",
  schema: mailSummaryPreferencesInputSchema,
  outputSchema: mailSummaryPreferencesSchema,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  changeEvents: false,
  run: async ({ accountEmail }) => {
    try {
      return await activateMailSummary(accountEmail);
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
