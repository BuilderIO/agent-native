import { ActionContractError } from "@agent-native/core/action";
import { accessFilter, resolveAccess } from "@agent-native/core/sharing";
import {
  and,
  asc,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  like,
  or,
  sql,
} from "drizzle-orm";

import { schema } from "../server/db/index.js";
import type {
  DocumentProperty,
  DocumentPropertyRelationTarget,
} from "../shared/api.js";
import {
  MAX_RELATION_TARGETS,
  SUB_ITEM_LOOP_MESSAGE,
  isSubItemsParentProperty,
  normalizeRelationIds,
  parsePropertyOptions,
  parsePropertyValue,
} from "../shared/properties.js";
import { chunks } from "./_batch-utils.js";
import { sortRowIds } from "./_row-lock-order.js";

// Relation values are stored as a JSON array of row document IDs. Every read
// and write of them goes through this module so a canonical relationship edge
// store (docs/product/capabilities/content.relationship.edge.md) can replace
// the array later without touching callers.

type Db = any;
type ContentDatabaseRow = typeof schema.contentDatabases.$inferSelect;

function relationError(
  errorCode: string,
  message: string,
  details?: Record<string, unknown>,
): never {
  throw new ActionContractError(message, {
    errorCode,
    statusCode: 400,
    details,
  });
}

async function liveDatabase(
  db: Db,
  databaseId: string,
): Promise<ContentDatabaseRow | null> {
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.id, databaseId),
        isNull(schema.contentDatabases.deletedAt),
      ),
    )
    .limit(1);
  return database ?? null;
}

async function canReadDatabase(database: ContentDatabaseRow) {
  return !!(await resolveAccess("document", database.documentId, undefined, {
    skipResourceBody: true,
  }));
}

/**
 * Check that `targetDatabaseId` may be the target of a relation property on
 * `sourceDatabase`: it must be a live, ordinary database the caller can read,
 * in the same space. Linking a database to itself is allowed.
 */
export async function assertRelationTargetDatabase(
  db: Db,
  {
    sourceDatabase,
    targetDatabaseId,
  }: {
    sourceDatabase: Pick<ContentDatabaseRow, "id" | "spaceId" | "orgId">;
    targetDatabaseId: string | null | undefined;
  },
): Promise<ContentDatabaseRow> {
  if (!targetDatabaseId) {
    relationError("RELATION_TARGET_MISSING", "Choose a related database first");
  }
  const target = await liveDatabase(db, targetDatabaseId);
  if (!target || target.systemRole || !(await canReadDatabase(target))) {
    relationError(
      "INVALID_RELATION_TARGET_DATABASE",
      "The related database was not found",
    );
  }
  if (
    (target.spaceId ?? null) !== (sourceDatabase.spaceId ?? null) ||
    (target.orgId ?? null) !== (sourceDatabase.orgId ?? null)
  ) {
    relationError(
      "RELATION_TARGET_OTHER_SPACE",
      "A relation can only link to a database in the same space",
    );
  }
  return target;
}

/**
 * Lock a relation Property's collection and the collection it links to, in
 * row lock order. A move to another workspace locks the collections it moves,
 * then checks the relations into and out of them, so a relation checked again
 * under these locks can't land across a move that passed between the two.
 */
export async function lockRelationCollections(
  tx: Db,
  databaseIds: Array<string | null | undefined>,
) {
  for (const id of sortRowIds(databaseIds.filter((id): id is string => !!id))) {
    await tx
      .update(schema.contentDatabases)
      .set({ updatedAt: sql`${schema.contentDatabases.updatedAt}` })
      .where(eq(schema.contentDatabases.id, id));
  }
}

/**
 * Resolve linked row IDs to titles the current viewer may see. A row is
 * visible when the viewer can read the row itself, or can read the target
 * database and the row is a live member of it. Unknown, trashed and
 * restricted rows are simply absent from the result.
 */
