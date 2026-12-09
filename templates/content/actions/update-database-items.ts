import { ActionContractError, defineAction } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema as dbSchema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  isComputedPropertyType,
  type DocumentPropertyType,
} from "../shared/properties.js";
import { processWithConcurrency } from "./_batch-utils.js";
import {
  databaseRowBatchSchema,
  resolveDatabaseRowsForBatch,
} from "./_database-row-batch.js";
import setDocumentProperty from "./set-document-property.js";

const actionSchema = z.intersection(
  databaseRowBatchSchema,
  z.object({
    propertyId: z.string().min(1).describe("Property definition ID"),
    value: z.unknown().describe("Value to assign to every selected row"),
  }),
);

// A failed call reaches changeResource with no result, whatever its type says.
function updatedCollectionChangeResource(
  result: { databaseDocumentId: string } | undefined,
) {
  return documentChangeResource(result?.databaseDocumentId);
}

export default defineAction({
  description:
    "Set one Content collection property to the same value on multiple selected rows in one action call. Returns a result for every requested row; use this instead of looping set-document-property from the UI or agent. To give rows different values, use patch-database-items. Outside the app's UI, Blocks fields can't be written in bulk: each row needs its own revision (baseRevision for the collection's main Blocks field, expectedBlocksFieldRevision for others), so use set-document-property per row.",
  mcpTool: true,
  schema: actionSchema,
  run: async (args, ctx) => {
    const { database, rows } = await resolveDatabaseRowsForBatch(args);
    await assertAccess("document", database.documentId, "editor");

    const [definition] = await getDb()
      .select()
      .from(dbSchema.documentPropertyDefinitions)
      .where(eq(dbSchema.documentPropertyDefinitions.id, args.propertyId));
    if (!definition || definition.databaseId !== database.id) {
      throw new Error(`Property "${args.propertyId}" not found`);
    }
    if (definition.systemRole) {
      throw new Error("System properties are derived and cannot be edited.");
    }
    if (isComputedPropertyType(definition.type as DocumentPropertyType)) {
      throw new Error("Computed properties cannot be edited.");
    }

    const results: Array<{
      itemId: string;
      documentId: string;
      success: boolean;
      generation?: number;
      error?: string;
    }> = [];

    await processWithConcurrency(
      rows.map((row, index) => ({ row, index })),
      8,
      async ({ row, index }) => {
        try {
          // Passing the caller on keeps set-document-property's Blocks
          // revision guard: a bulk write has no per-row revision to name.
          const saved = await setDocumentProperty.run(
            {
              documentId: row.document.id,
              databaseId: database.id,
              propertyId: args.propertyId,
              value: args.value,
            },
            ctx,
          );
          results[index] = {
            itemId: row.item.id,
            documentId: row.document.id,
            success: true,
            ...("generation" in saved ? { generation: saved.generation } : {}),
          };
        } catch (error) {
          results[index] = {
            itemId: row.item.id,
            documentId: row.document.id,
            success: false,
            error: error instanceof Error ? error.message : String(error),
            ...(error instanceof ActionContractError
              ? { errorCode: error.errorCode }
              : {}),
          };
        }
      },
    );

    const failed = results.filter((result) => !result.success).length;
    return {
      databaseId: database.id,
      databaseDocumentId: database.documentId,
      propertyId: args.propertyId,
      updated: results.length - failed,
      failed,
      results,
    };
  },
  // The call may name the collection by databaseId alone, so its page comes
  // from the result.
  changeResource: (_input, result) => updatedCollectionChangeResource(result),
});
