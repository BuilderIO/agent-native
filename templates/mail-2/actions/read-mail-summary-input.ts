import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  registerMailSummaryActivationGuard,
  type MailSummaryActivationGuardContext,
} from "../server/lib/mail-summary-activation-guard.js";
import {
  MailSummaryScopeError,
  readMailSummaryInput,
} from "../server/lib/mail-summary-scope.js";

export const ReadMailSummaryInputSchema = z.object({}).strict();

export default defineAction({
  description:
    "Agent-only, run-scoped private tool (no browser control by design). Read the message bodies for the one conversation explicitly scoped by this run. This private tool takes no arguments and cannot choose a target; it is only available inside a scoped mail-summary run. Never call it outside that run.",
  schema: ReadMailSummaryInputSchema,
  http: false,
  agentTool: true,
  mcpTool: false,
  readOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (_input, ctx) => {
    try {
      await registerMailSummaryActivationGuard(
        (ctx ?? {}) as MailSummaryActivationGuardContext,
      );
      return await readMailSummaryInput(ctx ?? {});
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
