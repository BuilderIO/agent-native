import { defineAction, fail } from "@agent-native/core/action";

import { MailSummaryScopeError } from "../server/lib/mail-summary-scope.js";
import {
  mailSummarySelectionInputSchema,
  resolveMailSummarySelection,
} from "../server/lib/mail-summary-selection-scope.js";

export default defineAction({
  description:
    "Resolve the connection id for the currently selected Gmail conversation. The caller must be on the Mail view with an explicit Gmail selection; the account, thread and nonce are accepted as input and the connection is resolved server-side. This returns identifiers only, never a message body, and stores nothing.",
  schema: mailSummarySelectionInputSchema,
  http: { method: "POST" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (input) => {
    try {
      return await resolveMailSummarySelection(input);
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
