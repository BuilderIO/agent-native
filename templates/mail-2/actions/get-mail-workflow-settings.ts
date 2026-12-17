import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailWorkflowSettings } from "../server/lib/mail-workflow-settings.js";

export const GetMailWorkflowSettingsOutputSchema = z
  .object({
    sendAndDone: z.boolean(),
    includeSignatureOnReplies: z.boolean(),
  })
  .strict();

export default defineAction({
  description:
    "Read the signed-in user's Mail workflow preferences: Send + Mark Done sends and archives in one step, and Include signature on replies adds the signature to reply and forward drafts. These are the same toggles shown in Mail Settings, so read them before assuming either behavior.",
  schema: z.object({}).strict(),
  outputSchema: GetMailWorkflowSettingsOutputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read workflow settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return readMailWorkflowSettings(email);
  },
});
