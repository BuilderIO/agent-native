import { ActionContractError } from "@agent-native/core";
import type {
  LiveCopyCommit,
  LiveCopyPersistOutcome,
} from "@agent-native/core/collab";
import type { DbExec } from "@agent-native/core/db";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";

import {
  BlocksFieldRevisionConflictError,
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
  readBlocksFieldIdentity,
} from "../../actions/_blocks-field-identity.js";
import { reconcileInlineDatabasesForDocumentWithDb } from "../../actions/_content-database-lifecycle.js";
import { lockDatabaseMemberships } from "../../actions/_database-membership-lock.js";
import { assertAgentsMayEditPageText } from "../../actions/_document-agent-lock.js";
import {
  documentContentHash,
  documentRevisionToken,
} from "../../actions/_document-edit-mutation.js";
import { assertSourceAllowsPageEdit } from "../../actions/_document-source.js";
import { HISTORY_IDLE_MS } from "../../app/components/editor/document-history-session.js";
import type { EditorBlockIds } from "../../shared/block-identity-ids.js";
import { changedBlocksBetween } from "../../shared/document-intent-merge.js";
import { getDb, schema } from "../db/index.js";
import { followCommentAnchors } from "../lib/comment-anchor-follow.js";
import {
  documentAttributionActor,
  documentEditAttribution,
} from "../lib/document-attribution.js";
import { recordDocumentBodyIntent } from "../lib/document-body-intents.js";
import { recordDocumentBodyStep } from "../lib/document-body-steps.js";
import {
  recordDocumentHistoryTransition,
  type DocumentHistoryCause,
} from "../lib/document-history.js";
import { nextDocumentUpdatedAt } from "../lib/document-updated-at.js";
import { firstRow } from "../lib/first-row.js";
import {
  isLinkedToLocalFile,
  liveBodyWriterFlagsOn,
  liveBodyWriterGateForRow,
} from "../lib/live-body-writer.js";
import { syncPageLinks } from "../lib/page-links.js";
import { syncPrivateBodyReferences } from "../lib/private-icon-references.js";
import {
  rebaselinePageForCanonicalBody,
  type PageRebaselineReport,
} from "../lib/suggestion-rebaseline.js";
import { liveCopyAnchorText } from "./anchor-text.js";
import { liveCopyBlockIds } from "./block-ids.js";
import {
  liveBodySwitchBlockers,
  type LiveBodySwitchBlocker,
} from "./eligibility.js";
import { drizzleOverExec } from "./exec-db.js";
import {
  currentContentBodyWriteCause,
  liveBodyConversionFor,
  type ContentBodyIntentRecord,
  type ContentBodyWriteCause,
  type LiveBodyConversion,
} from "./write-cause.js";

type ContentDb = ReturnType<typeof getDb>;

/** What one live-copy commit wrote to its page, read back in the same transaction. */
export interface PersistedContentBodyCommit {
  /** The page body before this commit. */
  before: string;
  /** The page body this commit wrote: the live copy's derived text. */
  after: string;
  /** The page's `updatedAt` before this commit. */
  beforeUpdatedAt: string;
  bodyRevision: number;
  updatedAt: string;
  /** Inline collections the new body no longer holds, now in Trash. */
  softDeletedDatabaseIds: string[];
}

const persistedCommits = new WeakMap<DbExec, PersistedContentBodyCommit>();

/**
 * What the binding's persist wrote in transaction `tx`, for a caller's own
 * `mutateLiveCopy` persist, which core runs after it in the same
 * transaction. `undefined` on an unchanged edit, which commits no live copy.
 * A server write whose page left its live copy never gets this far: persist
 * refuses it with `LIVE_BODY_WRITE_PATH_CHANGED`.
 */
export function persistedContentBodyCommit(
  tx: DbExec,
): PersistedContentBodyCommit | undefined {
  return persistedCommits.get(tx);
}

export type LiveBodyConversionErrorCode =
  | "base_changed"
  | "flag_off"
  | "ineligible"
  | "live_edits"
  | "local_file"
  | "opted_out"
  | "rebaseline_blocked";

