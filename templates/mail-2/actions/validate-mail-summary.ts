import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { assertMailSummaryActivated } from "../server/lib/mail-summary-activation-guard.js";
import { isMailSummaryResultCurrent } from "../server/lib/mail-summary-scope.js";
import { mailSummaryActionScopeSchema } from "../shared/mail-summary-scope.js";

export default defineAction({
  description:
    "Check whether an explicitly requested conversation summary is still in the active tab's consumed selection scope. Returns a boolean only, never message or summary content.",
  schema: mailSummaryActionScopeSchema,
  outputSchema: z.object({ current: z.boolean() }).strict(),
  http: { method: "POST" },
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  mcpTool: false,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (scope) => {
    try {
      await assertMailSummaryActivated();
      return { current: await isMailSummaryResultCurrent(scope) };
    } catch {
      return { current: false };
    }
  },
});
