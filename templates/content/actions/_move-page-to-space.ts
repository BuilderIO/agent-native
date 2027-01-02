import { ActionContractError } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import type { EmbedVisibility } from "@agent-native/core/shared";
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  assertAnalyticsSourcesFitAudience,
  assertAnalyticsTablesFitAudience,
  sharesAudience,
  widerAudience,
} from "../server/lib/analytics-chart-sharing.js";
import { blocksFieldId } from "../shared/blocks-field-identity.js";
import { reconcileDocuments } from "./_content-files.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import { resolveContentSpaceTarget } from "./_content-space-target.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import { saveOpenEditorTitles } from "./_document-flush.js";
import { assertDocumentMutationAccess } from "./_document-mutation-access.js";
import {
  assertSubtreeCanChangeSpace,
  loadPageSubtree,
  type PageSubtreeDocument,
} from "./_page-subtree.js";
import {
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import {
  lockDocumentRows,
  lockOwnerPageTree,
  sortRowIds,
} from "./_row-lock-order.js";
import {
  lockCollectionsForSpaceMove,
  moveCollectionsToSpace,
  readCollectionsForSpaceMove,
} from "./_space-move-collections.js";

type ContentDb = ReturnType<typeof getDb>;
type ContentTx = Parameters<Parameters<ContentDb["transaction"]>[0]>[0];
type FilesForMove = Awaited<ReturnType<typeof readFilesForMove>>;

function groups<T>(values: T[], size = 90): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

function contractError(message: string, errorCode: string, statusCode = 409) {
  return new ActionContractError(message, { errorCode, statusCode });
}

/**
 * A page's webhook keeps the owner and workspace it was added under, where its
 * signing secret is stored, so a page with one stays put, as a collection with
 * one does. Adding a page webhook locks the page and checks again, so one
 * can't land between this check, under the move's locks, and the move.
 */
async function assertNoPageWebhooks(db: ContentDb, ids: string[]) {
  for (const idGroup of groups(ids)) {
    const webhooks = await db
      .select({ id: schema.contentWebhooks.id })
      .from(schema.contentWebhooks)
      .where(
        and(
          eq(schema.contentWebhooks.scopeType, "document"),
          inArray(schema.contentWebhooks.scopeId, idGroup),
        ),
      )
      .limit(1);
    if (webhooks.length > 0) {
      throw contractError(
        "Pages with webhooks can't move to another workspace. Remove the webhooks first.",
        "PAGE_HAS_WEBHOOKS",
      );
    }
  }
}

async function rekeyPrimaryBlocksFields(args: {
  tx: ContentTx;
  documentIds: string[];
  fromPropertyId: string | null;
  toPropertyId: string | null;
  ownerEmail: string;
  now: string;
}) {
  const { tx, fromPropertyId, toPropertyId } = args;
  if (!fromPropertyId || !toPropertyId || fromPropertyId === toPropertyId) {
    return;
  }
  for (const documentId of args.documentIds) {
    const fromFieldId = blocksFieldId(documentId, fromPropertyId);
    const toFieldId = blocksFieldId(documentId, toPropertyId);
    const [field] = await tx
      .select()
      .from(schema.documentBlockFields)
      .where(eq(schema.documentBlockFields.id, fromFieldId));
    if (!field) continue;
    await tx
      .delete(schema.documentBlocks)
      .where(eq(schema.documentBlocks.fieldId, toFieldId));
    await tx
      .delete(schema.documentBlockFields)
      .where(eq(schema.documentBlockFields.id, toFieldId));
    await tx.insert(schema.documentBlockFields).values({
      ...field,
      id: toFieldId,
      propertyId: toPropertyId,
      ownerEmail: args.ownerEmail,
      updatedAt: args.now,
    });
    await tx
      .update(schema.documentBlocks)
      .set({ fieldId: toFieldId, ownerEmail: args.ownerEmail })
      .where(eq(schema.documentBlocks.fieldId, fromFieldId));
    await tx
      .delete(schema.documentBlockFields)
      .where(eq(schema.documentBlockFields.id, fromFieldId));
  }
}

async function membershipIdsOf(tx: ContentDb, documentIds: string[]) {
  const membershipIds: string[] = [];
  for (const idGroup of groups(documentIds)) {
    const memberships: Array<{ id: string }> = await tx
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(inArray(schema.contentDatabaseItems.documentId, idGroup));
    membershipIds.push(...memberships.map((membership) => membership.id));
  }
  return membershipIds;
}

async function readLockedPages(tx: ContentDb, ids: string[]) {
  const pages: PageSubtreeDocument[] = [];
  for (const idGroup of groups(ids)) {
    // guard:allow-unscoped — re-reads pages the move already access-checked and holds locked.
    pages.push(
      ...(await tx
        .select()
        .from(schema.documents)
        .where(inArray(schema.documents.id, idGroup))),
    );
  }
  return pages;
}

/**
 * The two spaces' Files databases and the old one's properties, which the move
 * rekeys and reconciles. Refuses a subtree with content in the old space's
 * extra Files fields, which the move can't carry yet.
 */
async function readFilesForMove(
  db: ContentDb,
  args: {
    fromSpaceId: string | null;
    toSpaceId: string;
    spaceIds: string[];
    ids: string[];
  },
) {
  const filesDatabases = await db
    .select()
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.systemRole, "files"),
        inArray(schema.contentDatabases.spaceId, args.spaceIds),
      ),
    );
  const fromFiles = filesDatabases.find(
    (database) => database.spaceId === args.fromSpaceId,
  );
  const toFiles = filesDatabases.find(
    (database) => database.spaceId === args.toSpaceId,
  );
  if (!toFiles) {
    throw contractError(
      "Content space has no Files database",
      "SPACE_FILES_MISSING",
    );
  }
  const fromFilesPropertyIds = fromFiles
    ? (
        await db
          .select({ id: schema.documentPropertyDefinitions.id })
          .from(schema.documentPropertyDefinitions)
          .where(
            eq(schema.documentPropertyDefinitions.databaseId, fromFiles.id),
          )
      ).map((property) => property.id)
    : [];
  if (fromFilesPropertyIds.length > 0) {
    for (const idGroup of groups(args.ids)) {
      const [extraContent] = await db
        .select({ id: schema.documentBlockFieldContents.id })
        .from(schema.documentBlockFieldContents)
        .where(
          and(
            inArray(schema.documentBlockFieldContents.documentId, idGroup),
            inArray(
              schema.documentBlockFieldContents.propertyId,
              fromFilesPropertyIds,
            ),
            ne(schema.documentBlockFieldContents.content, ""),
          ),
        )
        .limit(1);
      if (extraContent) {
        throw contractError(
          "Pages with content in this workspace's extra Files fields can't move to another workspace yet.",
          "PAGE_HAS_FILES_BLOCKS_FIELDS",
        );
      }
    }
  }
  return { fromFiles, toFiles, fromFilesPropertyIds };
}