export async function resolveRelationTargets(
  db: Db,
  {
    targetDatabaseId,
    documentIds,
  }: { targetDatabaseId: string; documentIds: string[] },
): Promise<Map<string, DocumentPropertyRelationTarget>> {
  const result = new Map<string, DocumentPropertyRelationTarget>();
  const ids = normalizeRelationIds(documentIds);
  if (ids.length === 0) return result;
  const target = await liveDatabase(db, targetDatabaseId);
  if (!target || target.systemRole) return result;
  const targetReadable = await canReadDatabase(target);
  const membership = exists(
    db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, target.id),
          eq(schema.contentDatabaseItems.documentId, schema.documents.id),
        ),
      ),
  );
  const visible = accessFilter(schema.documents, schema.documentShares);

  for (const chunk of chunks(ids, 200)) {
    const rows = await db
      .select({
        id: schema.documents.id,
        title: schema.documents.title,
        icon: schema.documents.icon,
      })
      .from(schema.documents)
      .where(
        and(
          inArray(schema.documents.id, chunk),
          isNull(schema.documents.trashedAt),
          targetReadable ? or(visible, membership) : visible,
        ),
      );
    for (const row of rows) {
      result.set(row.id, {
        documentId: row.id,
        title: row.title || "Untitled",
        icon: row.icon ?? null,
        databaseId: targetReadable ? target.id : null,
        databaseDocumentId: targetReadable ? target.documentId : null,
      });
    }
  }
  return result;
}

/** The relation target database configured on a property definition. */
export function relationTargetDatabaseId(definition: {
  optionsJson?: string | null;
}): string | null {
  return (
    parsePropertyOptions(definition.optionsJson).relation?.databaseId ?? null
  );
}

/**
 * Validate and normalize a relation value before it is stored. IDs that were
 * already stored are kept without re-checking, so an editor who cannot see
 * some links does not silently drop them. Newly added IDs must be live rows of
 * the target database, which the caller must be able to read.
 */
export async function validateRelationWrite(
  db: Db,
  {
    definition,
    documentId,
    nextValue,
    previousValue,
  }: {
    definition: { id: string; optionsJson?: string | null };
    documentId: string | null;
    nextValue: unknown;
    previousValue: unknown;
  },
): Promise<string[] | null> {
  const targetDatabaseId = relationTargetDatabaseId(definition);
  if (!targetDatabaseId) {
    relationError("RELATION_TARGET_MISSING", "Choose a related database first");
  }
  const ids = normalizeRelationIds(nextValue);
  if (ids.length === 0) return null;
  if (ids.length > MAX_RELATION_TARGETS) {
    relationError(
      "RELATION_LIMIT_EXCEEDED",
      `A relation can link to at most ${MAX_RELATION_TARGETS} pages`,
    );
  }
  const parentRelation =
    parsePropertyOptions(definition.optionsJson).relation?.parent === true;
  if (parentRelation && ids.length > 1) {
    relationError("SUB_ITEM_ONE_PARENT", "A row can have only one parent.", {
      documentId,
    });
  }
  const previous = new Set(normalizeRelationIds(previousValue));
  const added = ids.filter((id) => !previous.has(id));
  if (added.length === 0) return ids;

  const target = await liveDatabase(db, targetDatabaseId);
  if (
    !target ||
    target.systemRole ||
    !(await resolveAccess("document", target.documentId))
  ) {
    relationError(
      "INVALID_RELATION_TARGET",
      "The related database is not available",
      { invalidIds: added },
    );
  }
  const found = new Set<string>();
  for (const chunk of chunks(added, 200)) {
    const rows = await db
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .innerJoin(
        schema.contentDatabaseItems,
        eq(schema.contentDatabaseItems.documentId, schema.documents.id),
      )
      .where(
        and(
          inArray(schema.documents.id, chunk),
          eq(schema.contentDatabaseItems.databaseId, target.id),
          isNull(schema.documents.trashedAt),
        ),
      );
    for (const row of rows) found.add(row.id);
  }
  const invalidIds = added.filter((id) => !found.has(id));
  if (invalidIds.length > 0) {
    relationError(
      "INVALID_RELATION_TARGET",
      "Some linked pages are not rows of the related database",
      { invalidIds },
    );
  }
  const [parentId] = ids;
  if (parentRelation && documentId && parentId) {
    await assertNoSubItemLoop(db, {
      propertyId: definition.id,
      documentId,
      parentId,
    });
  }
  return ids;
}

async function assertNoSubItemLoop(
  db: Db,
  {
    propertyId,
    documentId,
    parentId,
  }: { propertyId: string; documentId: string; parentId: string },
) {
  const seen = new Set<string>();
  let current: string | undefined = parentId;
  while (current && !seen.has(current)) {
    if (current === documentId) {
      relationError("SUB_ITEM_LOOP", SUB_ITEM_LOOP_MESSAGE, {
        documentId,
        parentId,
      });
    }
    seen.add(current);
    const [stored] = await db
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(
        and(
          eq(schema.documentPropertyValues.documentId, current),
          eq(schema.documentPropertyValues.propertyId, propertyId),
        ),
      )
      .limit(1);
    [current] = normalizeRelationIds(parsePropertyValue(stored?.valueJson));
  }
}

