import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  MailSnippetLibraryFullError,
  saveMailSnippet,
} from "../server/lib/mail-snippets.js";

export default defineAction({
  description:
    "Create or update one of the current user's mail snippets. Pass the existing id to update; omit it to create. A create may carry a requestId so a retry after a lost response resolves the same item.",
  schema: z
    .object({
      id: z.string().min(1).optional(),
      requestId: z.string().min(1).max(200).optional(),
      name: z.string().trim().min(1).max(200),
      body: z.string().trim().min(1).max(20000),
    })
    .strict(),
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  run: async (draft) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to save mail snippets.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (draft.id !== undefined && draft.requestId !== undefined) {
      fail(
        "Pass either an existing snippet id or a create requestId, not both.",
        {
          errorCode: "snippet-save-conflict",
          statusCode: 400,
        },
      );
    }
    try {
      return {
        snippets: await saveMailSnippet(email, {
          name: draft.name,
          body: draft.body,
          ...(draft.id !== undefined ? { id: draft.id } : {}),
          ...(draft.requestId !== undefined
            ? { requestId: draft.requestId }
            : {}),
        }),
      };
    } catch (error) {
      fail(error instanceof Error ? error.message : "Could not save snippet.", {
        errorCode:
          error instanceof MailSnippetLibraryFullError
            ? "snippet-library-full"
            : "snippet-save-failed",
        statusCode: 400,
      });
    }
  },
});