/** A page read under the root that has since left it would move with it. */
function pagesLeftSubtree(
  lockedPages: PageSubtreeDocument[],
  rootId: string,
  ids: string[],
) {
  const idSet = new Set(ids);
  const pages = new Map(lockedPages.map((page) => [page.id, page]));
  return ids.some((id) => {
    if (id === rootId) return false;
    const page = pages.get(id);
    return (
      !page ||
      !(
        (page.parentId && idSet.has(page.parentId)) ||
        (page.trashParentId && idSet.has(page.trashParentId))
      )
    );
  });
}

/**
 * Locks a move between spaces in the global order and re-checks what the move
 * read before it. The pages leave their owner's tree for the mover's, so a
 * move the other way could close a cycle through either tree. Edits lock a
 * page's Files membership before the page, and this move deletes it.
 */
async function lockMoveBetweenSpaces(args: {
  tx: ContentDb;
  root: PageSubtreeDocument;
  ids: string[];
  spaceId: string;
  parentId: string | null;
  userEmail: string;
  confirmedTitles: ReadonlyMap<string, string>;
  files: FilesForMove;
  filesSpaceIds: string[];
  collectionIds: string[];
}) {
  const { tx, root, ids, spaceId, parentId, userEmail, confirmedTitles } = args;
  for (const ownerEmail of sortRowIds([root.ownerEmail as string, userEmail])) {
    await lockOwnerPageTree(tx, ownerEmail);
  }
  await lockCollectionsForSpaceMove(tx, args.collectionIds);
  const membershipIds = await membershipIdsOf(tx, ids);
  await lockDatabaseMemberships(tx, membershipIds);
  await lockDocumentRows(tx, parentId ? [...ids, parentId] : ids);
  const lockedMembershipIds = new Set(membershipIds);
  const lockedPages = await readLockedPages(tx, ids);
  if (
    (await membershipIdsOf(tx, ids)).some(
      (id) => !lockedMembershipIds.has(id),
    ) ||
    pagesLeftSubtree(lockedPages, root.id, ids)
  ) {
    throw contractError(
      "This page changed while it was being moved. Try again.",
      "PAGE_SUBTREE_CHANGED",
    );
  }
  // A title saved after its editors confirmed theirs means one of them may
  // still hold a newer title the move would take from it.
  const retitled = lockedPages.find(
    (page) =>
      confirmedTitles.has(page.id) &&
      confirmedTitles.get(page.id) !== page.title,
  );
  if (retitled) {
    throw new ActionContractError(
      `The title of page ${retitled.id} changed after its open editor saved it. Nothing moved; try again.`,
      {
        errorCode: "PAGE_TITLE_CHANGED",
        statusCode: 409,
        details: { documentId: retitled.id, retryable: true },
      },
    );
  }
  // The checks before the open editors saved their titles read the
  // destination and the Files fields, which could have changed since.
  let files = args.files;
  if (confirmedTitles.size > 0) {
    await resolveContentSpaceAccess(spaceId, "contributor", { db: tx });
    files = await readFilesForMove(tx, {
      fromSpaceId: root.spaceId,
      toSpaceId: spaceId,
      spaceIds: args.filesSpaceIds,
      ids,
    });
  }
  // A page turned into a collection while the move waited holds a collection
  // the move didn't lock, and a row or relation added meanwhile could tie a
  // moving collection to one that stays.
  await assertSubtreeCanChangeSpace(tx, lockedPages, { collectionsMove: true });
  await assertNoPageWebhooks(tx, ids);
  const lockedCollectionIds = new Set(args.collectionIds);
  const collections = await readCollectionsForSpaceMove(tx, ids, {
    recheck: true,
  });
  if (
    collections.some((collection) => !lockedCollectionIds.has(collection.id))
  ) {
    throw contractError(
      "A collection was added to this page while it was being moved. Nothing moved; try again.",
      "PAGE_CONTAINS_COLLECTION",
    );
  }
  if (collections.length !== lockedCollectionIds.size) {
    throw contractError(
      "This page changed while it was being moved. Try again.",
      "PAGE_SUBTREE_CHANGED",
    );
  }

  const [current] = await tx
    .select({
      spaceId: schema.documents.spaceId,
      ownerEmail: schema.documents.ownerEmail,
      trashedAt: schema.documents.trashedAt,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, root.id));
  if (!current || current.trashedAt) {
    throw contractError("Document not found.", "DOCUMENT_NOT_FOUND", 404);
  }
  if (
    current.spaceId !== root.spaceId ||
    current.ownerEmail !== root.ownerEmail
  ) {
    throw contractError(
      "The document's move scope changed. Read it again and retry.",
      "DOCUMENT_MOVE_SCOPE_CHANGED",
    );
  }
  // The move gives every page to the mover and drops its shares, which a
  // revoke's own access check reads, so access is read again under the locks.
  // A page the mover owns skips it: the check returns owner before reading
  // any share, and only a write that waits on this page's lock changes owner.
  const moverEmail = getRequestUserEmail()?.trim().toLowerCase();
  const pages = new Map(lockedPages.map((page) => [page.id, page]));
  for (const id of ids) {
    const ownerEmail = pages.get(id)?.ownerEmail?.trim().toLowerCase();
    if (moverEmail && ownerEmail === moverEmail) continue;
    await assertDocumentMutationAccess(id, "editor", "id");
  }
  if (!parentId) return { parent: null, files, pages: lockedPages };
  const [parent] = await tx
    .select({
      spaceId: schema.documents.spaceId,
      ownerEmail: schema.documents.ownerEmail,
      trashedAt: schema.documents.trashedAt,
      orgId: schema.documents.orgId,
      visibility: schema.documents.visibility,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, parentId));
  if (!parent) {
    throw contractError(
      "Parent document not found.",
      "DOCUMENT_NOT_FOUND",
      404,
    );
  }
  if (parent.trashedAt) {
    throw contractError("Parent document is in Trash", "PARENT_TRASHED");
  }
  if (parent.spaceId !== spaceId || parent.ownerEmail !== userEmail) {
    throw contractError(
      "The document's move scope changed. Read it again and retry.",
      "DOCUMENT_MOVE_SCOPE_CHANGED",
    );
  }
  return { parent, files, pages: lockedPages };
}