async function trashedMembers(
  db: Db,
  databaseId: string,
  documentIds: string[],
): Promise<Set<string>> {
  const trashed = new Set<string>();
  if (documentIds.length === 0) return trashed;
  const database = await liveDatabase(db, databaseId);
  if (
    !database ||
    database.systemRole ||
    !(await resolveAccess("document", database.documentId, undefined, {
      skipResourceBody: true,
    }))
  ) {
    return trashed;
  }
  for (const chunk of chunks(documentIds, 200)) {
    const rows: Array<{ id: string }> = await db
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .innerJoin(
        schema.contentDatabaseItems,
        and(
          eq(schema.contentDatabaseItems.documentId, schema.documents.id),
          eq(schema.contentDatabaseItems.databaseId, databaseId),
        ),
      )
      .where(
        and(
          inArray(schema.documents.id, chunk),
          isNotNull(schema.documents.trashedAt),
        ),
      );
    for (const row of rows) trashed.add(row.id);
  }
  return trashed;
}

async function readableSubItemsDatabase(db: Db, databaseId: string) {
  const database = await liveDatabase(db, databaseId);
  return database && !database.systemRole && (await canReadDatabase(database))
    ? database
    : null;
}

export async function nearestLiveSubItemAncestors(
  db: Db,
  {
    databaseId,
    propertyId,
    parentIds,
  }: { databaseId: string; propertyId: string; parentIds: string[] },
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  if (parentIds.length === 0) return result;
  if (!(await readableSubItemsDatabase(db, databaseId))) return result;
  const parentOfTrashed = new Map<string, string | null>();
  const seen = new Set<string>();
  let pending = normalizeRelationIds(parentIds);
  while (pending.length > 0) {
    for (const id of pending) seen.add(id);
    const trashed = await trashedMembers(db, databaseId, pending);
    const next: string[] = [];
    for (const chunk of chunks([...trashed], 200)) {
      const rows: Array<{ documentId: string; valueJson: string | null }> =
        await db
          .select({
            documentId: schema.documentPropertyValues.documentId,
            valueJson: schema.documentPropertyValues.valueJson,
          })
          .from(schema.documentPropertyValues)
          .where(
            and(
              eq(schema.documentPropertyValues.propertyId, propertyId),
              inArray(schema.documentPropertyValues.documentId, chunk),
            ),
          );
      const stored = new Map(
        rows.map((row) => [row.documentId, row.valueJson]),
      );
      for (const id of chunk) {
        const [parentId] = normalizeRelationIds(
          parsePropertyValue(stored.get(id) ?? null),
        );
        const parent = parentId && parentId !== id ? parentId : null;
        parentOfTrashed.set(id, parent);
        if (parent && !seen.has(parent)) next.push(parent);
      }
    }
    pending = next;
  }
  for (const parentId of parentIds) {
    if (!parentOfTrashed.has(parentId)) continue;
    const visited = new Set<string>();
    let ancestor: string | null = parentId;
    while (
      ancestor &&
      parentOfTrashed.has(ancestor) &&
      !visited.has(ancestor)
    ) {
      visited.add(ancestor);
      ancestor = parentOfTrashed.get(ancestor) ?? null;
    }
    result.set(
      parentId,
      ancestor && !parentOfTrashed.has(ancestor) ? ancestor : null,
    );
  }
  return result;
}

async function directSubItemIds(
  db: Db,
  {
    databaseId,
    propertyId,
    documentId,
  }: { databaseId: string; propertyId: string; documentId: string },
): Promise<string[]> {
  const rows: Array<{ documentId: string; valueJson: string | null }> = await db
    .select({
      documentId: schema.documentPropertyValues.documentId,
      valueJson: schema.documentPropertyValues.valueJson,
    })
    .from(schema.documentPropertyValues)
    .innerJoin(
      schema.contentDatabaseItems,
      and(
        eq(
          schema.contentDatabaseItems.documentId,
          schema.documentPropertyValues.documentId,
        ),
        eq(schema.contentDatabaseItems.databaseId, databaseId),
      ),
    )
    .where(
      and(
        eq(schema.documentPropertyValues.propertyId, propertyId),
        like(schema.documentPropertyValues.valueJson, `%${documentId}%`),
      ),
    )
    .orderBy(
      asc(schema.contentDatabaseItems.position),
      asc(schema.contentDatabaseItems.id),
    );
  return rows.flatMap((row) => {
    const [parentId] = normalizeRelationIds(parsePropertyValue(row.valueJson));
    return parentId === documentId && row.documentId !== documentId
      ? [row.documentId]
      : [];
  });
}

