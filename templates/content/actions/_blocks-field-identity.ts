import { ActionContractError } from "@agent-native/core";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  acceptedEditorBlockIds,
  type EditorBlockIds,
} from "../shared/block-identity-ids.js";
import {
  blocksContentHash,
  blocksFieldId,
  catchUpBlocksFieldIdentity,
  exposeBlocksFieldIdentity,
  legacyBlocksFieldIdentity,
  materializeLegacyBlocksFieldIdentity,
  reconcileBlocksFieldIdentity,
  type BlocksFieldIdentity,
  type StoredBlocksFieldIdentity,
} from "../shared/blocks-field-identity.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import {
  moveMediaCommentsOffTableIds,
  moveMediaCommentsOntoTableIds,
} from "./_media-comment-table-ids.js";

type ContentDb = ReturnType<typeof getDb>;

// Postgres counts bind parameters in 16 bits, and a block row binds 15 of them:
// one INSERT of a few thousand blocks overflows and fails the whole save.
const BLOCK_ROWS_PER_STATEMENT = 1000;

function* chunkBlockRows<T>(rows: readonly T[]): Generator<T[]> {
  for (let start = 0; start < rows.length; start += BLOCK_ROWS_PER_STATEMENT) {
    yield rows.slice(start, start + BLOCK_ROWS_PER_STATEMENT);
  }
}

export interface PrimaryBlocksField {
  propertyId: string;
  ownerEmail: string;
}

export class BlocksFieldRevisionConflictError extends Error {
  readonly statusCode = 409;

  constructor(message: string) {
    super(message);
    this.name = "BlocksFieldRevisionConflictError";
  }
}

export class BlocksFieldIdCollisionError extends Error {
  readonly blockId: string;
  readonly statusCode = 409;

  constructor(blockId: string) {
    super(`Block ID is already owned by another Blocks field: ${blockId}`);
    this.name = "BlocksFieldIdCollisionError";
    this.blockId = blockId;
  }
}

function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

function groups<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

export async function lockPrimaryBlocksFields(
  db: ContentDb,
  documentId: string,
  options: LockPrimaryBlocksFieldsOptions = {},
): Promise<PrimaryBlocksField[]> {
  return (
    (await lockPrimaryBlocksFieldsForDocuments(db, [documentId], options)).get(
      documentId,
    ) ?? []
  );
}

interface LockPrimaryBlocksFieldsOptions {
  /**
   * Memberships the caller locked before the page. Any other membership was
   * added since, and locking it after the page deadlocks against an edit or
   * restore that locks memberships first. A late Files row is left out and
   * its alias lags until a later save: body writes prove freshness with the
   * page's own revision, not an alias's. Any other late row is refused.
   */
  heldMembershipIds?: ReadonlySet<string>;
}

export async function lockPrimaryBlocksFieldsForDocuments(
  db: ContentDb,
  documentIds: string[],
  options: LockPrimaryBlocksFieldsOptions = {},
): Promise<Map<string, PrimaryBlocksField[]>> {
  const uniqueDocumentIds = [...new Set(documentIds)];
  const memberships: Array<{
    id: string;
    documentId: string;
    systemRole: string | null;
  }> = [];
  for (const documentIdGroup of groups(uniqueDocumentIds, 90)) {
    memberships.push(
      ...(await db
        .select({
          id: schema.contentDatabaseItems.id,
          documentId: schema.contentDatabaseItems.documentId,
          systemRole: schema.contentDatabases.systemRole,
        })
        .from(schema.contentDatabaseItems)
        .leftJoin(
          schema.contentDatabases,
          eq(
            schema.contentDatabases.id,
            schema.contentDatabaseItems.databaseId,
          ),
        )
        .where(
          inArray(schema.contentDatabaseItems.documentId, documentIdGroup),
        )),
    );
  }
  const held = options.heldMembershipIds;
  const late = memberships.filter(
    (membership) => held && !held.has(membership.id),
  );
  const membershipIds = memberships
    .filter((membership) => !late.includes(membership))
    .map((membership) => membership.id);
  if (late.some((membership) => membership.systemRole !== "files")) {
    throw new ActionContractError(
      "The document was added to a collection while it saved. Read the document again and retry.",
      { errorCode: "DOCUMENT_METADATA_SCOPE_CHANGED", statusCode: 409 },
    );
  }
  if (!held) await lockDatabaseMemberships(db, membershipIds);
  if (membershipIds.length === 0) return new Map();

  const fields: Array<{
    documentId: string;
    propertyId: string | null;
    ownerEmail: string;
  }> = [];
  for (const membershipIdGroup of groups(membershipIds, 90)) {
    fields.push(
      ...(await db
        .select({
          documentId: schema.contentDatabaseItems.documentId,
          propertyId: schema.contentDatabases.primaryBlocksPropertyId,
          ownerEmail: schema.contentDatabases.ownerEmail,
        })
        .from(schema.contentDatabaseItems)
        .innerJoin(
          schema.contentDatabases,
          eq(
            schema.contentDatabases.id,
            schema.contentDatabaseItems.databaseId,
          ),
        )
        .where(inArray(schema.contentDatabaseItems.id, membershipIdGroup))),
    );
  }
  const fieldsByDocument = new Map<string, Map<string, string>>();
  for (const field of fields) {
    if (!field.propertyId) continue;
    const documentFields =
      fieldsByDocument.get(field.documentId) ?? new Map<string, string>();
    documentFields.set(field.propertyId, field.ownerEmail);
    fieldsByDocument.set(field.documentId, documentFields);
  }
  return new Map(
    [...fieldsByDocument].map(([id, documentFields]) => [
      id,
      [...documentFields].map(([propertyId, ownerEmail]) => ({
        propertyId,
        ownerEmail,
      })),
    ]),
  );
}

