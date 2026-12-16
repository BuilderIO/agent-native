import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { assertMailSummaryActivated } from "../server/lib/mail-summary-activation-guard.js";
import {
  MailSummaryScopeError,
  prepareMailSummaryScope,
} from "../server/lib/mail-summary-scope.js";

export const PrepareMailSummaryInputSchema = z.object({}).strict();

export default defineAction({
  description:
    "Prepare a one-use, body-free scope for summarizing the explicitly selected conversation. This writes only scoped request metadata, never message content, and must be called after the UI has written the resolved selection.",
  schema: PrepareMailSummaryInputSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async () => {
    try {
      await assertMailSummaryActivated();
      return await prepareMailSummaryScope();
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
