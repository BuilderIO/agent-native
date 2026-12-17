import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { saveMailPreferences } from "../server/lib/mail-preferences.js";

const preferencesSchema = z
  .record(z.string(), z.unknown())
  .describe(
    'Mail setting key/value pairs, e.g. { "weekStartsOn": "monday" } or { "sendAndDone": true }.',
  );

export default defineAction({
  description:
    "Change the signed-in user's account-level Mail settings, such as Week starts on, Send and Done, and the reminder defaults.",
  schema: z.object({ preferences: preferencesSchema }).strict(),
  outputSchema: z.object({ preferences: z.record(z.string(), z.unknown()) }),
  agentTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app setting
  run: async ({ preferences }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to change Mail settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { preferences: await saveMailPreferences(email, preferences) };
  },
});