export class LiveBodyConversionError extends Error {
  constructor(
    readonly code: LiveBodyConversionErrorCode,
    readonly documentId: string,
    message: string,
    /** For `rebaseline_blocked`: the suggestions or comments that refused it. */
    readonly blocked?: Omit<
      Extract<PageRebaselineReport, { status: "blocked" }>,
      "status"
    >,
    /** For `ineligible`: why writers that reach the page can't take its live copy. */
    readonly blockers?: LiveBodySwitchBlocker[],
  ) {
    super(message);
    this.name = "LiveBodyConversionError";
  }
}

/** The refusal of a switch while writers that reach the page can't route. */
export function liveBodySwitchIneligible(
  documentId: string,
  blockers: LiveBodySwitchBlocker[],
): LiveBodyConversionError {
  return new LiveBodyConversionError(
    "ineligible",
    documentId,
    `Page ${documentId} can't take body writes through its live copy while writers that reach it can't (${blockers.join(", ")}).`,
    undefined,
    blockers,
  );
}

// A typing session sends a commit every few hundred milliseconds. History
// writes at most one row per this interval, and never rewrites one. A commit
// inside the interval writes none, and the next row written records the state
// it replaces, so a session's final state reaches History with the next
// commit. An agent's edit made on a body no row holds finds it from the
// commits' body steps.
const LIVE_COPY_HISTORY_INTERVAL_MS = 2_000;

const pageColumns = {
  id: schema.documents.id,
  title: schema.documents.title,
  content: schema.documents.content,
  bodyRevision: schema.documents.bodyRevision,
  collabBodyRevision: schema.documents.collabBodyRevision,
  liveBodySwitchedAt: schema.documents.liveBodySwitchedAt,
  liveBodyOptedOutAt: schema.documents.liveBodyOptedOutAt,
  liveCopyVersion: schema.documents.liveCopyVersion,
  ownerEmail: schema.documents.ownerEmail,
  orgId: schema.documents.orgId,
  updatedAt: schema.documents.updatedAt,
  trashedAt: schema.documents.trashedAt,
  agentTextLocked: schema.documents.agentTextLocked,
  sourceMode: schema.documents.sourceMode,
  sourceWriteMode: schema.documents.sourceWriteMode,
  sourceRootPath: schema.documents.sourceRootPath,
  sourcePath: schema.documents.sourcePath,
};

export type PageRow = {
  id: string;
  title: string;
  content: string;
  bodyRevision: number;
  collabBodyRevision: number | null;
  liveBodySwitchedAt: string | null;
  liveBodyOptedOutAt: string | null;
  liveCopyVersion: number | null;
  ownerEmail: string;
  orgId: string | null;
  updatedAt: string;
  trashedAt: string | null;
  agentTextLocked: number;
  sourceMode: string | null;
  sourceRootPath: string | null;
  sourcePath: string | null;
};

type BlocksFields = Awaited<ReturnType<typeof lockPrimaryBlocksFields>>;

export interface LockedPage {
  page: PageRow;
  blocksFields: BlocksFields;
  lockedDatabaseIds: ReadonlySet<string>;
}

function scopeChanged(message: string): never {
  throw new ActionContractError(message, {
    errorCode: "DOCUMENT_METADATA_SCOPE_CHANGED",
    statusCode: 409,
  });
}

function requirePrimaryBlocksField(locked: LockedPage, propertyId: string) {
  const field = locked.blocksFields.find(
    (field) => field.propertyId === propertyId,
  );
  if (!field)
    scopeChanged(
      "Primary Blocks membership changed before the operation completed.",
    );
  return field;
}

/**
 * Locks a page for a body write in Content's row-lock order: the collection
 * it backs, those containing it, the inline collections it owns and the cause's `lockCollections`,
 * in one id-ordered pass; then its memberships; then the page row. Core
 * takes `_collab_docs` after all of them. Undefined when the page does not
 * exist.
 */
