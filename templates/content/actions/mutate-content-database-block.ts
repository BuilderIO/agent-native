import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { buildDeepLink } from "@agent-native/core/server";

import type { ContentDatabaseBlockMutationResult } from "../shared/database-block-actions.js";
import {
  mutateDatabaseBlock,
  mutateDatabaseBlockSchema,
} from "./_database-block-actions.js";

export default defineAction({
  description:
    "Insert, update, upsert, delete, or reorder one stable block in an exact Content collection Blocks field (a tab on the row's page). Requires schema, row, and field revisions; preserves siblings and returns an idempotent verified receipt. A field that a collection rule freezes while the row has certain status values refuses the change with COLUMN_RULE_FROZEN; leave a comment on the page instead.",
  schema: mutateDatabaseBlockSchema,
  audit: {
    recordInputs: false,
    target: (args) => ({
      type: "document",
      id: args.target.rowDocumentId,
      visibility: "private",
    }),
    summary: (_args, result) => {
      const receipt = (result as ContentDatabaseBlockMutationResult | null)
        ?.receipt;
      return receipt
        ? `${receipt.outcome === "unchanged" ? "Checked" : "Mutated"} Content database block field ${receipt.target.propertyId}`
        : "Mutated Content database block";
    },
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    const result = await mutateDatabaseBlock(args, ctx);
    await writeAppState("refresh-signal", { ts: Date.now() });
    return result;
  },
  link: ({ result }) => {
    const documentId = (result as ContentDatabaseBlockMutationResult | null)
      ?.receipt.target.rowDocumentId;
    if (!documentId) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId },
      }),
      label: "Open database row",
      view: "editor",
    };
  },
});
