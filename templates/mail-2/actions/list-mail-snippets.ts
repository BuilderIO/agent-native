import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailSnippets } from "../server/lib/mail-snippets.js";

export default defineAction({
  description:
    "List the current user's saved mail snippets with their names and bodies.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to read mail snippets.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    return { snippets: await readMailSnippets(email) };
  },
});