async function lockPageForBodyWrite(
  db: ContentDb,
  documentId: string,
  lockCollections: readonly string[] = [],
): Promise<LockedPage | undefined> {
  // guard:allow-unscoped — reads the owner of a page whose write the collab route or the calling action already authorized.
  const [owner] = await db
    .select({ ownerEmail: schema.documents.ownerEmail })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  if (!owner) return undefined;
  const memberships = await pageMemberships(db, documentId);
  const requiredCollections = [
    ...new Set([...lockCollections, ...memberships.values()]),
  ];
  const collectionColumns = {
    id: schema.contentDatabases.id,
    documentId: schema.contentDatabases.documentId,
    ownerDocumentId: schema.contentDatabases.ownerDocumentId,
    ownerEmail: schema.contentDatabases.ownerEmail,
    deletedAt: schema.contentDatabases.deletedAt,
  };
  const databases = await db
    .select(collectionColumns)
    .from(schema.contentDatabases)
    .leftJoin(
      schema.documents,
      eq(schema.documents.id, schema.contentDatabases.documentId),
    )
    .where(
      or(
        and(
          eq(schema.documents.id, documentId),
          eq(schema.documents.ownerEmail, owner.ownerEmail),
        ),
        and(
          eq(schema.contentDatabases.ownerDocumentId, documentId),
          eq(schema.contentDatabases.ownerEmail, owner.ownerEmail),
          or(
            isNull(schema.contentDatabases.deletedAt),
            isNull(schema.documents.trashedAt),
          ),
        ),
        requiredCollections.length > 0
          ? inArray(schema.contentDatabases.id, requiredCollections)
          : undefined,
      ),
    )
    .orderBy(sql`${schema.contentDatabases.id} COLLATE "C"`);
  if (databases.filter((row) => row.documentId === documentId).length > 1) {
    scopeChanged(
      "The document's backing collection changed. Read the document again and retry.",
    );
  }
  if (
    requiredCollections.some((id) => !databases.some((row) => row.id === id))
  ) {
    scopeChanged(
      "The document's collection changed while it saved. Read the document again and retry.",
    );
  }
  for (const database of databases) {
    const changesCollection =
      lockCollections.includes(database.id) ||
      database.documentId === documentId ||
      database.ownerDocumentId === documentId;
    // Membership-only saves can share this policy lock; collection mutations still conflict.
    const locked = firstRow(
      await db
        .select(collectionColumns)
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, database.id))
        .for(changesCollection ? "update" : "share"),
    );
    if (
      !locked ||
      locked.documentId !== database.documentId ||
      locked.ownerDocumentId !== database.ownerDocumentId ||
      locked.ownerEmail !== database.ownerEmail ||
      locked.deletedAt !== database.deletedAt
    ) {
      scopeChanged(
        "The document's collection changed while it saved. Read the document again and retry.",
      );
    }
  }
  await lockDatabaseMemberships(db, [...memberships.keys()]);
  await assertMembershipsLocked(db, documentId, memberships);
  const blocksFields = await lockPrimaryBlocksFields(db, documentId, {
    heldMembershipIds: new Set(memberships.keys()),
  });
  // guard:allow-unscoped — locks the page row whose owner was read above, for a write already authorized.
  const [page] = await db
    .select(pageColumns)
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId))
    .for("update");
  if (!page) return undefined;
  if (page.ownerEmail !== owner.ownerEmail) {
    scopeChanged(
      `Page ${documentId} changed owner while its body was being written. Read it again and retry.`,
    );
  }
  await assertMembershipsLocked(db, documentId, memberships);
  return {
    page: page as PageRow,
    blocksFields,
    lockedDatabaseIds: new Set(databases.map((row) => row.id)),
  };
}

async function pageMemberships(
  db: ContentDb,
  documentId: string,
): Promise<Map<string, string>> {
  // guard:allow-unscoped — lists the memberships of a page whose write was already authorized.
  const rows = await db
    .select({
      id: schema.contentDatabaseItems.id,
      databaseId: schema.contentDatabaseItems.databaseId,
    })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.documentId, documentId));
  return new Map(rows.map((row) => [row.id, row.databaseId]));
}