async function loadStoredIdentity(
  db: ContentDb,
  fieldId: string,
): Promise<StoredBlocksFieldIdentity | null> {
  const [field] = await db
    .select()
    .from(schema.documentBlockFields)
    .where(eq(schema.documentBlockFields.id, fieldId));
  if (!field) return null;
  const blocks = await db
    .select()
    .from(schema.documentBlocks)
    .where(eq(schema.documentBlocks.fieldId, fieldId))
    .orderBy(asc(schema.documentBlocks.sortIndex));
  return {
    fieldId,
    revision: field.revision,
    contentHash: field.contentHash,
    blocks: blocks.map((block) => ({
      id: block.id,
      parentId: block.parentId,
      kind: block.kind,
      position: block.position,
      addressable: block.addressable,
      contentHash: block.contentHash,
      markdown: block.markdown,
      state: block.state === "deleted" ? "deleted" : "live",
      deletedAtRevision: block.deletedAtRevision,
      recoveredAtRevision: block.recoveredAtRevision,
    })),
  };
}

export async function readBlocksFieldIdentity(args: {
  db?: ContentDb;
  documentId: string;
  propertyId: string;
  markdown: string;
}): Promise<BlocksFieldIdentity> {
  const fieldId = blocksFieldId(args.documentId, args.propertyId);
  const stored = await loadStoredIdentity(args.db ?? getDb(), fieldId);
  return stored
    ? exposeBlocksFieldIdentity(stored, args.markdown)
    : legacyBlocksFieldIdentity(args);
}

export async function readBlocksFieldIdentities(args: {
  db?: ContentDb;
  fields: Array<{
    documentId: string;
    propertyId: string;
    markdown: string;
  }>;
}): Promise<Map<string, BlocksFieldIdentity>> {
  const db = args.db ?? getDb();
  const inputs = new Map(
    args.fields.map((field) => [
      blocksFieldId(field.documentId, field.propertyId),
      field,
    ]),
  );
  const storedFields: Array<typeof schema.documentBlockFields.$inferSelect> =
    [];
  for (const ids of groups([...inputs.keys()], 200)) {
    if (ids.length === 0) continue;
    storedFields.push(
      ...(await db
        .select()
        .from(schema.documentBlockFields)
        .where(inArray(schema.documentBlockFields.id, ids))),
    );
  }
  const storedById = new Map(storedFields.map((field) => [field.id, field]));
  const storedBlocks: Array<typeof schema.documentBlocks.$inferSelect> = [];
  for (const ids of groups(
    storedFields.map((field) => field.id),
    200,
  )) {
    if (ids.length === 0) continue;
    storedBlocks.push(
      ...(await db
        .select()
        .from(schema.documentBlocks)
        .where(inArray(schema.documentBlocks.fieldId, ids))
        .orderBy(asc(schema.documentBlocks.sortIndex))),
    );
  }
  const blocksByField = new Map<
    string,
    Array<typeof schema.documentBlocks.$inferSelect>
  >();
  for (const block of storedBlocks) {
    const values = blocksByField.get(block.fieldId) ?? [];
    values.push(block);
    blocksByField.set(block.fieldId, values);
  }

  const result = new Map<string, BlocksFieldIdentity>();
  for (const [fieldId, input] of inputs) {
    const field = storedById.get(fieldId);
    if (!field) {
      result.set(fieldId, legacyBlocksFieldIdentity(input));
      continue;
    }
    result.set(
      fieldId,
      exposeBlocksFieldIdentity(
        {
          fieldId,
          revision: field.revision,
          contentHash: field.contentHash,
          blocks: (blocksByField.get(fieldId) ?? []).map((block) => ({
            id: block.id,
            parentId: block.parentId,
            kind: block.kind,
            position: block.position,
            addressable: block.addressable,
            contentHash: block.contentHash,
            markdown: block.markdown,
            state: block.state === "deleted" ? "deleted" : "live",
            deletedAtRevision: block.deletedAtRevision,
            recoveredAtRevision: block.recoveredAtRevision,
          })),
        },
        input.markdown,
      ),
    );
  }
  return result;
}

