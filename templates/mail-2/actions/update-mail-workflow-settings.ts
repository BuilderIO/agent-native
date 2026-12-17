import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { saveMailWorkflowSettings } from "../server/lib/mail-workflow-settings.js";

export const UpdateMailWorkflowSettingsInputSchema = z
  .object({
    sendAndDone: z
      .boolean()
      .optional()
      .describe(
        "Send + Mark Done: true to send and archive in one step, false to disable it.",
      ),
    includeSignatureOnReplies: z
      .boolean()
      .optional()
      .describe(
        "Include signature on replies: true to add the signature to reply and forward drafts, false to leave it out.",
      ),
  })
  .strict();

export const UpdateMailWorkflowSettingsOutputSchema = z
  .object({
    sendAndDone: z.boolean(),
    includeSignatureOnReplies: z.boolean(),
  })
  .strict();

export default defineAction({
  description:
    "Change the signed-in user's Mail workflow preferences: Send + Mark Done and Include signature on replies. These are the same toggles shown in Mail Settings, so the UI reflects a change made here.",
  schema: UpdateMailWorkflowSettingsInputSchema,
  outputSchema: UpdateMailWorkflowSettingsOutputSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ sendAndDone, includeSignatureOnReplies }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change workflow settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const patch: {
      sendAndDone?: boolean;
      includeSignatureOnReplies?: boolean;
    } = {};
    if (sendAndDone !== undefined) patch.sendAndDone = sendAndDone;
    if (includeSignatureOnReplies !== undefined) {
      patch.includeSignatureOnReplies = includeSignatureOnReplies;
    }
    return saveMailWorkflowSettings(email, patch);
  },
});