/**
 * Membership locks protect existing rows. A new row, or a collection changed
 * before those locks, must not add a collection lock after the page lock.
 */
async function assertMembershipsLocked(
  db: ContentDb,
  documentId: string,
  lockedMemberships: ReadonlyMap<string, string>,
): Promise<void> {
  const current = await pageMemberships(db, documentId);
  const added = [...current]
    .filter(([id]) => !lockedMemberships.has(id))
    .map(([, databaseId]) => databaseId);
  // A Files row added since discovery stays unlocked and its alias lags.
  const addedCollections =
    added.length > 0
      ? await db
          .select({ systemRole: schema.contentDatabases.systemRole })
          .from(schema.contentDatabases)
          .where(inArray(schema.contentDatabases.id, added))
      : [];
  const addedOutsideFiles =
    addedCollections.length < new Set(added).size ||
    addedCollections.some((database) => database.systemRole !== "files");
  if (
    addedOutsideFiles ||
    [...lockedMemberships].some(
      ([id, databaseId]) => current.get(id) !== databaseId,
    )
  ) {
    scopeChanged(
      "The document's collection changed while it saved. Read the document again and retry.",
    );
  }
}

/**
 * Refuses a server write whose page left its live copy after the write
 * chose it. A commit persist leaves alone would put the edit in Yjs and not
 * in SQL; the writer can take its legacy path instead.
 */
function writePathChanged(documentId: string, reason: string): never {
  throw new ActionContractError(
    `Page ${documentId} stopped taking writes through its live copy (${reason}) while this write was in flight. Read it again and retry.`,
    {
      errorCode: "LIVE_BODY_WRITE_PATH_CHANGED",
      statusCode: 409,
      details: { documentId, reason },
    },
  );
}

// Live-copy commits bypass update-document's mutation checks.
function assertEditablePage(page: PageRow, cause?: ContentBodyWriteCause) {
  if (cause?.bySource) return;
  assertNotTrashed(page);
  assertSourceAllowsPageEdit(page);
}

function assertNotTrashed(page: PageRow): void {
  if (page.trashedAt) {
    throw new ActionContractError("Document not found.", {
      errorCode: "DOCUMENT_NOT_FOUND",
      statusCode: 404,
    });
  }
}

/**
 * Locks a page in Content's order, as persist locks it, for a write that runs
 * in a live-copy transaction without a body commit: mutateLiveCopy's own
 * `persist` on an edit that changed nothing. Pass that persist's `tx`; a
 * `getDb()` handle is another connection, outside the commit's locks.
 * Refuses a page in Trash; undefined when the page does not exist.
 */
export async function lockLiveCopyPage(
  tx: DbExec,
  documentId: string,
): Promise<LockedPage | undefined> {
  const locked = await lockPageForBodyWrite(drizzleOverExec(tx), documentId);
  if (locked) assertEditablePage(locked.page);
  return locked;
}

type EditorHistory =
  | { kind: "record"; cause: DocumentHistoryCause }
  | { kind: "skip" };

/**
 * History for a commit no server writer caused: the editor's own updates.
 * They join the actor's open session, at most one row per interval.
 */