export async function resolveSubItemTargets(
  db: Db,
  {
    databaseId,
    propertyId,
    documentId,
  }: { databaseId: string; propertyId: string; documentId: string },
): Promise<DocumentPropertyRelationTarget[]> {
  const subItemIds = await directSubItemIds(db, {
    databaseId,
    propertyId,
    documentId,
  });
  const seen = new Set([documentId, ...subItemIds]);
  let trashed = await trashedMembers(db, databaseId, subItemIds);
  while (trashed.size > 0) {
    const lifted: string[] = [];
    for (const trashedId of trashed) {
      for (const id of await directSubItemIds(db, {
        databaseId,
        propertyId,
        documentId: trashedId,
      })) {
        if (seen.has(id)) continue;
        seen.add(id);
        lifted.push(id);
      }
    }
    subItemIds.push(...lifted);
    trashed = await trashedMembers(db, databaseId, lifted);
  }
  const resolved = await resolveRelationTargets(db, {
    targetDatabaseId: databaseId,
    documentIds: subItemIds,
  });
  return subItemIds.flatMap((id) => {
    const target = resolved.get(id);
    return target ? [target] : [];
  });
}

/**
 * Attach `relationTargets` to every relation property in `propertyLists`
 * (one list per row). Linked rows are resolved with one lookup per target
 * database across all rows, so a table view does not query per cell.
 */
export async function withRelationTargets(
  db: Db,
  propertyLists: DocumentProperty[][],
): Promise<DocumentProperty[][]> {
  const idsByTarget = new Map<string, Set<string>>();
  for (const properties of propertyLists) {
    for (const property of properties) {
      if (property.definition.type !== "relation") continue;
      const targetId = property.definition.options.relation?.databaseId;
      if (!targetId) continue;
      const ids = normalizeRelationIds(property.value);
      if (ids.length === 0) continue;
      let set = idsByTarget.get(targetId);
      if (!set) idsByTarget.set(targetId, (set = new Set()));
      for (const id of ids) set.add(id);
    }
  }
  if (idsByTarget.size === 0) return propertyLists;

  const resolvedByTarget = new Map<
    string,
    Map<string, DocumentPropertyRelationTarget>
  >();
  for (const [targetDatabaseId, ids] of idsByTarget) {
    resolvedByTarget.set(
      targetDatabaseId,
      await resolveRelationTargets(db, {
        targetDatabaseId,
        documentIds: [...ids],
      }),
    );
  }

  const missingParents = new Map<
    string,
    { databaseId: string; propertyId: string; parentIds: Set<string> }
  >();
  for (const properties of propertyLists) {
    for (const property of properties) {
      const targetId = property.definition.options.relation?.databaseId;
      if (!targetId || !isSubItemsParentProperty(property.definition)) continue;
      const [parentId] = normalizeRelationIds(property.value);
      if (!parentId || resolvedByTarget.get(targetId)?.has(parentId)) continue;
      const key = JSON.stringify([targetId, property.definition.id]);
      let missing = missingParents.get(key);
      if (!missing) {
        missing = {
          databaseId: targetId,
          propertyId: property.definition.id,
          parentIds: new Set(),
        };
        missingParents.set(key, missing);
      }
      missing.parentIds.add(parentId);
    }
  }
  const ancestorsByKey = new Map<string, Map<string, string | null>>();
  for (const [key, missing] of missingParents) {
    ancestorsByKey.set(
      key,
      await nearestLiveSubItemAncestors(db, {
        databaseId: missing.databaseId,
        propertyId: missing.propertyId,
        parentIds: [...missing.parentIds],
      }),
    );
  }

  return propertyLists.map((properties) =>
    properties.map((property) => {
      if (property.definition.type !== "relation") return property;
      const targetId = property.definition.options.relation?.databaseId;
      const resolved = targetId ? resolvedByTarget.get(targetId) : undefined;
      const [parentId] = normalizeRelationIds(property.value);
      const ancestors = ancestorsByKey.get(
        JSON.stringify([targetId, property.definition.id]),
      );
      const nearestAncestorId = parentId ? ancestors?.get(parentId) : undefined;
      return {
        ...property,
        relationTargets: normalizeRelationIds(property.value).flatMap((id) => {
          const target = resolved?.get(id);
          return target ? [target] : [];
        }),
        ...(parentId && nearestAncestorId !== undefined
          ? { subItemParentInTrash: { parentId, nearestAncestorId } }
          : {}),
      };
    }),
  );
}