export async function persistBlocksFieldIdentity(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  propertyId: string;
  previousMarkdown: string;
  markdown: string;
  /**
   * Markdown between previousMarkdown and markdown, in order. Block IDs follow
   * each one in turn, as if each had been saved.
   */
  intermediateMarkdown?: readonly string[];
  expectedRevision?: number;
  preferredIdsByPath?: Readonly<Record<string, string>>;
  editorIds?: EditorBlockIds;
  rejectCrossFieldIdRemapping?: boolean;
  now: string;
}): Promise<StoredBlocksFieldIdentity> {
  const fieldId = blocksFieldId(args.documentId, args.propertyId);
  const stored = await loadStoredIdentity(args.db, fieldId);
  const actualRevision = stored?.revision ?? 0;
  if (
    args.expectedRevision !== undefined &&
    args.expectedRevision !== actualRevision
  ) {
    throw new BlocksFieldRevisionConflictError(
      `Blocks field revision conflict: expected ${args.expectedRevision}, current ${actualRevision}`,
    );
  }

  let previous =
    stored ??
    materializeLegacyBlocksFieldIdentity({
      documentId: args.documentId,
      propertyId: args.propertyId,
      markdown: args.previousMarkdown,
    });

  if (previous.contentHash !== blocksContentHash(args.previousMarkdown)) {
    previous = catchUpBlocksFieldIdentity(previous, args.previousMarkdown);
  }
  const beforeSave = previous;

  for (const markdown of args.intermediateMarkdown ?? []) {
    previous = reconcileBlocksFieldIdentity({
      documentId: args.documentId,
      propertyId: args.propertyId,
      previous,
      markdown,
      createId: () => `block_${nanoid(16)}`,
    });
  }

  const preferredIdsByPath =
    args.preferredIdsByPath ??
    (args.editorIds
      ? acceptedEditorBlockIds(previous, args.markdown, args.editorIds)
      : undefined);
  let next = reconcileBlocksFieldIdentity({
    documentId: args.documentId,
    propertyId: args.propertyId,
    previous,
    markdown: args.markdown,
    createId: () => `block_${nanoid(16)}`,
    ...(preferredIdsByPath ? { preferredIdsByPath } : {}),
  });

  if (next.blocks.length > 0) {
    const existingOwners: { id: string; fieldId: string }[] = [];
    for (const ids of chunkBlockRows(next.blocks.map((block) => block.id))) {
      existingOwners.push(
        ...(await args.db
          .select({
            id: schema.documentBlocks.id,
            fieldId: schema.documentBlocks.fieldId,
          })
          .from(schema.documentBlocks)
          .where(inArray(schema.documentBlocks.id, ids))),
      );
    }
    const remappedIds = new Map<string, string>();
    const reserved = new Set(next.blocks.map((block) => block.id));
    for (const existing of existingOwners) {
      if (existing.fieldId === fieldId) continue;
      if (args.rejectCrossFieldIdRemapping) {
        throw new BlocksFieldIdCollisionError(existing.id);
      }
      let replacement = `block_${nanoid(16)}`;
      while (reserved.has(replacement)) replacement = `block_${nanoid(16)}`;
      reserved.add(replacement);
      remappedIds.set(existing.id, replacement);
    }
    if (remappedIds.size > 0) {
      next = {
        ...next,
        blocks: next.blocks.map((block) => ({
          ...block,
          id: remappedIds.get(block.id) ?? block.id,
          parentId: block.parentId
            ? (remappedIds.get(block.parentId) ?? block.parentId)
            : null,
        })),
      };
    }
  }

  if (stored) {
    const applied = await args.db
      .update(schema.documentBlockFields)
      .set({
        revision: next.revision,
        contentHash: next.contentHash,
        updatedAt: args.now,
      })
      .where(
        and(
          eq(schema.documentBlockFields.id, fieldId),
          eq(schema.documentBlockFields.revision, actualRevision),
        ),
      )
      .returning({ id: schema.documentBlockFields.id });
    if (applied.length === 0) {
      throw new BlocksFieldRevisionConflictError(
        `Blocks field revision conflict: expected ${actualRevision}, current revision changed`,
      );
    }
  } else {
    const inserted = await args.db
      .insert(schema.documentBlockFields)
      .values({
        id: fieldId,
        ownerEmail: args.ownerEmail,
        documentId: args.documentId,
        propertyId: args.propertyId,
        revision: next.revision,
        contentHash: next.contentHash,
        createdAt: args.now,
        updatedAt: args.now,
      })
      .onConflictDoNothing()
      .returning({ id: schema.documentBlockFields.id });
    if (inserted.length === 0) {
      throw new BlocksFieldRevisionConflictError(
        "Blocks field revision conflict: concurrent first materialization",
      );
    }
  }
  await args.db
    .delete(schema.documentBlocks)
    .where(eq(schema.documentBlocks.fieldId, fieldId));
  const rows = next.blocks.map((block, sortIndex) => ({
    id: block.id,
    ownerEmail: args.ownerEmail,
    fieldId,
    parentId: block.parentId,
    kind: block.kind,
    position: block.position,
    sortIndex,
    addressable: block.addressable,
    contentHash: block.contentHash,
    markdown: block.markdown,
    state: block.state,
    deletedAtRevision: block.deletedAtRevision,
    recoveredAtRevision: block.recoveredAtRevision,
    createdAt: args.now,
    updatedAt: args.now,
  }));
  for (const chunk of chunkBlockRows(rows)) {
    await args.db.insert(schema.documentBlocks).values(chunk);
  }
  // Threads on an image or audio clip move onto its table id with the save,
  // matched on the body before it, which is the page they showed on.
  await moveMediaCommentsOntoTableIds({
    db: args.db,
    documentId: args.documentId,
    propertyId: args.propertyId,
    markdown: args.previousMarkdown,
    identity: beforeSave,
  });
  return next;
}