export async function movePageToSpace(args: {
  root: PageSubtreeDocument;
  spaceId: string;
  parentId: string | null;
}) {
  const { root, spaceId, parentId } = args;
  const userEmail = getRequestUserEmail();
  if (!userEmail) throw new Error("no authenticated user");
  const db = getDb();

  await resolveContentSpaceTarget({
    db,
    userEmail,
    spaceId,
    requiredRole: "contributor",
  });
  const spaces = await db
    .select()
    .from(schema.contentSpaces)
    .where(
      inArray(
        schema.contentSpaces.id,
        [spaceId, root.spaceId].filter((id): id is string => Boolean(id)),
      ),
    );
  const destination = spaces.find((space) => space.id === spaceId);
  if (!destination || destination.archivedAt) {
    throw contractError("Content space not found", "SPACE_NOT_FOUND", 404);
  }
  if (destination.kind === "source_backed") {
    throw contractError(
      "Pages can't be moved into a local folder workspace.",
      "SPACE_SOURCE_BACKED",
    );
  }

  const subtree = await loadPageSubtree(db, root, { includeTrashed: true });
  for (const document of subtree.slice(1)) {
    await assertDocumentMutationAccess(document.id, "editor", "id");
  }
  await assertSubtreeCanChangeSpace(db, subtree, { collectionsMove: true });
  const ids = subtree.map((document) => document.id);
  await assertNoPageWebhooks(db, ids);
  const collectionIds = (await readCollectionsForSpaceMove(db, ids)).map(
    (collection) => collection.id,
  );

  let orgId = destination.orgId ?? null;
  let visibility: "private" | "org" | "public" = orgId ? "org" : "private";
  let parentShares: Array<typeof schema.documentShares.$inferSelect> = [];
  if (parentId) {
    const parent = (
      await assertDocumentMutationAccess(parentId, "editor", "parentId")
    ).resource as PageSubtreeDocument;
    if (parent.spaceId !== spaceId) {
      throw contractError(
        "Parent document must be in the destination Content space",
        "PARENT_SPACE_MISMATCH",
      );
    }
    if (parent.ownerEmail !== userEmail) {
      throw contractError(
        "In another workspace, a page can only be moved to the top level or under a page you own.",
        "PARENT_OWNER_MISMATCH",
      );
    }
    if (parent.trashedAt) {
      throw contractError("Parent document is in Trash", "PARENT_TRASHED");
    }
  }

  const filesSpaceIds = spaces.map((space) => space.id);
  const filesBeforeTitles = await readFilesForMove(db, {
    fromSpaceId: root.spaceId,
    toSpaceId: spaceId,
    spaceIds: filesSpaceIds,
    ids,
  });

  // The move takes these pages from the editors who lose access with it, so
  // their open editors save the titles first. The locks below refuse a
  // subtree or a title that changed since they did.
  const titleFlush = await saveOpenEditorTitles(ids);
  const confirmedTitles = new Map(
    (titleFlush?.pages ?? []).flatMap((page) =>
      page.confirmedTitle === undefined
        ? []
        : [[page.documentId, page.confirmedTitle] as const],
    ),
  );
  const now = new Date().toISOString();
  await withPositionLock(
    documentsPositionScope(userEmail, parentId),
    async () => {
      await db.transaction(async (tx) => {
        const { parent, files, pages } = await lockMoveBetweenSpaces({
          tx: tx as unknown as ContentDb,
          root,
          ids,
          spaceId,
          parentId,
          userEmail,
          confirmedTitles,
          files: filesBeforeTitles,
          filesSpaceIds,
          collectionIds,
        });
        const { fromFiles, toFiles, fromFilesPropertyIds } = files;
        // Read under the parent's lock: the subtree takes the parent's access.
        if (parent && parentId) {
          orgId = parent.orgId ?? null;
          visibility = parent.visibility as typeof visibility;
          parentShares = await tx
            .select()
            .from(schema.documentShares)
            .where(eq(schema.documentShares.resourceId, parentId));
        }
        // The pages take the space's sharing, and a table copied from an
        // Analytics dashboard never reaches more people than the dashboard.
        // Their bodies are read under the locks, so a save can't slip past.
        let audience: Promise<EmbedVisibility> | undefined;
        const pageAudience = () =>
          (audience ??= sharesAudience(orgId, parentShares).then((shared) =>
            widerAudience(visibility, shared),
          ));
        for (const page of pages) {
          await assertAnalyticsTablesFitAudience(page.content, pageAudience);
          await assertAnalyticsSourcesFitAudience(page.id, pageAudience);
        }
        // Under the mover's page-tree lock, which every move into the
        // mover's pages takes, so two appends can't take one position.
        const [maxPosition] = await tx
          .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
          .from(schema.documents)
          .where(
            parentId
              ? and(
                  eq(schema.documents.ownerEmail, userEmail),
                  eq(schema.documents.parentId, parentId),
                )
              : and(
                  eq(schema.documents.ownerEmail, userEmail),
                  eq(schema.documents.visibility, visibility),
                  orgId
                    ? eq(schema.documents.orgId, orgId)
                    : isNull(schema.documents.orgId),
                  isNull(schema.documents.parentId),
                ),
          );
        const idSet = new Set(ids);
        for (const idGroup of groups(ids)) {
          const children: Array<{ id: string }> = await tx
            .select({ id: schema.documents.id })
            .from(schema.documents)
            .where(
              or(
                inArray(schema.documents.parentId, idGroup),
                inArray(schema.documents.trashParentId, idGroup),
              ),
            );
          if (children.some((child) => !idSet.has(child.id))) {
            throw contractError(
              "This page changed while it was being moved. Try again.",
              "PAGE_SUBTREE_CHANGED",
            );
          }
        }
        for (const idGroup of groups(ids)) {
          await tx
            .update(schema.documents)
            .set({ spaceId, ownerEmail: userEmail, orgId, visibility })
            .where(inArray(schema.documents.id, idGroup));
          await tx
            .delete(schema.documentShares)
            .where(inArray(schema.documentShares.resourceId, idGroup));
          for (const table of [
            schema.documentComments,
            schema.documentCommentReactions,
            schema.documentVersions,
            schema.documentBodySteps,
            schema.documentBlockFields,
          ]) {
            await tx
              .update(table)
              .set({ ownerEmail: userEmail })
              .where(inArray(table.documentId, idGroup));
          }
          await tx
            .update(schema.documentBodyIntents)
            .set({ ownerEmail: userEmail, orgId: orgId ?? "" })
            .where(inArray(schema.documentBodyIntents.documentId, idGroup));
          if (fromFilesPropertyIds.length > 0) {
            await tx
              .delete(schema.documentPropertyValues)
              .where(
                and(
                  inArray(schema.documentPropertyValues.documentId, idGroup),
                  inArray(
                    schema.documentPropertyValues.propertyId,
                    fromFilesPropertyIds,
                  ),
                ),
              );
          }
          await tx
            .update(schema.documentPropertyValues)
            .set({ ownerEmail: userEmail })
            .where(inArray(schema.documentPropertyValues.documentId, idGroup));
        }
        if (parentShares.length > 0) {
          await tx.insert(schema.documentShares).values(
            ids.flatMap((id) =>
              parentShares.map((share) => ({
                id: nanoid(),
                resourceId: id,
                principalType: share.principalType,
                principalId: share.principalId,
                role: share.role,
                createdBy: userEmail,
                createdAt: now,
              })),
            ),
          );
        }
        await tx
          .update(schema.documents)
          .set({
            parentId,
            position: nextAppendPosition(maxPosition?.max),
            updatedAt: now,
          })
          .where(eq(schema.documents.id, root.id));
        await moveCollectionsToSpace({
          tx: tx as unknown as ContentDb,
          collectionIds,
          spaceId,
          ownerEmail: userEmail,
          orgId,
          now,
        });
        await rekeyPrimaryBlocksFields({
          tx,
          documentIds: ids,
          fromPropertyId: fromFiles?.primaryBlocksPropertyId ?? null,
          toPropertyId: toFiles.primaryBlocksPropertyId ?? null,
          ownerEmail: userEmail,
          now,
        });
        const moved: PageSubtreeDocument[] = [];
        for (const idGroup of groups(ids)) {
          moved.push(
            ...(await tx
              .select()
              .from(schema.documents)
              .where(inArray(schema.documents.id, idGroup))),
          );
        }
        await reconcileDocuments({
          db: tx as unknown as ContentDb,
          documents: moved,
          filesDatabases: fromFiles ? [fromFiles, toFiles] : [toFiles],
          now,
        });
      });
    },
  );

  const [document] = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, root.id));
  return {
    document,
    movedCount: ids.length,
    ...(titleFlush ? { titleFlush } : {}),
  };
}
