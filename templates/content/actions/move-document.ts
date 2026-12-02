import {
  ActionContractError,
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import type { Visibility } from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  assertDocumentMetadataDatabaseScope,
  lockDocumentMetadataDatabase,
  nextDocumentMetadataUpdatedAt,
} from "../server/lib/document-metadata-updated-at.js";
import {
  parseDocumentFavorite,
  parseDocumentHideFromSearch,
} from "../server/lib/documents.js";
import { assertEditableDocument } from "./_document-edit-mutation.js";
import { assertDocumentMutationAccess } from "./_document-mutation-access.js";
import {
  assertLocalFolderAllowsPageEdit,
  assertSourceAllowsPageEdit,
  linkedNestedLocalFile,
} from "./_document-source.js";
import { movePageToSpace } from "./_move-page-to-space.js";
import {
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import { lockDocumentRows, lockOwnerPageTree } from "./_row-lock-order.js";

async function assertParentIsNotDescendant({
  db,
  ownerEmail,
  id,
  parentId,
}: {
  db: ReturnType<typeof getDb>;
  ownerEmail: string;
  id: string;
  parentId: string | null | undefined;
}) {
  // Walks up from the new parent, one query per level rather than one per
  // page under the moved page: this runs while the move holds its locks.
  const visited = new Set<string>();
  let currentId = parentId ?? null;
  while (currentId && !visited.has(currentId)) {
    if (currentId === id) {
      throw new ActionContractError(
        "A document cannot be moved under one of its children",
        { errorCode: "DOCUMENT_MOVE_UNDER_DESCENDANT", statusCode: 400 },
      );
    }
    visited.add(currentId);
    const [current] = await db
      .select({ parentId: schema.documents.parentId })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, currentId),
          eq(schema.documents.ownerEmail, ownerEmail),
        ),
      );
    currentId = current?.parentId ?? null;
  }
}

async function preflightBlockDatabaseOwnershipClearance({
  db,
  documentId,
  ownerEmail,
  parentId,
}: {
  db: ReturnType<typeof getDb>;
  documentId: string;
  ownerEmail: string;
  parentId: string | null;
}): Promise<string | null> {
  const [database] = await db
    .select({
      id: schema.contentDatabases.id,
      ownerDocumentId: schema.contentDatabases.ownerDocumentId,
    })
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.documentId, documentId),
        eq(schema.contentDatabases.ownerEmail, ownerEmail),
      ),
    );

  if (!database?.ownerDocumentId || database.ownerDocumentId === parentId) {
    return null;
  }

  await assertDocumentMutationAccess(
    database.ownerDocumentId,
    "editor",
    "ownerDocumentId",
  );
  return database.id;
}

async function clearBlockDatabaseOwnership({
  db,
  databaseId,
  ownerEmail,
  updatedAt,
}: {
  db: Pick<ReturnType<typeof getDb>, "update">;
  databaseId: string;
  ownerEmail: string;
  updatedAt: string;
}) {
  await db
    .update(schema.contentDatabases)
    .set({
      ownerDocumentId: null,
      ownerBlockId: null,
      updatedAt,
    })
    .where(
      and(
        eq(schema.contentDatabases.id, databaseId),
        eq(schema.contentDatabases.ownerEmail, ownerEmail),
      ),
    );
}

function sameRootSection(
  left: { visibility: Visibility; orgId?: string | null },
  right: { visibility: Visibility; orgId?: string | null },
) {
  return left.visibility === right.visibility && left.orgId === right.orgId;
}

function rootSectionFilter(document: {
  visibility: Visibility;
  orgId?: string | null;
}) {
  return and(
    eq(schema.documents.visibility, document.visibility),
    document.orgId
      ? eq(schema.documents.orgId, document.orgId)
      : sql`${schema.documents.orgId} IS NULL`,
  );
}

function selectSiblings({
  db,
  ownerEmail,
  parentId,
  rootSection,
}: {
  db: ReturnType<typeof getDb>;
  ownerEmail: string;
  parentId: string | null;
  rootSection: { visibility: Visibility; orgId?: string | null };
}) {
  return db
    .select({
      id: schema.documents.id,
      position: schema.documents.position,
      title: schema.documents.title,
    })
    .from(schema.documents)
    .where(
      parentId
        ? and(
            eq(schema.documents.ownerEmail, ownerEmail),
            eq(schema.documents.parentId, parentId),
          )
        : and(
            eq(schema.documents.ownerEmail, ownerEmail),
            rootSectionFilter(rootSection),
            sql`parent_id IS NULL`,
          ),
    );
}

