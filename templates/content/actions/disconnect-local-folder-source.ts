import { ActionContractError, defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { assertLocalFileLinkable } from "../server/lib/live-body-writer.js";
import {
  builderExecutionPayloadReference,
  cleanupBuilderPrivatePayload,
  enqueueBuilderPrivatePayloadCleanup,
  isBuilderPrivatePayloadBoundToSource,
} from "./_builder-cms-blob-custody.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import { LOCAL_FOLDER_SOURCE_TYPE } from "./_local-folder-source.js";
import { lockDocumentRows } from "./_row-lock-order.js";

export default defineAction({
  description:
    "Disconnect a local-folder source without deleting its local files or the SQL-backed Content pages it materialized.",
  schema: z.object({ sourceId: z.string().min(1) }),
  mcpTool: false,
  run: async ({ sourceId }) => {
    const db = getDb();
    const [target] = await db
      .select({
        source: schema.contentDatabaseSources,
        database: schema.contentDatabases,
      })
      .from(schema.contentDatabaseSources)
      .innerJoin(
        schema.contentDatabases,
        eq(
          schema.contentDatabases.id,
          schema.contentDatabaseSources.databaseId,
        ),
      )
      .where(eq(schema.contentDatabaseSources.id, sourceId));
    if (
      !target ||
      target.source.sourceType !== LOCAL_FOLDER_SOURCE_TYPE ||
      !target.database.spaceId
    ) {
      throw new ActionContractError(
        `Local folder source "${sourceId}" not found`,
        { errorCode: "LOCAL_FOLDER_SOURCE_NOT_FOUND", statusCode: 404 },
      );
    }
    await resolveContentSpaceAccess(target.database.spaceId, "editor");
    const spaceId = target.database.spaceId;
    let disconnectedDocuments = 0;
    const now = new Date().toISOString();
    const deletedBlobReferences = new Set<string>();

    await db.transaction(async (tx: any) => {
      // The folder's source first, as its sync and conflict resolution claim
      // it: a sync that holds it may still add rows this has to read.
      const [locked] = await tx
        .select({ id: schema.contentDatabaseSources.id })
        .from(schema.contentDatabaseSources)
        .where(
          and(
            eq(schema.contentDatabaseSources.id, sourceId),
            eq(
              schema.contentDatabaseSources.sourceType,
              LOCAL_FOLDER_SOURCE_TYPE,
            ),
          ),
        )
        .for("update");
      if (!locked) {
        throw new ActionContractError(
          `Local folder source "${sourceId}" was disconnected while this disconnect waited for it.`,
          { errorCode: "LOCAL_FOLDER_SOURCE_DISCONNECTED", statusCode: 409 },
        );
      }
      const rows = await tx
        .select({ documentId: schema.contentDatabaseSourceRows.documentId })
        .from(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId));
      const documentIds: string[] = [
        ...new Set<string>(rows.map((row: any) => String(row.documentId))),
      ];
      disconnectedDocuments = documentIds.length;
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
          await enqueueBuilderPrivatePayloadCleanup(tx, reference);
        }
      }
      await tx
        .delete(schema.contentDatabaseSourceExecutionClaims)
        .where(
          eq(schema.contentDatabaseSourceExecutionClaims.sourceId, sourceId),
        );
      await tx
        .delete(schema.contentDatabaseSourceChangeReviews)
        .where(
          eq(schema.contentDatabaseSourceChangeReviews.sourceId, sourceId),
        );
      await tx
        .delete(schema.contentDatabaseSourceChangeSets)
        .where(eq(schema.contentDatabaseSourceChangeSets.sourceId, sourceId));
      await tx
        .delete(schema.contentDatabaseBodyHydrationQueue)
        .where(eq(schema.contentDatabaseBodyHydrationQueue.sourceId, sourceId));
      await tx
        .delete(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.sourceId, sourceId));
      await tx
        .delete(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.sourceId, sourceId));
      await tx
        .delete(schema.contentDatabaseSources)
        .where(eq(schema.contentDatabaseSources.id, sourceId));
      // The pages in id order, as a sync takes them: the updates below would
      // lock them in scan order.
      await lockDocumentRows(tx, documentIds);
      type RemainingLocalRow = {
        documentId: string;
        sourceDisplayKey: string | null;
        sourceValuesJson: string | null;
        sourceTable: string;
      };
      const remainingLocalRows: RemainingLocalRow[] = documentIds.length
        ? await tx
            .select({
              documentId: schema.contentDatabaseSourceRows.documentId,
              sourceDisplayKey:
                schema.contentDatabaseSourceRows.sourceDisplayKey,
              sourceValuesJson:
                schema.contentDatabaseSourceRows.sourceValuesJson,
              sourceTable: schema.contentDatabaseSources.sourceTable,
            })
            .from(schema.contentDatabaseSourceRows)
            .innerJoin(
              schema.contentDatabaseSources,
              eq(
                schema.contentDatabaseSources.id,
                schema.contentDatabaseSourceRows.sourceId,
              ),
            )
            .where(
              and(
                inArray(
                  schema.contentDatabaseSourceRows.documentId,
                  documentIds,
                ),
                ne(schema.contentDatabaseSourceRows.sourceId, sourceId),
                eq(
                  schema.contentDatabaseSources.sourceType,
                  LOCAL_FOLDER_SOURCE_TYPE,
                ),
              ),
            )
            .orderBy(schema.contentDatabaseSources.id)
        : [];
      // A page in several remaining folders relinks to the first by id, the
      // one conflict resolution relinks it to.
      const remainingLocalRowByDocument = new Map<string, RemainingLocalRow>();
      for (const row of remainingLocalRows) {
        if (!remainingLocalRowByDocument.has(row.documentId)) {
          remainingLocalRowByDocument.set(row.documentId, row);
        }
      }
      const documentsToClear = documentIds.filter(
        (documentId) => !remainingLocalRowByDocument.has(documentId),
      );
      if (documentsToClear.length) {
        await tx
          .update(schema.documents)
          .set({
            sourceMode: "database",
            sourceKind: null,
            sourcePath: null,
            sourceRootPath: null,
            sourceUpdatedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              inArray(schema.documents.id, documentsToClear),
              eq(schema.documents.spaceId, spaceId),
            ),
          );
      }
      for (const [documentId, remaining] of remainingLocalRowByDocument) {
        const sourceValues = JSON.parse(remaining.sourceValuesJson || "{}") as {
          relativePath?: unknown;
        };
        const relativePath =
          typeof sourceValues.relativePath === "string"
            ? sourceValues.relativePath
            : remaining.sourceDisplayKey;
        // Another folder's row doesn't mean the page is still linked: a
        // Builder pull resets its source mode and leaves the rows.
        await assertLocalFileLinkable(documentId, { transaction: tx });
        await tx
          .update(schema.documents)
          .set({
            sourceMode: "local-files",
            sourceKind: "file",
            sourcePath: relativePath,
            sourceRootPath: remaining.sourceTable,
            sourceUpdatedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.documents.id, documentId),
              eq(schema.documents.spaceId, spaceId),
            ),
          );
      }
    });
    for (const reference of deletedBlobReferences) {
      await cleanupBuilderPrivatePayload(
        reference,
        "disconnected local folder source",
      );
    }
    await writeAppState("refresh-signal", { ts: Date.now() });
    return {
      success: true,
      sourceId,
      disconnectedDocuments,
      localFilesDeleted: 0,
    };
  },
});
