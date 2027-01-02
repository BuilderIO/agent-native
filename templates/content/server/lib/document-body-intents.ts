import { createHash } from "node:crypto";

import { and, asc, desc, eq, gt, inArray, lte } from "drizzle-orm";

import type { PriorDocumentBodyIntent } from "../../shared/document-intent-merge.js";
import type { DocumentBodyIntent } from "../../shared/document-intent-order.js";
import { getDb, schema } from "../db/index.js";

type ContentDb = ReturnType<typeof getDb>;

export async function readDocumentBodyIntents(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  afterRevision: number;
  throughRevision: number;
}): Promise<
  Array<
    PriorDocumentBodyIntent & {
      candidateHash: string | null;
      liveSynced: boolean;
      createdAt: string;
    }
  >
> {
  const rows = await args.db
    .select()
    .from(schema.documentBodyIntents)
    .where(
      and(
        eq(schema.documentBodyIntents.ownerEmail, args.ownerEmail),
        eq(schema.documentBodyIntents.documentId, args.documentId),
        gt(schema.documentBodyIntents.committedRevision, args.afterRevision),
        lte(schema.documentBodyIntents.committedRevision, args.throughRevision),
      ),
    )
    .orderBy(asc(schema.documentBodyIntents.committedRevision));
  return rows.map((row) => ({
    writerId: row.writerId,
    operationId: row.operationId,
    ...(row.generation === null ? {} : { generation: row.generation }),
    authoredBaseRevision: row.authoredBaseRevision,
    committedRevision: row.committedRevision,
    affectedBlockIndexes: JSON.parse(row.affectedBlockIndexesJson) as number[],
    canonicalChanged: row.canonicalChanged,
    candidateHash: row.candidateHash,
    liveSynced: row.liveSynced,
    createdAt: row.createdAt,
  }));
}

export const SET_ASIDE_OPERATION = "update-document-set-aside";

/**
 * The revisions of those `saves` whose editor got a notice that a change was
 * left out. Such a save keeps the body it replaced in the same transaction.
 */
export async function savesWithNotice(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  saves: Array<{ committedRevision: number; createdAt: string }>;
}): Promise<Set<number>> {
  if (!args.saves.length) return new Set();
  const versions = schema.documentVersions;
  const rows = await args.db
    .select({ createdAt: versions.createdAt })
    .from(versions)
    .where(
      and(
        eq(versions.ownerEmail, args.ownerEmail),
        eq(versions.documentId, args.documentId),
        eq(versions.operation, SET_ASIDE_OPERATION),
        inArray(
          versions.createdAt,
          args.saves.map((save) => save.createdAt),
        ),
      ),
    );
  const noticed = new Set(rows.map((row) => row.createdAt));
  return new Set(
    args.saves
      .filter((save) => noticed.has(save.createdAt))
      .map((save) => save.committedRevision),
  );
}

const MAX_SAVED_BODY_ROWS = 128;

interface SavedBody {
  content: string;
  fromEditor: boolean | null;
  disputed: boolean;
}

function savedFromEditor(row: {
  groupKind: string | null;
  actorKind: string | null;
  origin: string | null;
}): boolean | null {
  if (row.groupKind === "agent_run" || row.groupKind === "operation")
    return false;
  return row.groupKind === "human_session" &&
    row.actorKind === "human" &&
    row.origin === "frontend"
    ? true
    : null;
}

/**
 * The bodies saved at `revisions`, and whether a person's editor saved each;
 * false only where History names an agent or an operation such as an import or
 * a restore. A page's first body has only the row written before its first
 * change, which doesn't say who saved it. `disputed` when rows of one revision
 * hold different text: something wrote the page without recording it.
 */
