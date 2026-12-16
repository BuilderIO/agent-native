import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { recordMailSnippetUse } from "../server/lib/mail-snippets.js";
import { mailSnippetListOutputSchema } from "../shared/mail-snippets.js";

export default defineAction({
  description:
    "Record one use of the current user's saved mail snippet so the Snippets surface can show its send count and last sent time.",
  schema: z.object({ id: z.string().min(1) }).strict(),
  outputSchema: mailSnippetListOutputSchema,
  http: { method: "POST" },
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async ({ id }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to record snippet use.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return { snippets: await recordMailSnippetUse(email, id) };
    } catch (error) {
      fail(
        error instanceof Error
          ? error.message
          : "Could not record snippet use.",
        {
          errorCode: "snippet-use-failed",
          statusCode: 400,
        },
      );
    }
  },
});
