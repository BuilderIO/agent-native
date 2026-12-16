import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { deleteMailSnippet } from "../server/lib/mail-snippets.js";

export default defineAction({
  description: "Delete one of the current user's mail snippets by id.",
  schema: z.object({ id: z.string().min(1) }).strict(),
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  // A delete asks first (Steve's rule: send, delete and invite).
  needsApproval: true,
  allowPersistentApproval: false,
  retrySafe: true,
  run: async ({ id }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to delete mail snippets.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      return { snippets: await deleteMailSnippet(email, id) };
    } catch (error) {
      fail(
        error instanceof Error ? error.message : "Could not delete snippet.",
        {
          errorCode: "snippet-delete-failed",
          statusCode: 400,
        },
      );
    }
  },
});
