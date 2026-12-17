import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  knowledgeScope,
  withKnowledgeErrors,
} from "../server/lib/mail-knowledge-actions.js";
import { saveKnowledge } from "../server/lib/mail-knowledge.js";
import {
  knowledgeDraftSchema,
  knowledgeSummarySchema,
} from "../shared/mail-knowledge.js";

export default defineAction({
  description:
    "Add a private file, link or text source to the signed-in user's knowledge library in this workspace. Reuse the same id and content to safely retry. Files are limited to 2 MiB; links are saved without fetching their contents.",
  schema: knowledgeDraftSchema,
  outputSchema: z.object({ entry: knowledgeSummarySchema }).strict(),
  agentTool: true,
  mcpTool: "search",
  persistInBrowser: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: (draft) =>
    withKnowledgeErrors(() => saveKnowledge(knowledgeScope(), draft)),
});
