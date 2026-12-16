import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { recordMailPriorityFeedback } from "../server/lib/mail-priority-feedback.js";

const schema = z
  .object({
    threadId: z.string().min(1).max(256),
    signal: z.enum([
      "higher",
      "lower",
      "archive_without_open",
      "replied",
      "opened",
    ]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export default defineAction({
  description:
    "Record explicit or implicit Mail priority feedback for future sorting decisions.",
  schema,
  outputSchema: z.object({ recorded: z.literal(true) }).strict(),
  agentTool: true,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async ({ threadId, signal, note }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to save Mail priority feedback.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    await recordMailPriorityFeedback(ownerEmail, threadId, signal, note);
    return { recorded: true as const };
  },
});
