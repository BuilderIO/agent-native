import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { z } from "zod";

import { refreshDocumentSyncStatus } from "../server/lib/notion-sync.js";
import {
  getNotionDocumentOwner,
  resolveDocumentId,
} from "./_notion-action-utils.js";

export default defineAction({
  description: "Refresh Notion sync status for a linked Content document.",
  automatic: true,
  schema: z.object({
    documentId: z.string().optional().describe("Document ID (required)"),
    id: z.string().optional().describe("Alias for --documentId"),
    autoSync: z.boolean().optional(),
  }),
  needsApproval: ({ autoSync }, ctx) =>
    autoSync === true && isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const documentId = resolveDocumentId(args);
    const owner = await getNotionDocumentOwner(documentId);
    return refreshDocumentSyncStatus(owner, documentId, {
      autoSync: !!args.autoSync,
      ctx,
    });
  },
});
