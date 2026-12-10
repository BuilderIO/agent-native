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
  DEPENDENCY_LOOP_MESSAGE,
  MAX_RELATION_TARGETS,
  SUB_ITEM_LOOP_MESSAGE,
  isBlockedByProperty,
  isBlockingProperty,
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
  const options = parsePropertyOptions(definition.optionsJson);
  const relationOptions = { type: "relation", options };
  if (isBlockingProperty(relationOptions)) {
    relationError(
      "DEPENDENCY_BLOCKING_DERIVED",
      "Blocking is worked out from each row's Blocked by, so it can't be stored here. Set Blocked by on the other rows, or set Blocking on one row with set-document-property.",
    );
  }
  const parentRelation = options.relation?.parent === true;
  if (parentRelation && ids.length > 1) {
    relationError("SUB_ITEM_ONE_PARENT", "A row can have only one parent.", {
      documentId,
    });
  }
  const blockedBy = isBlockedByProperty(relationOptions);
  if (blockedBy && documentId && ids.includes(documentId)) {
    dependencyLoopError(documentId, [documentId]);
  }
  const previous = new Set(normalizeRelationIds(previousValue));
  const added = ids.filter((id) => !previous.has(id));
  if (added.length === 0) return ids;

  await assertLiveRowsOf(db, targetDatabaseId, added);
  const [parentId] = ids;
  if (parentRelation && documentId && parentId) {
    await assertNoSubItemLoop(db, {
      propertyId: definition.id,
      documentId,
      parentId,
    });
  }
  if (blockedBy && documentId) {
    await assertNoDependencyLoop(db, {
      propertyId: definition.id,
      documentId,
      blockerIds: added,
    });
  }
  return ids;
}

async function assertLiveRowsOf(
  db: Db,
  targetDatabaseId: string,
  ids: string[],
) {
  const target = await liveDatabase(db, targetDatabaseId);
  if (
    !target ||
    target.systemRole ||
    !(await resolveAccess("document", target.documentId))
  ) {
    relationError(
      "INVALID_RELATION_TARGET",
      "The related database is not available",
      { invalidIds: ids },
    );
  }
  const found = new Set<string>();
  for (const chunk of chunks(ids, 200)) {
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
  const invalidIds = ids.filter((id) => !found.has(id));
  if (invalidIds.length > 0) {
    relationError(
      "INVALID_RELATION_TARGET",
      "Some linked pages are not rows of the related database",
      { invalidIds },
    );
  }
}

async function storedRelationIds(
  db: Db,
  propertyId: string,
  documentIds: string[],
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  for (const chunk of chunks(documentIds, 200)) {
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
    for (const row of rows) {
      result.set(
        row.documentId,
        normalizeRelationIds(parsePropertyValue(row.valueJson)),
      );
    }
  }
  return result;
}

async function relationReaches(
  db: Db,
  {
    propertyId,
    startIds,
    targetId,
    firstLinkOnly,
  }: {
    propertyId: string;
    startIds: string[];
    targetId: string;
    firstLinkOnly: boolean;
  },
): Promise<boolean> {
  const seen = new Set<string>();
  let frontier = normalizeRelationIds(startIds);
  while (frontier.length > 0) {
    if (frontier.includes(targetId)) return true;
    for (const id of frontier) seen.add(id);
    const stored = await storedRelationIds(db, propertyId, frontier);
    const next: string[] = [];
    for (const id of frontier) {
      const linked = stored.get(id) ?? [];
      for (const linkedId of firstLinkOnly ? linked.slice(0, 1) : linked) {
        if (seen.has(linkedId)) continue;
        seen.add(linkedId);
        next.push(linkedId);
      }
    }
    frontier = next;
  }
  return false;
}

async function assertNoSubItemLoop(
  db: Db,
  {
    propertyId,
    documentId,
    parentId,
  }: { propertyId: string; documentId: string; parentId: string },
) {
  if (
    await relationReaches(db, {
      propertyId,
      startIds: [parentId],
      targetId: documentId,
      firstLinkOnly: true,
    })
  ) {
    relationError("SUB_ITEM_LOOP", SUB_ITEM_LOOP_MESSAGE, {
      documentId,
      parentId,
    });
  }
}

function dependencyLoopError(documentId: string, blockerIds: string[]): never {
  relationError("DEPENDENCY_LOOP", DEPENDENCY_LOOP_MESSAGE, {
    documentId,
    blockerIds,
  });
}

async function assertNoDependencyLoop(
  db: Db,
  {
    propertyId,
    documentId,
    blockerIds,
  }: { propertyId: string; documentId: string; blockerIds: string[] },
) {
  if (blockerIds.includes(documentId)) {
    dependencyLoopError(documentId, blockerIds);
  }
  if (
    await relationReaches(db, {
      propertyId,
      startIds: blockerIds,
      targetId: documentId,
      firstLinkOnly: false,
    })
  ) {
    dependencyLoopError(documentId, blockerIds);
  }
}

export async function blockingRowIds(
  db: Db,
  {
    databaseId,
    blockedByPropertyId,
    documentIds,
  }: {
    databaseId: string;
    blockedByPropertyId: string;
    documentIds: string[];
  },
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  const wanted = new Set(normalizeRelationIds(documentIds));
  if (wanted.size === 0) return result;
  for (const id of wanted) result.set(id, []);
  const mentions =
    wanted.size <= 20
      ? or(
          ...[...wanted].map((id) =>
            like(schema.documentPropertyValues.valueJson, `%${id}%`),
          ),
        )
      : undefined;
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
        eq(schema.documentPropertyValues.propertyId, blockedByPropertyId),
        ...(mentions ? [mentions] : []),
      ),
    )
    .orderBy(
      asc(schema.contentDatabaseItems.position),
      asc(schema.contentDatabaseItems.id),
    );
  for (const row of rows) {
    for (const blockerId of normalizeRelationIds(
      parsePropertyValue(row.valueJson),
    )) {
      if (blockerId === row.documentId) continue;
      const blocked = result.get(blockerId);
      if (blocked && !blocked.includes(row.documentId)) {
        blocked.push(row.documentId);
      }
    }
  }
  return result;
}