// Threads on a page body's images and audio name ids in its block table, so
// before a table goes they move back onto the ids derived from the blocks'
// files, which the page's tabs find the blocks by without a table.
async function moveMediaCommentsOffDeletedTables(
  db: ContentDb,
  fields: { id: string; documentId: string }[],
) {
  const documentIds = [...new Set(fields.map((field) => field.documentId))];
  // guard:allow-unscoped — reads threads on pages whose block tables this write deletes.
  const anchored = await db
    .selectDistinct({ documentId: schema.documentComments.documentId })
    .from(schema.documentComments)
    .where(
      and(
        inArray(schema.documentComments.documentId, documentIds),
        isNull(schema.documentComments.fieldId),
        inArray(schema.documentComments.blockType, ["image", "audio"]),
        isNotNull(schema.documentComments.blockId),
      ),
    );
  if (anchored.length === 0) return;
  const pages = new Set(anchored.map((row) => row.documentId));
  for (const field of fields) {
    if (!pages.has(field.documentId)) continue;
    const stored = await loadStoredIdentity(db, field.id);
    if (!stored) continue;
    // guard:allow-unscoped — the body of a page whose block table this write deletes.
    const [page] = await db
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, field.documentId));
    const markdown = page?.content ?? "";
    await moveMediaCommentsOffTableIds({
      db,
      documentId: field.documentId,
      markdown,
      identity: exposeBlocksFieldIdentity(stored, markdown),
    });
  }
}

export async function deleteBlocksFieldIdentity(args: {
  db: ContentDb;
  documentId?: string;
  documentIds?: string[];
  propertyId?: string;
  propertyIds?: string[];
}): Promise<void> {
  if (
    !args.documentId &&
    !args.documentIds?.length &&
    !args.propertyId &&
    !args.propertyIds?.length
  ) {
    return;
  }
  const clauses = [];
  if (args.documentId) {
    clauses.push(eq(schema.documentBlockFields.documentId, args.documentId));
  }
  if (args.documentIds?.length) {
    clauses.push(
      inArray(schema.documentBlockFields.documentId, args.documentIds),
    );
  }
  if (args.propertyId) {
    clauses.push(eq(schema.documentBlockFields.propertyId, args.propertyId));
  }
  if (args.propertyIds?.length) {
    clauses.push(
      inArray(schema.documentBlockFields.propertyId, args.propertyIds),
    );
  }
  const fields = await args.db
    .select({
      id: schema.documentBlockFields.id,
      documentId: schema.documentBlockFields.documentId,
    })
    .from(schema.documentBlockFields)
    .where(clauses.length === 1 ? clauses[0] : and(...clauses));
  if (fields.length === 0) return;
  await moveMediaCommentsOffDeletedTables(args.db, fields);
  await args.db.delete(schema.documentBlocks).where(
    inArray(
      schema.documentBlocks.fieldId,
      fields.map((field) => field.id),
    ),
  );
  await args.db.delete(schema.documentBlockFields).where(
    inArray(
      schema.documentBlockFields.id,
      fields.map((field) => field.id),
    ),
  );
}