async function editorHistory(
  db: ContentDb,
  page: PageRow,
  documentId: string,
  actorEmail: string | null,
  now: string,
): Promise<EditorHistory> {
  const [latest] = await db
    .select({
      groupId: schema.documentVersions.groupId,
      groupKind: schema.documentVersions.groupKind,
      checkpointKind: schema.documentVersions.checkpointKind,
      actorEmail: schema.documentVersions.actorEmail,
      createdAt: schema.documentVersions.createdAt,
      updatedAt: schema.documentVersions.updatedAt,
    })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.ownerEmail, page.ownerEmail),
        eq(schema.documentVersions.documentId, documentId),
      ),
    )
    .orderBy(
      desc(schema.documentVersions.createdAt),
      sql`case when ${schema.documentVersions.checkpointKind} = 'after' then 0 else 1 end`,
      desc(schema.documentVersions.id),
    )
    .limit(1);
  const base = {
    actorEmail,
    actorKind: "human" as const,
    origin: "collab",
    operation: "live-copy-update",
  };
  if (
    latest?.groupId &&
    latest.groupKind === "human_session" &&
    latest.actorEmail === actorEmail &&
    Date.parse(now) - Date.parse(latest.updatedAt ?? latest.createdAt) <
      HISTORY_IDLE_MS
  ) {
    if (
      latest.checkpointKind === "after" &&
      Date.parse(now) - Date.parse(latest.createdAt) <
        LIVE_COPY_HISTORY_INTERVAL_MS
    ) {
      return { kind: "skip" };
    }
    return {
      kind: "record",
      cause: {
        ...base,
        groupId: latest.groupId,
        groupKind: "human_session",
      },
    };
  }
  return {
    kind: "record",
    cause: {
      ...base,
      groupId: `human:${actorEmail ?? "unknown"}:${crypto.randomUUID()}`,
      groupKind: "human_session",
    },
  };
}

function serverHistoryCause(
  cause: ContentBodyWriteCause,
  actorEmail: string | null,
): DocumentHistoryCause {
  return {
    ctx: cause.ctx,
    // Without an action context, SQL attribution takes the request's user;
    // History must name the same actor.
    ...(cause.ctx ? {} : { actorEmail }),
    ...(cause.bySource ? { actorKind: "source" as const } : {}),
    operation: cause.operation,
    ...(cause.origin ? { origin: cause.origin } : {}),
    ...(cause.historySessionId
      ? { historySessionId: cause.historySessionId }
      : {}),
    ...cause.historyGrouping,
  };
}

async function recordBodyIntent(
  db: ContentDb,
  documentId: string,
  page: PageRow,
  record: ContentBodyIntentRecord,
  commit: { after: string; committedRevision: number; now: string },
): Promise<void> {
  await recordDocumentBodyIntent({
    db,
    ownerEmail: page.ownerEmail,
    orgId: page.orgId ?? "",
    documentId,
    intent: {
      ...record.intent,
      authoredBaseRevision:
        record.intent.authoredBaseRevision ?? page.bodyRevision,
    },
    candidateHash: record.candidateHash ?? documentContentHash(commit.after),
    metadataHash: record.metadataHash,
    changedBlockIndexes:
      record.changedBlockIndexes ??
      changedBlocksBetween(page.content, commit.after),
    displacedCheckpointId: record.displacedCheckpointId,
    committedRevision: commit.committedRevision,
    canonicalChanged: commit.after !== page.content,
    now: commit.now,
  });
}

/**
 * Writes `text` as the page body with everything a body write keeps in step:
 * revision, attribution, blocks-field identity, callout references, History,
 * body intent and inline collections. The caller holds the page lock.
 */
