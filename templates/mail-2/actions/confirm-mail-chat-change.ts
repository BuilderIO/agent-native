import { defineAction, fail } from "@agent-native/core/action";
import { getRequestRunContext } from "@agent-native/core/server";
import { z } from "zod";

import { decideMailChange } from "../server/lib/commit-mail-pending-change.js";

export const mailChatDecisionScope = z
  .object({
    mailChangeId: z.string().uuid(),
    decision: z.enum(["approve", "dismiss"]),
  })
  .strict();

export default defineAction({
  description:
    "Resolve the pending Mail change using the user's answer. Call once, then reply with its message alone.",
  schema: z.object({}).strict(),
  outputSchema: z.object({
    message: z.string(),
    receipt: z.unknown().optional(),
  }),
  http: false,
  agentTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: true,
  },
  mcpTool: false,
  audit: { recordInputs: false },
  run: (_input, ctx) => {
    const scope = mailChatDecisionScope.safeParse(
      getRequestRunContext()?.actionScope,
    );
    if (ctx?.caller !== "tool" || !ctx.threadId || !scope.success) {
      fail("This turn does not have permission to confirm a Mail change.", {
        errorCode: "mail_change_confirmation_required",
        statusCode: 403,
      });
    }
    return decideMailChange({
      id: scope.data.mailChangeId,
      decision: scope.data.decision,
      threadId: ctx.threadId,
    });
  },
});
