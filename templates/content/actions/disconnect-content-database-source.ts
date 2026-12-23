import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import type {
  ContentDatabaseResponsePayload,
  DisconnectContentDatabaseSourceRequest,
} from "../shared/api.js";
import { bulkChunkSizeForColumnCount, chunks } from "./_batch-utils.js";
import {
  builderExecutionPayloadReference,
  cleanupBuilderPrivatePayload,
  enqueueBuilderPrivatePayloadCleanup,
  isBuilderPrivatePayloadBoundToSource,
} from "./_builder-cms-blob-custody.js";
import { isBuilderExecutionClaimStale } from "./_builder-cms-execution-lease.js";
import {
  clearBuilderStatusValues,
  removeBuilderStatusPropertyWithoutSource,
} from "./_builder-status-property.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  getExistingSource,
  resolveDatabaseForSourceMutation,
} from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";

type Db = Pick<ReturnType<typeof getDb>, "select" | "update">;

// A row whose source is gone has no body left to sync, so a sync that was
// still under way would otherwise label it "still syncing" forever. Rows
// another source still binds keep their own sync state.
async function resetBodyHydrationWithoutSource(
  db: Db,
  databaseItemIds: readonly string[],
  now: string,
) {
  for (const chunk of chunks(
    [...new Set(databaseItemIds)],
    bulkChunkSizeForColumnCount(1),
  )) {
    const stillSourced = await db
      .select({
        databaseItemId: schema.contentDatabaseSourceRows.databaseItemId,
      })
      .from(schema.contentDatabaseSourceRows)
      .where(inArray(schema.contentDatabaseSourceRows.databaseItemId, chunk));
    const kept = new Set(stillSourced.map((row) => row.databaseItemId));
    const reset = chunk.filter((databaseItemId) => !kept.has(databaseItemId));
    if (reset.length === 0) continue;
    await db
      .update(schema.contentDatabaseItems)
      .set({
        bodyHydrationStatus: "hydrated",
        bodyHydrationAttemptedAt: null,
        bodyHydrationError: null,
        bodyHydrationVersion: null,
        bodyHydrationReason: null,
        bodyHydrationProviderStatus: null,
        bodyHydrationAttemptCount: 0,
        bodyHydrationRetryable: null,
        updatedAt: now,
      })
      .where(
        and(
          inArray(schema.contentDatabaseItems.id, reset),
          ne(schema.contentDatabaseItems.bodyHydrationStatus, "hydrated"),
        ),
      );
  }
}

