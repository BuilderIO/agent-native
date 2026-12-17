import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { saveMailQuickTipsEnabled } from "../server/lib/mail-quick-tips-settings.js";

export const UpdateMailQuickTipsInputSchema = z
  .object({
    enabled: z
      .boolean()
      .describe(
        "Show the Quick Tips bar: true to turn it on, false to turn it off.",
      ),
  })
  .strict();

export const UpdateMailQuickTipsOutputSchema = z
  .object({ enabled: z.boolean() })
  .strict();

export default defineAction({
  description: "Turn the signed-in user's Quick Tips bar on or off.",
  schema: UpdateMailQuickTipsInputSchema,
  outputSchema: UpdateMailQuickTipsOutputSchema,
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ enabled }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change Quick Tips settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return saveMailQuickTipsEnabled(email, enabled);
  },
});