function siblingsInOrder(
  siblings: Array<{ id: string; position: number; title: string }>,
) {
  return [...siblings].sort(
    (a, b) =>
      a.position - b.position ||
      a.title.localeCompare(b.title) ||
      a.id.localeCompare(b.id),
  );
}

async function resolveSiblingPositionsAfterMove({
  db,
  ownerEmail,
  id,
  parentId,
  rootSection,
  position,
}: {
  db: ReturnType<typeof getDb>;
  ownerEmail: string;
  id: string;
  parentId: string | null;
  rootSection: { visibility: Visibility; orgId?: string | null };
  position: number;
}) {
  const siblings = await selectSiblings({
    db,
    ownerEmail,
    parentId,
    rootSection,
  });
  const siblingsWithoutActive = siblingsInOrder(
    siblings.filter((document) => document.id !== id),
  );
  const nextIndex = Math.max(
    0,
    Math.min(position, siblingsWithoutActive.length),
  );
  siblingsWithoutActive.splice(nextIndex, 0, {
    id,
    position: nextIndex,
    title: "",
  });
  return siblingsWithoutActive.map((document, index) => ({
    id: document.id,
    position: index,
  }));
}

function documentMoveResult(doc: typeof schema.documents.$inferSelect) {
  return {
    id: doc.id,
    urlPath: `/page/${doc.id}`,
    spaceId: doc.spaceId,
    parentId: doc.parentId,
    title: doc.title,
    content: doc.content,
    icon: doc.icon,
    position: doc.position,
    isFavorite: parseDocumentFavorite(doc.isFavorite),
    hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
    visibility: doc.visibility,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export default defineAction({
  description:
    "Move a document to a parent and/or position in the page tree. Pass spaceId to move the page and all its sub-pages into another Content space: the caller becomes the owner, access resets to the destination's (org-wide for an organization space, private otherwise, or the new parent's sharing), and existing shares and public access are removed. Collections in the moved pages, including a collection moved by its own page id, go with them in place, keeping their ids, rows, properties, values, row order and views. Refused with a reason: a page or collection with webhooks; a collection linked to an outside source or related to a collection that isn't moving; a collection row without its collection; local-folder files; and Notion- or Builder-linked pages.",
  schema: z.object({
    id: z.string().optional().describe("Document ID (required)"),
    parentId: z
      .string()
      .nullable()
      .optional()
      .describe(
        "New parent document ID, or null to move to the root. Use an id from a prior action result or <current-screen>; to file a page under a page that does not exist yet, create that parent first and use the returned id.",
      ),
    position: z.coerce
      .number()
      .int()
      .optional()
      .describe("Sort position among siblings"),
    spaceId: z
      .string()
      .optional()
      .describe(
        "Destination Content space ID from list-content-spaces. When it differs from the page's space, the page and its sub-pages move there, at the top level or under parentId (a page in that space you own).",
      ),
  }),
  needsApproval: ({ spaceId }, ctx) =>
    spaceId !== undefined && isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args) => {
    const id = args.id;
    if (!id)
      fail("--id is required", { errorCode: "action_invalid_parameters" });
    if (
      args.parentId === undefined &&
      args.position === undefined &&
      args.spaceId === undefined
    ) {
      fail("--parentId, --position, or --spaceId is required", {
        errorCode: "action_invalid_parameters",
      });
    }
    if (args.parentId === id) {
      throw new ActionContractError("A document cannot be moved under itself", {
        errorCode: "DOCUMENT_MOVE_UNDER_DESCENDANT",
        statusCode: 400,
      });
    }

    const access = await assertDocumentMutationAccess(id, "editor", "id");
    const existing = access.resource;
    if (
      (args.spaceId && args.spaceId !== existing.spaceId) ||
      (args.parentId !== undefined && args.parentId !== existing.parentId)
    ) {
      assertSourceAllowsPageEdit(existing, "move");
      await assertLocalFolderAllowsPageEdit(existing, "move");
    }
    const ownerEmail = existing.ownerEmail as string;
    const db = getDb();

    if (args.spaceId && args.spaceId !== existing.spaceId) {
      const { document: doc, titleFlush } = await movePageToSpace({
        root: existing as any,
        spaceId: args.spaceId,
        parentId: args.parentId ?? null,
      });
      await writeAppState("refresh-signal", { ts: Date.now() });
      return {
        ...documentMoveResult(doc),
        ...(titleFlush ? { titleFlush } : {}),
      };
    }

    const updatedAt = new Date().toISOString();
    const updates: Record<string, unknown> = {
      updatedAt,
    };

    if (args.parentId !== undefined) {
      if (args.parentId) {
        const parentAccess = await assertDocumentMutationAccess(
          args.parentId,
          "editor",
          "parentId",
        );
        if (parentAccess.resource.ownerEmail !== ownerEmail) {
          throw new ActionContractError(
            "Parent document must belong to the same owner",
            { errorCode: "PARENT_OWNER_MISMATCH", statusCode: 409 },
          );
        }
        if (parentAccess.resource.spaceId !== existing.spaceId) {
          throw new ActionContractError(
            "Parent document must be in the same Content space",
            { errorCode: "PARENT_SPACE_MISMATCH", statusCode: 409 },
          );
        }
        if (!sameRootSection(parentAccess.resource, existing)) {
          throw new ActionContractError(
            "Parent document must be in the same section",
            { errorCode: "PARENT_SECTION_MISMATCH", statusCode: 409 },
          );
        }
        await assertParentIsNotDescendant({
          db,
          ownerEmail,
          id,
          parentId: args.parentId,
        });
      }
      updates.parentId = args.parentId;
    }

    const targetParentId =
      args.parentId !== undefined ? args.parentId : existing.parentId;
    if (args.parentId !== undefined) {
      await preflightBlockDatabaseOwnershipClearance({
        db,
        documentId: id,
        ownerEmail,
        parentId: args.parentId,
      });
    }
    let normalizedSiblingPositions: Array<{
      id: string;
      position: number;
    }> | null = null;
    let appendToParent = false;

    const runMoveTransaction = () =>
      db.transaction(async (tx) => {
        let blockDatabaseIdToDetach: string | null = null;
        // The renumbering was read before these locks. A sibling that left,
        // joined or was reordered since would get a position from the old
        // order.
        const assertSiblingsUnchanged = async () => {
          if (!normalizedSiblingPositions) return;
          const expected = normalizedSiblingPositions
            .map((document) => document.id)
            .filter((siblingId) => siblingId !== id);
          const current = siblingsInOrder(
            await selectSiblings({
              db: tx,
              ownerEmail,
              parentId: targetParentId,
              rootSection: existing,
            }),
          )
            .map((document) => document.id)
            .filter((siblingId) => siblingId !== id);
          if (
            current.length !== expected.length ||
            current.some((siblingId, index) => siblingId !== expected[index])
          ) {
            throw new ActionContractError(
              "The document's move scope changed. Read it again and retry.",
              { errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED", statusCode: 409 },
            );
          }
        };
        // A reorder keeps the page's parent, so it must still be the one the
        // renumbering was read under.
        const assertPageInScope = async () => {
          const current = (
            await assertDocumentMutationAccess(id, "editor", "id")
          ).resource;
          assertEditableDocument(current);
          if (
            args.parentId !== undefined &&
            args.parentId !== current.parentId
          ) {
            const linked = await tx
              .select({ id: schema.documents.id })
              .from(schema.documents)
              .where(
                and(eq(schema.documents.id, id), linkedNestedLocalFile(tx)),
              )
              .limit(1);
            if (linked.length > 0) {
              throw new ActionContractError(
                "This page follows a file in a local subfolder, so it stays in that folder.",
                { errorCode: "LOCAL_FOLDER_FILE_MOVE", statusCode: 409 },
              );
            }
          }
          if (
            current.ownerEmail !== ownerEmail ||
            current.spaceId !== existing.spaceId ||
            !sameRootSection(current, existing) ||
            (args.parentId === undefined &&
              (current.parentId ?? null) !== (existing.parentId ?? null))
          ) {
            throw new ActionContractError(
              "The document's move scope changed. Read it again and retry.",
              { errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED", statusCode: 409 },
            );
          }
          return current;
        };
        // The moved page, its new parent and every sibling it renumbers, in
        // id order. Locking the parent makes a concurrent Trash or delete of
        // it finish first, so the check below sees it.
        const pageIds = [
          id,
          ...(args.parentId ? [args.parentId] : []),
          ...(normalizedSiblingPositions ?? []).map((document) => document.id),
        ];
        if (args.parentId !== undefined) {
          await lockOwnerPageTree(tx, ownerEmail);
          const lockedDatabaseId = await lockDocumentMetadataDatabase({
            db: tx,
            documentId: id,
            ownerEmail,
          });
          await lockDocumentRows(tx, pageIds);
          await assertSiblingsUnchanged();
          const current = await assertPageInScope();
          if (args.parentId) {
            const [parent] = await tx
              .select({
                trashedAt: schema.documents.trashedAt,
                spaceId: schema.documents.spaceId,
                visibility: schema.documents.visibility,
                orgId: schema.documents.orgId,
              })
              .from(schema.documents)
              .where(
                and(
                  eq(schema.documents.id, args.parentId),
                  eq(schema.documents.ownerEmail, ownerEmail),
                ),
              );
            if (!parent || parent.trashedAt) {
              throw new ActionContractError("Parent document not found.", {
                errorCode: "DOCUMENT_NOT_FOUND",
                statusCode: 404,
              });
            }
            if (
              parent.spaceId !== existing.spaceId ||
              !sameRootSection(parent, existing)
            ) {
              throw new ActionContractError(
                "The document's move scope changed. Read it again and retry.",
                { errorCode: "DOCUMENT_MOVE_SCOPE_CHANGED", statusCode: 409 },
              );
            }
            await assertParentIsNotDescendant({
              db: tx,
              ownerEmail,
              id,
              parentId: args.parentId,
            });
          }
          if (appendToParent) {
            // Read under the page-tree lock every reparent takes, so two
            // appends to one parent can't both take the same last position.
            const [last] = await tx
              .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
              .from(schema.documents)
              .where(
                args.parentId
                  ? and(
                      eq(schema.documents.ownerEmail, ownerEmail),
                      eq(schema.documents.parentId, args.parentId),
                    )
                  : and(
                      eq(schema.documents.ownerEmail, ownerEmail),
                      rootSectionFilter(existing),
                      sql`parent_id IS NULL`,
                    ),
              );
            updates.position = nextAppendPosition(last?.max);
          }
          await assertDocumentMetadataDatabaseScope({
            db: tx,
            documentId: id,
            ownerEmail,
            lockedDatabaseId,
          });
          blockDatabaseIdToDetach =
            await preflightBlockDatabaseOwnershipClearance({
              db: tx,
              documentId: id,
              ownerEmail,
              parentId: args.parentId,
            });
          if (lockedDatabaseId !== null) {
            updates.updatedAt = await nextDocumentMetadataUpdatedAt({
              db: tx,
              documentId: id,
              ownerEmail,
              lockedDatabaseId,
              currentUpdatedAt: current.updatedAt,
            });
            await tx
              .update(schema.contentDatabases)
              .set({ updatedAt: updates.updatedAt as string })
              .where(
                and(
                  eq(schema.contentDatabases.id, lockedDatabaseId),
                  eq(schema.contentDatabases.ownerEmail, ownerEmail),
                ),
              );
          }
        } else {
          await lockDocumentRows(tx, pageIds);
          await assertSiblingsUnchanged();
          await assertPageInScope();
        }
        await tx
          .update(schema.documents)
          .set(updates)
          .where(
            and(
              eq(schema.documents.id, id),
              eq(schema.documents.ownerEmail, ownerEmail),
            ),
          );

        if (args.parentId !== undefined && blockDatabaseIdToDetach) {
          await clearBlockDatabaseOwnership({
            db: tx,
            databaseId: blockDatabaseIdToDetach,
            ownerEmail,
            updatedAt: updates.updatedAt as string,
          });
        }

        if (normalizedSiblingPositions) {
          for (const document of normalizedSiblingPositions) {
            await tx
              .update(schema.documents)
              .set({ position: document.position })
              .where(
                and(
                  eq(schema.documents.id, document.id),
                  eq(schema.documents.ownerEmail, ownerEmail),
                ),
              );
          }
        }
      });

    if (args.position !== undefined) {
      // Resequencing reads every current sibling under the target parent,
      // computes a full renumbering with the moved document inserted, then
      // writes that renumbering. That read-then-write is exactly as racy as
      // the append path below: two concurrent moves/reparents into the same
      // parent can each read the same pre-move snapshot and then each commit
      // a full-but-stale renumbering, silently clobbering the other move or
      // leaving a document's new position colliding with one a concurrent
      // append/reparent just claimed. Serialize the read through the write
      // under the SAME per-(owner, parent) lock the append branch uses so an
      // append and a reorder/reparent into one parent can't race each other
      // either (see _position-utils.ts).
      await withPositionLock(
        documentsPositionScope(ownerEmail, targetParentId),
        async () => {
          normalizedSiblingPositions = await resolveSiblingPositionsAfterMove({
            db,
            ownerEmail,
            id,
            parentId: targetParentId,
            rootSection: existing,
            position: args.position!,
          });
          updates.position =
            normalizedSiblingPositions?.find((document) => document.id === id)
              ?.position ?? args.position;
          await runMoveTransaction();
        },
      );
    } else if (args.parentId !== undefined) {
      appendToParent = true;
      await withPositionLock(
        documentsPositionScope(ownerEmail, args.parentId),
        runMoveTransaction,
      );
    } else {
      await runMoveTransaction();
    }

    const [doc] = await db
      .select()
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, id),
          eq(schema.documents.ownerEmail, ownerEmail),
        ),
      );

    await writeAppState("refresh-signal", { ts: Date.now() });

    return documentMoveResult(doc);
  },
});
