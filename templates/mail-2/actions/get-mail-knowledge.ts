import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  knowledgeScope,
  withKnowledgeErrors,
} from "../server/lib/mail-knowledge-actions.js";
import { readKnowledge } from "../server/lib/mail-knowledge.js";
import {
  knowledgeEntrySchema,
  knowledgeSummarySchema,
} from "../shared/mail-knowledge.js";

export default defineAction({
  description:
    "List private knowledge sources for the signed-in user in this workspace. Pass id to read one source's text, link or file bytes.",
  schema: z
    .object({
      id: z
        .string()
        .uuid()
        .optional()
        .describe("Entry UUID to read; omit to list names and types only."),
    })
    .strict(),
  http: { method: "GET" },
  outputSchema: z
    .object({
      entries: z.array(knowledgeSummarySchema),
      entry: knowledgeEntrySchema.nullable(),
    })
    .strict(),
  readOnly: true,
  agentTool: true,
  mcpTool: "search",
  persistInBrowser: false,
  run: ({ id }) =>
    withKnowledgeErrors(() => readKnowledge(knowledgeScope(), id)),
});
