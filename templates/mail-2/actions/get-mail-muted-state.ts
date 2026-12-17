import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailUsedMute } from "../server/lib/mail-used-mute.js";

export const GetMailMutedStateOutputSchema = z
  .object({ hasUsedMute: z.boolean() })
  .strict();

export default defineAction({
  description:
    "Read whether the signed-in user has muted a conversation, which reveals the Muted folder row.",
  schema: z.object({}).strict(),
  outputSchema: GetMailMutedStateOutputSchema,
  http: { method: "GET" },
  readOnly: true,
  persistInBrowser: false,
  mcpTool: false, // an in-app setting read by the open screen
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read the muted folder state.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { hasUsedMute: await readMailUsedMute(email) };
  },
});
