import { ActionContractError } from "@agent-native/core/action";
import { and, eq } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { cleanupBuilderPrivatePayload } from "./_builder-cms-blob-custody.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import { LOCAL_FOLDER_SOURCE_TYPE } from "./_local-folder-source.js";
import {
  deleteDocumentRootsRecursive,
  PermanentDeleteScopeChangedError,
} from "./delete-document.js";

type Db = ReturnType<typeof getDb>;
const MAX_DELETE_SCOPE_ATTEMPTS = 3;

async function deleteUserContentSpaceOnce(db: Db, spaceId: string) {
  const deletedBlobReferences = new Set<string>();
  const result = await db.transaction(async (tx) => {
    const scopedDb = tx as unknown as Db;
    const access = await resolveContentSpaceAccess(spaceId, "editor", {
      db: scopedDb,
    });
    if (access.role !== "owner") {
      throw new ActionContractError(
        "Only the workspace owner can delete this Content space.",
        { errorCode: "FORBIDDEN", statusCode: 403 },
      );
    }
    if (access.space.kind !== "user" && access.space.kind !== "source_backed") {
      throw new ActionContractError(
        "Personal and organization workspaces cannot be deleted.",
        { errorCode: "CONTENT_SPACE_NOT_DELETABLE", statusCode: 409 },
      );
    }

    const linkedLocalFolderSources = await scopedDb
      .select({ id: schema.contentDatabaseSources.id })
      .from(schema.contentDatabaseSources)
      .where(
        and(
          eq(
            schema.contentDatabaseSources.databaseId,
            access.space.filesDatabaseId,
          ),
          eq(
            schema.contentDatabaseSources.sourceType,
            LOCAL_FOLDER_SOURCE_TYPE,
          ),
        ),
      )
      .orderBy(schema.contentDatabaseSources.id)
      .for("update");
    if (linkedLocalFolderSources.length > 0) {
      throw new ActionContractError(
        "Disconnect the local-folder source before deleting this workspace.",
        { errorCode: "LOCAL_FOLDER_SOURCE_CONNECTED", statusCode: 409 },
      );
    }

    const [mapping] = await scopedDb
      .select()
      .from(schema.contentSpaceCatalogItems)
      .where(
        and(
          eq(schema.contentSpaceCatalogItems.spaceId, spaceId),
          eq(
            schema.contentSpaceCatalogItems.ownerEmail,
            access.authority.userEmail,
          ),
        ),
      );
    if (!mapping) throw new Error("Workspace catalog entry not found");

    const [filesDatabase] = await scopedDb
      .select({ documentId: schema.contentDatabases.documentId })
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.id, access.space.filesDatabaseId),
          eq(schema.contentDatabases.spaceId, spaceId),
          eq(schema.contentDatabases.systemRole, "files"),
        ),
      );
    if (!filesDatabase) throw new Error("Workspace Files database not found");

    await scopedDb
      .delete(schema.contentSpaceCatalogItems)
      .where(eq(schema.contentSpaceCatalogItems.id, mapping.id));
    const deletedDocuments = await deleteDocumentRootsRecursive(
      scopedDb,
      [mapping.documentId, filesDatabase.documentId],
      access.space.ownerEmail,
      deletedBlobReferences,
    );

    const remainingDocuments = await scopedDb
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.spaceId, spaceId),
          eq(schema.documents.ownerEmail, access.space.ownerEmail),
        ),
      );
    if (remainingDocuments.length > 0) {
      throw new Error(
        "Workspace contains content outside its canonical Files database",
      );
    }

    await scopedDb
      .delete(schema.contentSpaces)
      .where(eq(schema.contentSpaces.id, spaceId));

    return {
      spaceId,
      deletedDocuments: deletedDocuments.length,
    };
  });
  for (const reference of deletedBlobReferences) {
    await cleanupBuilderPrivatePayload(reference, "deleted workspace source");
  }
  return result;
}

export async function deleteUserContentSpace(db: Db, spaceId: string) {
  for (let attempt = 1; attempt <= MAX_DELETE_SCOPE_ATTEMPTS; attempt += 1) {
    try {
      return await deleteUserContentSpaceOnce(db, spaceId);
    } catch (error) {
      if (
        !(error instanceof PermanentDeleteScopeChangedError) ||
        attempt === MAX_DELETE_SCOPE_ATTEMPTS
      ) {
        throw error;
      }
    }
  }
  throw new Error("Workspace deletion did not complete.");
}
