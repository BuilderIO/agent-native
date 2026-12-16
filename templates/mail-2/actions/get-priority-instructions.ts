import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailPreferences } from "../server/lib/mail-preferences.js";

export default defineAction({
  description:
    "Read the signed-in user's personal Mail priority instructions before updating or explaining their priority preferences.",
  schema: z.object({}).strict(),
  outputSchema: z.object({ priorityInstructions: z.string() }).strict(),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async () => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read Mail priority instructions.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const preferences = await readMailPreferences(ownerEmail);
    return {
      priorityInstructions:
        typeof preferences.priorityInstructions === "string"
          ? preferences.priorityInstructions
          : "",
    };
  },
});
