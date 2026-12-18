import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { z } from "zod";

import { unlinkDocumentFromNotion } from "../server/lib/notion-sync.js";
import {
  getNotionDocumentOwner,
  resolveDocumentId,
} from "./_notion-action-utils.js";

export default defineAction({
  description: "Unlink a Content document from its Notion page.",
  schema: z.object({
    documentId: z.string().optional().describe("Document ID (required)"),
    id: z.string().optional().describe("Alias for --documentId"),
  }),
  http: { method: "DELETE" },
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const documentId = resolveDocumentId(args);
    const owner = await getNotionDocumentOwner(documentId);
    await unlinkDocumentFromNotion(owner, documentId, ctx);
    return { success: true };
  },
});