export async function withBlockingValues(
  db: Db,
  rows: Array<{ documentId: string; properties: DocumentProperty[] }>,
): Promise<DocumentProperty[][]> {
  const groups = new Map<
    string,
    { databaseId: string; blockedByPropertyId: string; documentIds: string[] }
  >();
  const blockedByIdOf = (properties: DocumentProperty[], databaseId: string) =>
    properties.find(
      (property) =>
        property.definition.databaseId === databaseId &&
        isBlockedByProperty(property.definition),
    )?.definition.id ?? null;
  for (const { documentId, properties } of rows) {
    for (const property of properties) {
      const databaseId = property.definition.databaseId;
      if (!databaseId || !isBlockingProperty(property.definition)) continue;
      const blockedByPropertyId = blockedByIdOf(properties, databaseId);
      if (!blockedByPropertyId) continue;
      const key = JSON.stringify([databaseId, blockedByPropertyId]);
      let group = groups.get(key);
      if (!group) {
        group = { databaseId, blockedByPropertyId, documentIds: [] };
        groups.set(key, group);
      }
      group.documentIds.push(documentId);
    }
  }
  const blockingByKey = new Map<string, Map<string, string[]>>();
  for (const [key, group] of groups) {
    blockingByKey.set(key, await blockingRowIds(db, group));
  }
  return rows.map(({ documentId, properties }) =>
    properties.map((property) => {
      const databaseId = property.definition.databaseId;
      if (!databaseId || !isBlockingProperty(property.definition)) {
        return property;
      }
      const blockedByPropertyId = blockedByIdOf(properties, databaseId);
      const blocking = blockedByPropertyId
        ? blockingByKey
            .get(JSON.stringify([databaseId, blockedByPropertyId]))
            ?.get(documentId)
        : undefined;
      return {
        ...property,
        value: blocking && blocking.length > 0 ? blocking : null,
      };
    }),
  );
}

export type BlockingWriteChange = {
  documentId: string;
  previousValue: unknown;
  ids: string[] | null;
};