async function deleteSourceRecords(databaseId: string, sourceId: string) {
  const db = getDb();
  const deletedBlobReferences = new Set<string>();
  await db.transaction(async (tx) => {
    await lockContentDatabaseMutation(
      tx as unknown as ReturnType<typeof getDb>,
      databaseId,
    );
    const [source] = await tx
      .select({
        id: schema.contentDatabaseSources.id,
        sourceType: schema.contentDatabaseSources.sourceType,
      })
      .from(schema.contentDatabaseSources)
      .where(
        and(
          eq(schema.contentDatabaseSources.id, sourceId),
          eq(schema.contentDatabaseSources.databaseId, databaseId),
        ),
      );
    if (!source) return;
    const candidateExecutions = await tx
      .select({
        id: schema.contentDatabaseSourceExecutions.id,
        state: schema.contentDatabaseSourceExecutions.state,
        updatedAt: schema.contentDatabaseSourceExecutions.updatedAt,
      })
      .from(schema.contentDatabaseSourceExecutions)
      .where(
        and(
          eq(schema.contentDatabaseSourceExecutions.sourceId, sourceId),
          inArray(schema.contentDatabaseSourceExecutions.state, [
            "running",
            "response_received",
            "reconciliation_required",
          ]),
        ),
      );
    const now = new Date().toISOString();
    const activeExecutions = candidateExecutions.filter(
      (execution) =>
        execution.state !== "running" ||
        !isBuilderExecutionClaimStale(execution.updatedAt, now),
    );
    if (activeExecutions.length > 0) {
      fail(
        "Cannot disconnect this source while a Builder execution is running or awaiting reconciliation.",
        { errorCode: "builder_execution_running", statusCode: 409 },
      );
    }
    if (source.sourceType === "github") {
      // Without the link, the pages are ordinary pages again and editable.
      await tx
        .update(schema.documents)
        .set({
          sourceMode: null,
          sourceKind: null,
          sourcePath: null,
          sourceRootPath: null,
          sourceUpdatedAt: null,
        })
        .where(
          and(
            eq(schema.documents.sourceMode, "github"),
            inArray(
              schema.documents.id,
              tx
                .select({ id: schema.contentDatabaseItems.documentId })
                .from(schema.contentDatabaseItems)
                .where(eq(schema.contentDatabaseItems.databaseId, databaseId)),
            ),
          ),
        );
    }
    await tx
      .delete(schema.contentDatabaseBodyHydrationQueue)
      .where(eq(schema.contentDatabaseBodyHydrationQueue.sourceId, sourceId));
    await tx
      .delete(schema.contentDatabaseSourceExecutionClaims)
      .where(
        eq(schema.contentDatabaseSourceExecutionClaims.sourceId, sourceId),
      );
    const deletedExecutions = await tx
      .delete(schema.contentDatabaseSourceExecutions)
      .where(eq(schema.contentDatabaseSourceExecutions.sourceId, sourceId))
      .returning({
        ownerEmail: schema.contentDatabaseSourceExecutions.ownerEmail,
        payloadJson: schema.contentDatabaseSourceExecutions.payloadJson,
      });
    for (const row of deletedExecutions) {
      const reference = builderExecutionPayloadReference(row.payloadJson);
      if (
        reference &&
        isBuilderPrivatePayloadBoundToSource(
          reference,
          row.ownerEmail,
          sourceId,
        )
      ) {
        deletedBlobReferences.add(reference);
        await enqueueBuilderPrivatePayloadCleanup(
          tx as unknown as ReturnType<typeof getDb>,
          reference,
        );
      }
    }
    await tx
      .delete(schema.contentDatabaseSourceChangeReviews)
      .where(eq(schema.contentDatabaseSourceChangeReviews.sourceId, sourceId));
    await tx
      .delete(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.sourceId, sourceId));
    const deletedRows = await tx
      .delete(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId))
      .returning({
        databaseItemId: schema.contentDatabaseSourceRows.databaseItemId,
        documentId: schema.contentDatabaseSourceRows.documentId,
      });
    await clearBuilderStatusValues(tx, {
      databaseId,
      documentIds: deletedRows
        .map((row) => row.documentId)
        .filter((documentId): documentId is string => !!documentId),
    });
    await resetBodyHydrationWithoutSource(
      tx,
      deletedRows.map((row) => row.databaseItemId),
      now,
    );
    await tx
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.sourceId, sourceId));
    await tx
      .delete(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, sourceId));
    if (source.sourceType === "builder-cms") {
      await removeBuilderStatusPropertyWithoutSource(tx, { databaseId, now });
    }
  });
  for (const reference of deletedBlobReferences) {
    await cleanupBuilderPrivatePayload(reference, "disconnected source");
  }
}

export default defineAction({
  description:
    "Disconnect a content collection from its current source. This removes source metadata, mappings, row identity, change sets, and execution records, but keeps the collection rows/pages and local properties.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceId: z
      .string()
      .optional()
      .describe(
        "Specific source to disconnect (e.g. a federated secondary). Defaults to the primary source.",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (
    args: DisconnectContentDatabaseSourceRequest,
    context,
  ): Promise<ContentDatabaseResponsePayload> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "editor");

    const db = getDb();
    if (args.sourceId) {
      const [target] = await db
        .select({ id: schema.contentDatabaseSources.id })
        .from(schema.contentDatabaseSources)
        .where(
          and(
            eq(schema.contentDatabaseSources.id, args.sourceId),
            eq(schema.contentDatabaseSources.databaseId, database.id),
          ),
        );
      if (target) await deleteSourceRecords(database.id, target.id);
      return contentDatabaseResponseForCaller(
        await getContentDatabaseResponse(database.id, {
          limit: 100,
          offset: 0,
        }),
        context,
      );
    }

    const source = await getExistingSource(database.id);
    if (source) {
      await deleteSourceRecords(database.id, source.id);
    }

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(database.id, { limit: 100, offset: 0 }),
      context,
    );
  },
  // Everyone reading the collection sees the source go, and a GitHub
  // collection's pages become editable for them too.
  changeResource: (_input, result) =>
    documentChangeResource(result.database.documentId),
});