export async function readSavedBodies(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  revisions: number[];
}): Promise<Map<number, SavedBody>> {
  const bodies = new Map<number, SavedBody>();
  if (!args.revisions.length) return bodies;
  const versions = schema.documentVersions;
  const rows = await args.db
    .select({
      revision: versions.bodyRevision,
      content: versions.content,
      groupKind: versions.groupKind,
      actorKind: versions.actorKind,
      origin: versions.origin,
      kind: versions.checkpointKind,
    })
    .from(versions)
    .where(
      and(
        eq(versions.ownerEmail, args.ownerEmail),
        eq(versions.documentId, args.documentId),
        inArray(versions.bodyRevision, args.revisions),
        inArray(versions.checkpointKind, ["before", "after"]),
      ),
    )
    .orderBy(
      asc(versions.checkpointKind),
      asc(versions.createdAt),
      asc(versions.id),
    )
    .limit(MAX_SAVED_BODY_ROWS);
  for (const row of rows) {
    if (row.revision === null) continue;
    const saved = bodies.get(row.revision);
    if (saved) saved.disputed ||= saved.content !== row.content;
    else
      bodies.set(row.revision, {
        content: row.content,
        fromEditor: row.kind === "after" ? savedFromEditor(row) : null,
        disputed: false,
      });
  }
  return bodies;
}

export async function findDocumentBodyIntent(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  writerId: string;
  operationId: string;
}): Promise<typeof schema.documentBodyIntents.$inferSelect | null> {
  const [intent] = await args.db
    .select()
    .from(schema.documentBodyIntents)
    .where(
      and(
        eq(schema.documentBodyIntents.ownerEmail, args.ownerEmail),
        eq(schema.documentBodyIntents.documentId, args.documentId),
        eq(schema.documentBodyIntents.writerId, args.writerId),
        eq(schema.documentBodyIntents.operationId, args.operationId),
      ),
    )
    .limit(1);
  return intent ?? null;
}

export async function findDocumentBodyBase(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  contentHash: string;
  revision: number;
}): Promise<string | null> {
  const versions = await args.db
    .select({ content: schema.documentVersions.content })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.ownerEmail, args.ownerEmail),
        eq(schema.documentVersions.documentId, args.documentId),
        eq(schema.documentVersions.bodyRevision, args.revision),
      ),
    )
    .orderBy(desc(schema.documentVersions.createdAt))
    .limit(500);
  return (
    versions.find(
      (version) =>
        `sha256:${createHash("sha256")
          .update(version.content)
          .digest("hex")}` === args.contentHash,
    )?.content ?? null
  );
}

export async function preserveDocumentBodyIntent(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  title: string;
  candidateContent: string;
  actorEmail: string | null;
  origin: string;
  operation: string;
  now: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  await args.db.insert(schema.documentVersions).values({
    id,
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    title: args.title,
    content: args.candidateContent,
    actorEmail: args.actorEmail,
    actorKind: args.origin === "frontend" ? "human" : "agent",
    origin: args.origin,
    groupKind: "operation",
    groupId: `body-intent:${id}`,
    operation: args.operation,
    checkpointKind: "recovery",
    createdAt: args.now,
    updatedAt: args.now,
  });
  return id;
}

export async function recordDocumentBodyIntent(args: {
  db: ContentDb;
  ownerEmail: string;
  orgId: string;
  documentId: string;
  intent: DocumentBodyIntent;
  candidateHash: string;
  metadataHash?: string;
  committedRevision: number;
  changedBlockIndexes: number[];
  canonicalChanged: boolean;
  liveSynced?: boolean;
  displacedCheckpointId?: string;
  now: string;
}) {
  await args.db.insert(schema.documentBodyIntents).values({
    id: crypto.randomUUID(),
    ownerEmail: args.ownerEmail,
    orgId: args.orgId,
    documentId: args.documentId,
    writerId: args.intent.writerId,
    operationId: args.intent.operationId,
    candidateHash: args.candidateHash,
    metadataHash: args.metadataHash ?? null,
    generation: args.intent.generation ?? null,
    authoredBaseRevision: args.intent.authoredBaseRevision,
    committedRevision: args.committedRevision,
    affectedBlockIndexesJson: JSON.stringify(args.changedBlockIndexes),
    canonicalChanged: args.canonicalChanged,
    liveSynced: args.liveSynced ?? false,
    displacedCheckpointId: args.displacedCheckpointId ?? null,
    createdAt: args.now,
  });
}