export async function planBlockingWrite(
  db: Db,
  {
    databaseId,
    blockedByDefinition,
    documentId,
    nextValue,
  }: {
    databaseId: string;
    blockedByDefinition: { id: string; optionsJson?: string | null };
    documentId: string;
    nextValue: unknown;
  },
): Promise<BlockingWriteChange[]> {
  const next = normalizeRelationIds(nextValue);
  if (next.length > MAX_RELATION_TARGETS) {
    relationError(
      "RELATION_LIMIT_EXCEEDED",
      `A relation can link to at most ${MAX_RELATION_TARGETS} pages`,
    );
  }
  if (next.includes(documentId)) dependencyLoopError(documentId, [documentId]);
  const current =
    (
      await blockingRowIds(db, {
        databaseId,
        blockedByPropertyId: blockedByDefinition.id,
        documentIds: [documentId],
      })
    ).get(documentId) ?? [];
  const visible = await resolveRelationTargets(db, {
    targetDatabaseId: databaseId,
    documentIds: current,
  });
  const nextSet = new Set(next);
  const currentSet = new Set(current);
  const added = next.filter((id) => !currentSet.has(id));
  const removed = current.filter((id) => visible.has(id) && !nextSet.has(id));
  if (added.length > 0) {
    await assertLiveRowsOf(db, databaseId, [...added, documentId]);
    for (const id of added) {
      await assertNoDependencyLoop(db, {
        propertyId: blockedByDefinition.id,
        documentId: id,
        blockerIds: [documentId],
      });
    }
  }
  const stored = await storedRelationIds(db, blockedByDefinition.id, [
    ...added,
    ...removed,
  ]);
  const changes: BlockingWriteChange[] = [];
  for (const id of added) {
    const previous = stored.get(id) ?? [];
    const ids = [...previous, documentId];
    if (ids.length > MAX_RELATION_TARGETS) {
      relationError(
        "RELATION_LIMIT_EXCEEDED",
        `A relation can link to at most ${MAX_RELATION_TARGETS} pages`,
        { documentId: id },
      );
    }
    changes.push({ documentId: id, previousValue: previous, ids });
  }
  for (const id of removed) {
    const previous = stored.get(id) ?? [];
    const ids = previous.filter((blockerId) => blockerId !== documentId);
    changes.push({
      documentId: id,
      previousValue: previous,
      ids: ids.length > 0 ? ids : null,
    });
  }
  return changes;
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

  const unresolvedDependencyIds = new Map<string, Set<string>>();
  for (const properties of propertyLists) {
    for (const property of properties) {
      const targetId = property.definition.options.relation?.databaseId;
      if (!targetId || !isDependencyProperty(property.definition)) continue;
      const resolved = resolvedByTarget.get(targetId);
      for (const id of normalizeRelationIds(property.value)) {
        if (resolved?.has(id)) continue;
        let ids = unresolvedDependencyIds.get(targetId);
        if (!ids) unresolvedDependencyIds.set(targetId, (ids = new Set()));
        ids.add(id);
      }
    }
  }
  const trashedByTarget = new Map<string, Set<string>>();
  for (const [targetId, ids] of unresolvedDependencyIds) {
    trashedByTarget.set(targetId, await trashedMembers(db, targetId, [...ids]));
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
      const trashed = targetId ? trashedByTarget.get(targetId) : undefined;
      const linksInTrash = trashed
        ? normalizeRelationIds(property.value).filter((id) => trashed.has(id))
        : [];
      return {
        ...property,
        relationTargets: normalizeRelationIds(property.value).flatMap((id) => {
          const target = resolved?.get(id);
          return target ? [target] : [];
        }),
        ...(parentId && nearestAncestorId !== undefined
          ? { subItemParentInTrash: { parentId, nearestAncestorId } }
          : {}),
        ...(linksInTrash.length > 0 && isDependencyProperty(property.definition)
          ? { dependencyLinksInTrash: linksInTrash }
          : {}),
      };
    }),
  );
}

function isDependencyProperty(definition: DocumentProperty["definition"]) {
  return isBlockedByProperty(definition) || isBlockingProperty(definition);
}