async function writeBody(args: {
  tx: DbExec;
  db: ContentDb;
  documentId: string;
  locked: LockedPage;
  text: string;
  /** The `_collab_docs.version` this commit leaves stored. */
  liveCopyVersion: number;
  cause: ContentBodyWriteCause | undefined;
  editorIds?: EditorBlockIds;
  extraColumns?: Partial<typeof schema.documents.$inferInsert>;
  /**
   * The conversion commit's re-baseline moves comment quotes from the text
   * the live copy showed; following them from the stored body as well would
   * move them twice.
   */
  rebaselinesAnchors?: true;
}): Promise<PersistedContentBodyCommit> {
  const { db, documentId, text, cause } = args;
  const { page, blocksFields, lockedDatabaseIds } = args.locked;
  const expected = cause?.expectedBlocksFieldRevision;
  const identity = cause?.blocksFieldIdentity;
  if (expected) requirePrimaryBlocksField(args.locked, expected.propertyId);
  if (identity) requirePrimaryBlocksField(args.locked, identity.propertyId);
  const changed = text !== page.content;
  // A cause carries the caller; the editor's own updates have none.
  if (changed) assertAgentsMayEditPageText(page, cause?.ctx);
  const bodyRevision = page.bodyRevision + (changed ? 1 : 0);
  const updatedAt = changed
    ? nextDocumentUpdatedAt(page.updatedAt)
    : page.updatedAt;
  const title = changed ? (cause?.title ?? page.title) : page.title;
  const actor = cause?.bySource ? null : documentAttributionActor(cause?.ctx);
  // guard:allow-unscoped — writes the page row this transaction locked, for a write already authorized.
  await db
    .update(schema.documents)
    .set({
      ...args.extraColumns,
      collabBodyRevision: bodyRevision,
      liveCopyVersion: args.liveCopyVersion,
      ...(changed
        ? {
            content: text,
            bodyRevision,
            updatedAt,
            ...(title !== page.title ? { title } : {}),
            ...(actor ? documentEditAttribution(actor) : {}),
          }
        : {}),
    })
    .where(eq(schema.documents.id, documentId));

  let softDeletedDatabaseIds: string[] = [];
  if (changed) {
    await recordDocumentBodyStep({
      db,
      ownerEmail: page.ownerEmail,
      documentId,
      bodyRevision: page.bodyRevision,
      before: page.content,
      after: text,
      now: updatedAt,
    });
    for (const field of blocksFields) {
      await persistBlocksFieldIdentity({
        db,
        ownerEmail: field.ownerEmail,
        documentId,
        propertyId: field.propertyId,
        previousMarkdown: page.content,
        markdown: text,
        ...(expected?.propertyId === field.propertyId
          ? { expectedRevision: expected.revision }
          : {}),
        ...(identity?.propertyId === field.propertyId
          ? {
              preferredIdsByPath: identity.preferredIdsByPath,
              rejectCrossFieldIdRemapping: identity.rejectCrossFieldIdRemapping,
            }
          : {}),
        ...(args.editorIds ? { editorIds: args.editorIds } : {}),
        now: updatedAt,
      });
    }
    const bodies = { documentId, before: page.content, after: text };
    if (cause?.bySource) {
      await syncPageLinks(db, bodies);
    } else {
      await syncPrivateBodyReferences(db, {
        ...bodies,
        userEmail: actor ?? page.ownerEmail,
        ownerEmail: page.ownerEmail,
        orgId: page.orgId,
        ...(cause?.calloutSource ? { source: cause.calloutSource } : {}),
      });
    }
    const history: EditorHistory = cause
      ? { kind: "record", cause: serverHistoryCause(cause, actor) }
      : await editorHistory(db, page, documentId, actor, updatedAt);
    if (history.kind === "record") {
      await recordDocumentHistoryTransition({
        db,
        ownerEmail: page.ownerEmail,
        documentId,
        before: { title: page.title, content: page.content },
        after: { title, content: text },
        beforeBodyRevision: page.bodyRevision,
        afterBodyRevision: bodyRevision,
        cause: history.cause,
        now: updatedAt,
      });
    }
    softDeletedDatabaseIds = await reconcileInlineDatabasesForDocumentWithDb({
      db,
      documentId,
      content: text,
      ownerEmail: page.ownerEmail,
      now: updatedAt,
      lockedDatabaseIds,
    });
    if (!args.rebaselinesAnchors) {
      await followCommentAnchors(args.tx, {
        documentId,
        before: page.content,
        after: text,
      });
    }
  }
  if (cause?.intent) {
    await recordBodyIntent(db, documentId, page, cause.intent, {
      after: text,
      committedRevision: bodyRevision,
      now: updatedAt,
    });
  }
  const persisted = {
    before: page.content,
    after: text,
    beforeUpdatedAt: page.updatedAt,
    bodyRevision,
    updatedAt,
    softDeletedDatabaseIds,
  };
  persistedCommits.set(args.tx, persisted);
  return persisted;
}

/**
 * Switches a page whose live copy now holds `text`. Runs in the transaction
 * that committed the copy, or, when the copy already held the body, in the
 * one core opens for the conversion's own persist. The page's pending
 * suggestions and comment quotes move onto the new body in the same
 * transaction; when one of them would lose its target, the switch throws
 * `rebaseline_blocked` and nothing commits.
 */
