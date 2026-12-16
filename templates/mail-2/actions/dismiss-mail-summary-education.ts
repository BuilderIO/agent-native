import { defineAction, fail } from "@agent-native/core/action";

import {
  dismissMailSummaryEducation,
  mailSummaryPreferencesInputSchema,
  mailSummaryPreferencesSchema,
} from "../server/lib/mail-summary-preferences.js";
import { MailSummaryScopeError } from "../server/lib/mail-summary-scope.js";

export default defineAction({
  description:
    "Record that the user dismissed the conversation-summary education hint for one connected account. Preserves the enabled flag and never writes message content.",
  schema: mailSummaryPreferencesInputSchema,
  outputSchema: mailSummaryPreferencesSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  changeEvents: false,
  retrySafe: true,
  run: async ({ accountEmail }) => {
    try {
      return await dismissMailSummaryEducation(accountEmail);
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
