import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  knowledgeScope,
  withKnowledgeErrors,
} from "../server/lib/mail-knowledge-actions.js";
import { removeKnowledge } from "../server/lib/mail-knowledge.js";

export default defineAction({
  description:
    "Remove one private knowledge source belonging to the signed-in user in this workspace.",
  schema: z
    .object({
      id: z
        .string()
        .uuid()
        .describe("Entry UUID to remove from this user's private library."),
    })
    .strict(),
  http: { method: "DELETE" },
  outputSchema: z
    .object({ id: z.string().uuid(), removed: z.boolean() })
    .strict(),
  agentTool: true,
  mcpTool: "search",
  persistInBrowser: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: ({ id }) =>
    withKnowledgeErrors(() => removeKnowledge(knowledgeScope(), id)),
});