export async function persistLiveBodyConversion(
  tx: DbExec,
  conversion: LiveBodyConversion,
  text: string,
  liveCopyVersion: number,
): Promise<PersistedContentBodyCommit> {
  const db = drizzleOverExec(tx);
  const locked = await lockPageForBodyWrite(db, conversion.documentId);
  const page = locked?.page;
  if (!locked || !page || page.bodyRevision !== conversion.baseRevision) {
    throw new LiveBodyConversionError(
      "base_changed",
      conversion.documentId,
      `Page ${conversion.documentId} changed while it was being switched to its live copy.`,
    );
  }
  if (conversion.unlessOptedOut && page.liveBodyOptedOutAt) {
    throw new LiveBodyConversionError(
      "opted_out",
      conversion.documentId,
      `Page ${conversion.documentId} was sent back to its legacy writer, so the backfill leaves it there.`,
    );
  }
  if (isLinkedToLocalFile(page)) {
    throw new LiveBodyConversionError(
      "local_file",
      conversion.documentId,
      `Page ${conversion.documentId} is linked to a local file, so it can't take body writes through its live copy.`,
    );
  }
  if (!(await liveBodyWriterFlagsOn(page, { transaction: tx }))) {
    throw new LiveBodyConversionError(
      "flag_off",
      conversion.documentId,
      `The live-copy writer is off for page ${conversion.documentId}'s owner.`,
    );
  }
  assertNotTrashed(page);
  // Again under the page lock: a link or membership may have landed since the
  // switch checked.
  const blockers = await liveBodySwitchBlockers(tx, conversion.documentId);
  if (blockers?.length) {
    throw liveBodySwitchIneligible(conversion.documentId, blockers);
  }
  const previousLiveText = await liveCopyAnchorText(tx, conversion.documentId);
  const now = new Date().toISOString();
  const cause = currentContentBodyWriteCause();
  const committed = await writeBody({
    tx,
    db,
    documentId: conversion.documentId,
    locked,
    text,
    liveCopyVersion,
    cause:
      cause && page.sourceMode === "github"
        ? { ...cause, ctx: undefined, bySource: true }
        : cause,
    extraColumns: { liveBodySwitchedAt: now, liveBodyOptedOutAt: null },
    rebaselinesAnchors: true,
  });
  const rebaseline = await rebaselinePageForCanonicalBody(tx, {
    documentId: conversion.documentId,
    stored: page.content,
    canonical: committed.after,
    storedRevision: documentRevisionToken(page.bodyRevision, page.content),
    canonicalRevision: documentRevisionToken(
      committed.bodyRevision,
      committed.after,
    ),
    previousLiveText,
    now,
  });
  if (rebaseline.status === "moved") {
    throw new LiveBodyConversionError(
      "base_changed",
      conversion.documentId,
      `Suggestion ${rebaseline.ids.join(", ")} changed while page ${conversion.documentId} was being switched to its live copy.`,
    );
  }
  if (rebaseline.status === "blocked") {
    throw new LiveBodyConversionError(
      "rebaseline_blocked",
      conversion.documentId,
      `Page ${conversion.documentId} can't be switched to its live copy: ${rebaseline.reason} (${rebaseline.ids.join(", ")}).`,
      { reason: rebaseline.reason, ids: rebaseline.ids },
    );
  }
  return committed;
}

/**
 * The binding's persist: derives the page from its live copy in the commit's
 * transaction. It rechecks the gate under the page lock and leaves a page
 * that went back to its legacy writer alone.
 */
export async function persistContentLiveCopy(
  tx: DbExec,
  commit: LiveCopyCommit,
): Promise<LiveCopyPersistOutcome> {
  const conversion = liveBodyConversionFor(commit.docId);
  if (conversion) {
    await persistLiveBodyConversion(
      tx,
      conversion,
      commit.text,
      commit.version,
    );
    return { derived: true };
  }
  const cause = currentContentBodyWriteCause();
  if (!cause && commit.origin !== "update") {
    throw new Error(
      `A server write to page ${commit.docId}'s live copy has no cause; wrap it in withContentBodyWriteCause.`,
    );
  }
  const db = drizzleOverExec(tx);
  // guard:allow-unscoped — compares the commit with the page body the collab route already authorized it to write.
  const saved = cause
    ? undefined
    : firstRow(
        await db
          .select({ content: schema.documents.content })
          .from(schema.documents)
          .where(eq(schema.documents.id, commit.docId)),
      );
  const pendingEditorIds =
    cause?.operation === "accept-suggestion" ||
    cause?.operation === "reopen-suggestion" ||
    (saved !== undefined && saved.content !== commit.text)
      ? liveCopyBlockIds(commit.state)
      : null;
  const locked = await lockPageForBodyWrite(
    db,
    commit.docId,
    cause?.lockCollections,
  );
  const gate = await liveBodyWriterGateForRow(locked?.page, {
    transaction: tx,
  });
  if (!locked || gate.writePath === "legacy") {
    const reason = gate.writePath === "legacy" ? gate.reason : "no_page";
    if (cause) writePathChanged(commit.docId, reason);
    // An editor update still commits, as on main. It moves the live copy
    // past `live_copy_version`, so the gate keeps the page legacy until it
    // is converted again.
    return { derived: false, reason };
  }
  assertEditablePage(locked.page, cause);
  await cause?.beforeWrite?.(tx);
  const editorIds =
    commit.text === locked.page.content
      ? null
      : await (pendingEditorIds ??
          (cause ? null : liveCopyBlockIds(commit.state)));
  await writeBody({
    tx,
    db,
    documentId: commit.docId,
    locked,
    text: commit.text,
    liveCopyVersion: commit.version,
    cause,
    ...(editorIds ? { editorIds } : {}),
  });
  return { derived: true };
}

/**
 * The persist an edit that changed nothing gets, which core runs in place of
 * the binding's: it locks the page in Content's order and records the
 * cause's intent at the current revision, as a legacy save records an
 * accepted no-op.
 */
export async function persistUnchangedContentBodyEdit(
  tx: DbExec,
  documentId: string,
  cause: ContentBodyWriteCause,
): Promise<void> {
  const db = drizzleOverExec(tx);
  const locked = await lockPageForBodyWrite(
    db,
    documentId,
    cause.lockCollections,
  );
  const gate = await liveBodyWriterGateForRow(locked?.page, {
    transaction: tx,
  });
  if (!locked || gate.writePath === "legacy") {
    writePathChanged(
      documentId,
      gate.writePath === "legacy" ? gate.reason : "no_page",
    );
  }
  assertEditablePage(locked.page, cause);
  await cause.beforeWrite?.(tx);
  const expected = cause.expectedBlocksFieldRevision;
  if (expected) {
    requirePrimaryBlocksField(locked, expected.propertyId);
    const { revision } = await readBlocksFieldIdentity({
      db,
      documentId,
      propertyId: expected.propertyId,
      markdown: locked.page.content,
    });
    if (revision !== expected.revision) {
      throw new BlocksFieldRevisionConflictError(
        `Blocks field revision conflict: expected ${expected.revision}, current ${revision}`,
      );
    }
  }
  const identity = cause.blocksFieldIdentity;
  if (identity) {
    const field = requirePrimaryBlocksField(locked, identity.propertyId);
    await persistBlocksFieldIdentity({
      db,
      ownerEmail: field.ownerEmail,
      documentId,
      propertyId: field.propertyId,
      previousMarkdown: locked.page.content,
      markdown: locked.page.content,
      ...(expected?.propertyId === field.propertyId
        ? { expectedRevision: expected.revision }
        : {}),
      preferredIdsByPath: identity.preferredIdsByPath,
      rejectCrossFieldIdRemapping: identity.rejectCrossFieldIdRemapping,
      now: new Date().toISOString(),
    });
  }
  if (cause.intent) {
    await recordBodyIntent(db, documentId, locked.page, cause.intent, {
      after: locked.page.content,
      committedRevision: locked.page.bodyRevision,
      now: new Date().toISOString(),
    });
  }
}
