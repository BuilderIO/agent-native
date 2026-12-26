import { createHash } from "node:crypto";

import {
  ActionContractError,
  defineAction,
  fail,
} from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  loadYDocUpdatedAt,
  type SnapshotAdoptionBeforeCommitContext,
  type SnapshotAdoptionDecision,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { and, asc, desc, eq, isNull, lt } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { readSavedBodies } from "../server/lib/document-body-intents.js";
import {
  documentRevisionToken,
  parseDocumentRevisionToken,
} from "../server/lib/document-revision.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import {
  livePageWithUnseenWrites,
  updateToPage,
} from "../server/lib/live-page.js";
import { otherEditorSeenAt } from "../server/lib/open-editors.js";
import {
  addsOnlyTo,
  bodyHoldsChanges,
  savedWithTyping,
  unsavedWordChanges,
  withoutChange,
} from "../shared/document-intent-merge.js";
import {
  compareLiveBody,
  type LiveBody,
  materializeLiveBody,
} from "../shared/live-body.js";
import { canonicalizeNfm } from "../shared/nfm.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

const ACTIVE_TYPING_RECENCY_MS = 10_000;
// App-server and database clocks can drift slightly; treat any save/live
// difference of 5 s or less as "live may be younger" so we refuse and merge.
const CLOCK_SKEW_GUARD_MS = 5_000;
const MAX_VERIFIED_BASE_STEPS = 8;
const EXPLICIT_RESTORE_OPERATIONS = new Set([
  "restore-document-version",
  "undo-document-change",
]);
export const HISTORY_BACKUP_FAILED_ERROR_CODE = "history_backup_failed";
const ALLOWED_ERROR_NAMES = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "SyntaxError",
  "DatabaseError",
  "PostgresError",
  "NeonDbError",
  "ActionContractError",
  "CollabStateMalformedError",
]);
const SAFE_SQLSTATE_CODE_RE =
  /^(?:[0-9A-Z]{5}|ECONNREFUSED|CONNECT_TIMEOUT|SQLITE_[A-Z_]{1,24})$/;

function safeBackupErrorKind(error: unknown): string {
  if (!error || typeof error !== "object") return "unknown";
  const record = error as { name?: unknown; code?: unknown; cause?: unknown };
  const rawName = typeof record.name === "string" ? record.name : "";
  const name = ALLOWED_ERROR_NAMES.has(rawName) ? rawName : "Error";
  const pickCode = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    return SAFE_SQLSTATE_CODE_RE.test(value) ? value : null;
  };
  const directCode = pickCode(record.code);
  const cause =
    record.cause && typeof record.cause === "object"
      ? (record.cause as { code?: unknown })
      : null;
  const code = directCode ?? (cause ? pickCode(cause.code) : null);
  return code ?? name;
}

export const HISTORY_BACKUP_FAILED_MESSAGE =
  "We couldn't back up your latest text, so the newer version isn't shown yet. Your text is still here. We'll keep trying.";

const adoptionCounters = {
  adopted: 0,
  alreadyAdopted: 0,
  rebase: 0,
  stale: 0,
  refusedBody0: 0,
  refusedEmptySnapshot: 0,
  refusedBrowserSave: 0,
  refusedLiveNewer: 0,
  refusedBlindOverwrite: 0,
  historyBackups: 0,
};

const EMPTY_UPDATE = Y.encodeStateAsUpdate(new Y.Doc());

/** Whether the editor that sent `vector` holds typing the live copy lacks. */
function editorIsAhead(live: Y.Doc, vector: string): boolean {
  try {
    const held = Y.decodeStateVector(Y.encodeStateVector(live));
    for (const [client, clock] of Y.decodeStateVector(
      base64ToUint8Array(vector),
    ))
      if ((held.get(client) ?? 0) < clock) return true;
    return false;
  } catch {
    // coercion-ok: a vector that can't be read says nothing about the editor
    return false;
  }
}

function recordAdoptionMetric(status: string, reason: string) {
  if (status === "adopted") adoptionCounters.adopted += 1;
  else if (status === "already-adopted") adoptionCounters.alreadyAdopted += 1;
  else if (status === "rebase") adoptionCounters.rebase += 1;
  else if (status === "stale") adoptionCounters.stale += 1;
  if (reason === "body0_nonempty_live") adoptionCounters.refusedBody0 += 1;
  else if (reason === "empty_snapshot_live_active")
    adoptionCounters.refusedEmptySnapshot += 1;
  else if (
    reason === "browser_save_live_active" ||
    reason === "browser_save_live_diverged"
  )
    adoptionCounters.refusedBrowserSave += 1;
  else if (reason === "live_newer_no_marker")
    adoptionCounters.refusedLiveNewer += 1;
  else if (reason === "blind_overwrite_active_live")
    adoptionCounters.refusedBlindOverwrite += 1;
  console.info(
    "[content-adopt-snapshot]",
    JSON.stringify({ status, reason, counts: adoptionCounters }),
  );
}

// Retrying the same proposal cannot fix a conversion error. A 422 stops
// this adoption without publishing it or replacing the original Yjs state.
function unreadable(error: unknown): never {
  console.error(
    "adopt-document-snapshot: unreadable live body",
    safeBackupErrorKind(error),
  );
  fail("Could not convert the live page. Your edits are still here.", {
    statusCode: 422,
    errorCode: "unreadable_live_body",
  });
}

async function historyQuery<T>(query: () => PromiseLike<T>): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (error instanceof ActionContractError) throw error;
    console.error(
      "adopt-document-snapshot: history_backup_failed",
      safeBackupErrorKind(error),
    );
    fail(HISTORY_BACKUP_FAILED_MESSAGE, {
      statusCode: 503,
      errorCode: HISTORY_BACKUP_FAILED_ERROR_CODE,
    });
  }
}

function materializeDocCopy(source: Y.Doc, update?: Uint8Array) {
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(source));
    if (update !== undefined) Y.applyUpdate(copy, update);
    const body = materializeLiveBody(copy);
    // Yjs can accept a partial update and defer it until dependencies arrive.
    if (
      update !== undefined &&
      (copy.store.pendingStructs ||
        copy.store.pendingDs ||
        body.kind === "lossy")
    )
      unreadable(new Error("Incomplete or unreadable server update"));
    return body;
  } catch (error) {
    if (error instanceof ActionContractError) throw error;
    unreadable(error);
  } finally {
    copy.destroy();
  }
}

function extractFallbackPlainText(source: Y.Doc): string {
  const parts: string[] = [];
  const walk = (node: unknown) => {
    if (node instanceof Y.XmlText) {
      const text = node.toString();
      if (text) parts.push(text);
      return;
    }
    if (node instanceof Y.XmlElement || node instanceof Y.XmlFragment) {
      for (let i = 0; i < node.length; i += 1) {
        walk(node.get(i));
      }
      if (node instanceof Y.XmlElement && parts.length > 0) {
        parts.push("\n");
      }
    }
  };
  walk(source.getXmlFragment("default"));
  return parts.join("").trim();
}

function parseTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function liveMatchesSaved(live: LiveBody, expected: string): boolean {
  if (live.kind !== "body") return false;
  try {
    const parity = compareLiveBody(live, expected);
    return parity === "match" || parity === "equivalent";
  } catch (error) {
    unreadable(error);
  }
}

function isNonEmptyMarkdown(markdown: string): boolean {
  return markdown.replace(/<empty-block\s*\/>/g, "").trim().length > 0;
}

function nonEmptyBodyLines(markdown: string): string[] {
  return markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line !== "<empty-block/>");
}

/**
 * Checks whether `liveMarkdown` contains every non-empty line of `targetBody`
 * in exact order (pure additions only) and none of the lines replaced out of
 * `prevBody`. Used ONLY for stepping from an initial root (rev 0 or earliest
 * non-empty rev with no older history) where diff(R0, R1) is a single hunk.
 */
function liveHoldsAllLinesFromRoot(
  prevBody: string,
  liveMarkdown: string,
  targetBody: string,
): boolean {
  const targetLines = nonEmptyBodyLines(targetBody);
  if (targetLines.length === 0) return true;
  const targetSet = new Set(targetLines);
  for (const oldLine of nonEmptyBodyLines(prevBody)) {
    if (!targetSet.has(oldLine) && liveMarkdown.includes(oldLine)) {
      return false;
    }
  }
  let cursor = 0;
  for (const line of targetLines) {
    const idx = liveMarkdown.indexOf(line, cursor);
    if (idx === -1) return false;
    cursor = idx + line.length;
  }
  return true;
}

interface VerifiedBaseMatch {
  revNum: number;
  revision: string;
  body: string;
}

interface BodyCreationMetadata {
  groupId: string | null;
  groupKind: string | null;
  actorKind: string | null;
  operation: string | null;
  createdAt: string;
  isCleanOwnBrowserSave: boolean;
  previousSavedBody: string | null;
  verifiedBase: VerifiedBaseMatch | null;
}

async function readBodyCreationMetadata(args: {
  ownerEmail: string;
  documentId: string;
  bodyRevision: number;
  currentSavedBody: string;
  liveBefore: LiveBody;
  hasPriorWrites: boolean;
}): Promise<BodyCreationMetadata | null> {
  const db = getDb();
  const minWindowRev = Math.max(0, args.bodyRevision - MAX_VERIFIED_BASE_STEPS);
  const windowRevs: number[] = [];
  for (let r = minWindowRev; r <= args.bodyRevision; r += 1) {
    windowRevs.push(r);
  }

  // 3.1: Query each distinct revision in the small bounded window (<= 9 revs)
  // individually with deterministic ordering and checkpointKind filtering so
  // 64+ same-revision checkpoints or recovery rows never crowd out earlier
  // revisions.
  const [creatingRows, intentRows, perRevResults, olderRevRows] =
    await Promise.all([
      db
        .select({
          groupId: schema.documentVersions.groupId,
          groupKind: schema.documentVersions.groupKind,
          actorKind: schema.documentVersions.actorKind,
          origin: schema.documentVersions.origin,
          operation: schema.documentVersions.operation,
          createdAt: schema.documentVersions.createdAt,
        })
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.ownerEmail, args.ownerEmail),
            eq(schema.documentVersions.documentId, args.documentId),
            eq(schema.documentVersions.bodyRevision, args.bodyRevision),
            eq(schema.documentVersions.checkpointKind, "after"),
          ),
        )
        .orderBy(
          asc(schema.documentVersions.createdAt),
          asc(schema.documentVersions.id),
        )
        .limit(1),
      db
        .select({
          writerId: schema.documentBodyIntents.writerId,
          authoredBaseRevision: schema.documentBodyIntents.authoredBaseRevision,
        })
        .from(schema.documentBodyIntents)
        .where(
          and(
            eq(schema.documentBodyIntents.ownerEmail, args.ownerEmail),
            eq(schema.documentBodyIntents.documentId, args.documentId),
            eq(schema.documentBodyIntents.committedRevision, args.bodyRevision),
          ),
        )
        .limit(2),
      Promise.all(
        windowRevs.map(async (rev) => {
          const [afterRows, beforeRows] = await Promise.all([
            db
              .select({
                bodyRevision: schema.documentVersions.bodyRevision,
                content: schema.documentVersions.content,
                groupId: schema.documentVersions.groupId,
                groupKind: schema.documentVersions.groupKind,
                actorKind: schema.documentVersions.actorKind,
                origin: schema.documentVersions.origin,
                createdAt: schema.documentVersions.createdAt,
              })
              .from(schema.documentVersions)
              .where(
                and(
                  eq(schema.documentVersions.ownerEmail, args.ownerEmail),
                  eq(schema.documentVersions.documentId, args.documentId),
                  eq(schema.documentVersions.bodyRevision, rev),
                  eq(schema.documentVersions.checkpointKind, "after"),
                ),
              )
              .orderBy(
                asc(schema.documentVersions.createdAt),
                asc(schema.documentVersions.id),
              )
              .limit(1),
            db
              .select({
                bodyRevision: schema.documentVersions.bodyRevision,
                content: schema.documentVersions.content,
                groupId: schema.documentVersions.groupId,
                createdAt: schema.documentVersions.createdAt,
              })
              .from(schema.documentVersions)
              .where(
                and(
                  eq(schema.documentVersions.ownerEmail, args.ownerEmail),
                  eq(schema.documentVersions.documentId, args.documentId),
                  eq(schema.documentVersions.bodyRevision, rev),
                  eq(schema.documentVersions.checkpointKind, "before"),
                ),
              )
              .orderBy(
                asc(schema.documentVersions.createdAt),
                asc(schema.documentVersions.id),
              )
              .limit(1),
          ]);
          return {
            rev,
            after: afterRows.length > 0 ? afterRows[0] : null,
            before: beforeRows.length > 0 ? beforeRows[0] : null,
          };
        }),
      ),
      minWindowRev > 0
        ? db
            .select({ id: schema.documentVersions.id })
            .from(schema.documentVersions)
            .where(
              and(
                eq(schema.documentVersions.ownerEmail, args.ownerEmail),
                eq(schema.documentVersions.documentId, args.documentId),
                lt(schema.documentVersions.bodyRevision, minWindowRev),
              ),
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

  let creatingRow:
    | {
        groupId: string | null;
        groupKind: string | null;
        actorKind: string | null;
        origin: string | null;
        operation: string | null;
        createdAt: string;
      }
    | undefined = creatingRows.length > 0 ? creatingRows[0] : undefined;
  const intentRow = intentRows.length > 0 ? intentRows[0] : undefined;

  if (!creatingRow) {
    // Legacy restore-document-version rows wrote checkpointKind="after" with
    // bodyRevision=null; query only non-recovery after rows with bounded limit.
    const legacyAfterRows = await db
      .select({
        groupId: schema.documentVersions.groupId,
        groupKind: schema.documentVersions.groupKind,
        actorKind: schema.documentVersions.actorKind,
        origin: schema.documentVersions.origin,
        operation: schema.documentVersions.operation,
        createdAt: schema.documentVersions.createdAt,
        content: schema.documentVersions.content,
      })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.ownerEmail, args.ownerEmail),
          eq(schema.documentVersions.documentId, args.documentId),
          isNull(schema.documentVersions.bodyRevision),
          eq(schema.documentVersions.checkpointKind, "after"),
        ),
      )
      .orderBy(
        desc(schema.documentVersions.createdAt),
        desc(schema.documentVersions.id),
      )
      .limit(8);
    const matchingLegacy = legacyAfterRows.find(
      (row) => row.content === args.currentSavedBody,
    );
    if (matchingLegacy) {
      creatingRow = matchingLegacy;
    }
  }

  let groupBeforeContent: string | null = null;
  let groupBeforeRev: number | null = null;
  if (creatingRow?.groupId) {
    const beforeRows = await db
      .select({
        content: schema.documentVersions.content,
        bodyRevision: schema.documentVersions.bodyRevision,
      })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.ownerEmail, args.ownerEmail),
          eq(schema.documentVersions.documentId, args.documentId),
          eq(schema.documentVersions.groupId, creatingRow.groupId),
          eq(schema.documentVersions.checkpointKind, "before"),
        ),
      )
      .orderBy(
        asc(schema.documentVersions.createdAt),
        asc(schema.documentVersions.id),
      )
      .limit(1);
    if (beforeRows.length > 0 && beforeRows[0]) {
      groupBeforeContent = beforeRows[0].content;
      groupBeforeRev = beforeRows[0].bodyRevision;
    }
  }

  const revMap = new Map<
    number,
    { body: string; createdAt: string; fromAfter: boolean }
  >();
  for (const entry of perRevResults) {
    if (entry.rev >= args.bodyRevision) continue;
    if (entry.after) {
      revMap.set(entry.rev, {
        body: entry.after.content,
        createdAt: entry.after.createdAt,
        fromAfter: true,
      });
    } else if (entry.before) {
      revMap.set(entry.rev, {
        body: entry.before.content,
        createdAt: entry.before.createdAt,
        fromAfter: false,
      });
    }
  }
  if (
    groupBeforeContent !== null &&
    groupBeforeRev !== null &&
    groupBeforeRev < args.bodyRevision &&
    !revMap.has(groupBeforeRev)
  ) {
    revMap.set(groupBeforeRev, {
      body: groupBeforeContent,
      createdAt: creatingRow?.createdAt ?? "",
      fromAfter: false,
    });
  }

  const sortedRevs = [...revMap.keys()].sort((a, b) => a - b);
  const earliestRev = sortedRevs.length > 0 ? sortedRevs[0] : undefined;
  const earliestEntry =
    earliestRev !== undefined ? revMap.get(earliestRev) : undefined;

  const hasOlderHistory = olderRevRows.length > 0;

  // 3.2: Certify verifiedBase ONLY with cumulative evidence from a known
  // common base (or exact live match) — never from a single matching delta
  // or a single matching block.
  let verifiedBase: VerifiedBaseMatch | null = null;
  if (args.liveBefore.kind === "body" && sortedRevs.length > 0) {
    const liveMarkdown = args.liveBefore.markdown;
    const liveHasText = isNonEmptyMarkdown(liveMarkdown);

    // 1. Exact equality with a saved revision (newest first).
    for (const revNum of [...sortedRevs].reverse()) {
      const entry = revMap.get(revNum);
      if (entry && liveMatchesSaved(args.liveBefore, entry.body)) {
        verifiedBase = {
          revNum,
          revision: documentRevisionToken(revNum, entry.body),
          body: entry.body,
        };
        break;
      }
    }

    // 2. Cumulative forward walk from a proven root (rev 0, or earliest
    // revision on a page with no older numbered history rows whose entire
    // body live holds in order).
    if (
      verifiedBase === null &&
      earliestRev !== undefined &&
      earliestEntry &&
      (earliestRev === 0 || !hasOlderHistory)
    ) {
      const rootHeld =
        liveMatchesSaved(args.liveBefore, earliestEntry.body) ||
        (earliestRev === 0 && (liveHasText || args.hasPriorWrites)) ||
        (liveHasText &&
          liveHoldsAllLinesFromRoot("", liveMarkdown, earliestEntry.body));
      if (rootHeld) {
        let bestRev = earliestRev;
        let bestBody = earliestEntry.body;
        for (let r = earliestRev + 1; r < args.bodyRevision; r += 1) {
          const nextEntry = revMap.get(r);
          if (!nextEntry) break;
          const stepHeld =
            bestRev === 0
              ? liveHoldsAllLinesFromRoot(
                  bestBody,
                  liveMarkdown,
                  nextEntry.body,
                )
              : bodyHoldsChanges(bestBody, liveMarkdown, nextEntry.body);
          const rootStepHeld =
            earliestRev === 0
              ? liveHoldsAllLinesFromRoot(
                  earliestEntry.body,
                  liveMarkdown,
                  nextEntry.body,
                )
              : bodyHoldsChanges(
                  earliestEntry.body,
                  liveMarkdown,
                  nextEntry.body,
                );
          if (stepHeld && rootStepHeld) {
            bestRev = r;
            bestBody = nextEntry.body;
          } else {
            break;
          }
        }
        verifiedBase = {
          revNum: bestRev,
          revision: documentRevisionToken(bestRev, bestBody),
          body: bestBody,
        };
      }
    }
  }

  const prevRevEntry = revMap.get(args.bodyRevision - 1);
  const previousSavedBody = groupBeforeContent ?? prevRevEntry?.body ?? null;

  if (!creatingRow && !intentRow) return null;

  const isCleanOwnBrowserSave =
    creatingRow !== undefined &&
    creatingRow.groupKind === "human_session" &&
    creatingRow.actorKind === "human" &&
    creatingRow.origin === "frontend" &&
    intentRow !== undefined &&
    intentRow.writerId.startsWith("browser:") &&
    intentRow.authoredBaseRevision === args.bodyRevision - 1;

  return {
    groupId: creatingRow?.groupId ?? null,
    groupKind: creatingRow?.groupKind ?? null,
    actorKind: creatingRow?.actorKind ?? null,
    operation: creatingRow?.operation ?? null,
    createdAt: creatingRow?.createdAt ?? "",
    isCleanOwnBrowserSave,
    previousSavedBody,
    verifiedBase,
  };
}

const MAX_OUTSIDE_WRITE_STEPS = 32;
const MAX_OUTSIDE_WRITES = 6;

/**
 * Whether `proposed` is the live copy plus only what writers outside the
 * editor saved since `liveRevision`. Taking those writes back out must give
 * the live copy exactly. A person's own word that the live copy lacks can have
 * been deleted there, so it never counts.
 */
async function addsOnlyOutsideWrites(args: {
  ownerEmail: string;
  documentId: string;
  liveRevision: string;
  liveBase: string;
  bodyRevision: number;
  liveBefore: LiveBody;
  proposed: string;
}): Promise<boolean> {
  const from = parseDocumentRevisionToken(args.liveRevision)?.revision;
  if (
    from === undefined ||
    from >= args.bodyRevision ||
    args.bodyRevision - from > MAX_OUTSIDE_WRITE_STEPS
  )
    return false;
  const revisions: number[] = [];
  for (let r = from; r <= args.bodyRevision; r += 1) revisions.push(r);
  const saved = await readSavedBodies({
    db: getDb(),
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    revisions,
  });
  const contentAt = (revision: number) =>
    revision === from ? args.liveBase : saved.get(revision)?.content;
  const outside = revisions.filter(
    (r) => r > from && saved.get(r)?.fromEditor === false,
  );
  if (!outside.length || outside.length > MAX_OUTSIDE_WRITES) return false;
  let bodies = [args.proposed];
  for (const revision of outside.reverse()) {
    const before = contentAt(revision - 1);
    const after = contentAt(revision);
    if (before === undefined || after === undefined) return false;
    bodies = [
      ...new Set(bodies.flatMap((body) => withoutChange(body, before, after))),
    ];
  }
  return bodies.some((body) => liveMatchesSaved(args.liveBefore, body));
}

function stableBackupVersionId(
  ownerEmail: string,
  documentId: string,
  revision: string,
  liveMarkdown: string,
): string {
  const digest = createHash("sha256")
    .update(JSON.stringify([ownerEmail, documentId, revision, liveMarkdown]))
    .digest("hex");
  return `collab-before-adopt:${digest}`;
}

async function preserveLiveTextBeforeAdopt(args: {
  ownerEmail: string;
  documentId: string;
  title: string;
  liveMarkdown: string;
  revision: string;
  lossy: boolean;
  requireRecovery: boolean;
}): Promise<boolean> {
  const db = getDb();
  const versions = schema.documentVersions;
  let canonical = args.liveMarkdown;
  if (!args.lossy) {
    const recent = await db
      .select({ content: versions.content })
      .from(versions)
      .where(
        and(
          eq(versions.ownerEmail, args.ownerEmail),
          eq(versions.documentId, args.documentId),
          // A late save looks for displaced typing in recovery entries.
          args.requireRecovery
            ? eq(versions.checkpointKind, "recovery")
            : undefined,
        ),
      )
      .orderBy(desc(versions.createdAt), desc(versions.id))
      .limit(4);
    try {
      canonical = canonicalizeNfm(args.liveMarkdown);
      if (recent.some((row) => canonicalizeNfm(row.content) === canonical))
        return false;
    } catch (error) {
      unreadable(error);
    }
  }
  const now = new Date().toISOString();
  const backupId = stableBackupVersionId(
    args.ownerEmail,
    args.documentId,
    args.revision,
    canonical,
  );
  const inserted = await db
    .insert(schema.documentVersions)
    .values({
      id: backupId,
      ownerEmail: args.ownerEmail,
      documentId: args.documentId,
      title: args.title,
      content: args.liveMarkdown,
      bodyRevision: null,
      groupId: backupId,
      groupKind: "operation",
      actorKind: "system",
      origin: "collab",
      operation: "collab-before-adopt",
      checkpointKind: "recovery",
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: schema.documentVersions.id });
  if (inserted.length > 0) {
    adoptionCounters.historyBackups += 1;
    return true;
  }
  const existing = await db
    .select({ id: schema.documentVersions.id })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.id, backupId),
        eq(schema.documentVersions.documentId, args.documentId),
        eq(schema.documentVersions.ownerEmail, args.ownerEmail),
      ),
    )
    .limit(1);
  if (existing.length === 0) {
    fail(HISTORY_BACKUP_FAILED_MESSAGE, {
      statusCode: 503,
      errorCode: HISTORY_BACKUP_FAILED_ERROR_CODE,
    });
  }
  return false;
}

export default defineAction({
  description:
    "Take a Content page's newer saved body into its live editor exactly once, however many editors have it open.",
  agentTool: false,
  deferLoading: false,
  schema: z.object({
    id: z.string().min(1),
    revision: z.string().min(1).max(200),
    // Left out with "only", which never takes a proposal. A server from before
    // that refuses such a request; it would take the page's text for the whole
    // snapshot otherwise.
    adoptionUpdateBase64: z.string().min(1).max(16_000_000).optional(),
    // Lets the server take the saved body in itself, whenever it can prove what
    // the live copy hasn't seen. Otherwise "first" goes on to judge the
    // proposal, and "only" answers "stale". A page loaded before this sends
    // neither, and its proposal goes in as it always did. "last" follows an
    // "only" that stayed stale, from a page with nothing unsaved: the saved body
    // goes in whole and the text it displaces goes to History, unless someone
    // may still save that text.
    mergeOnServer: z.enum(["first", "only", "last"]).optional(),
    // What the editor's own doc held when it had sent its typing. While the
    // live copy lacks some of that, a merge would be placed beside it blindly.
    editorStateVectorBase64: z.string().max(400_000).optional(),
    // Tells the asking editor's own presence from another's.
    editorClientId: z.number().int().nonnegative().optional(),
    // The editor shows typing of its own that isn't saved, so its text must
    // not be put back to the saved body.
    editorHoldsUnsaved: z.boolean().optional(),
  }),
  run: async (
    {
      id,
      revision,
      adoptionUpdateBase64,
      mergeOnServer,
      editorStateVectorBase64,
      editorClientId,
      editorHoldsUnsaved,
    },
    ctx,
  ) => {
    if (ctx?.caller !== "frontend") {
      throw Object.assign(
        new Error("This operation belongs to the browser editor."),
        { statusCode: 403 },
      );
    }
    if (!adoptionUpdateBase64 && mergeOnServer !== "only") {
      throw Object.assign(new Error("A snapshot proposal is required."), {
        statusCode: 400,
      });
    }
    const editableDocument = async () => {
      const access = await resolveDocumentAccess(id);
      if (
        !access ||
        access.resource.trashedAt ||
        (await isSoftDeletedDatabaseDocument(id)) ||
        !["owner", "admin", "editor"].includes(access.role)
      ) {
        throw Object.assign(new Error("Document not found or not editable."), {
          statusCode: 403,
        });
      }
      return access;
    };
    const access = await editableDocument();
    if (await isLiveBodyWriterPage(id)) {
      throw Object.assign(
        new Error("This page's body is already its live document."),
        { statusCode: 409 },
      );
    }
    let page = access.resource;
    const savedBody = page.content ?? "";
    let decisionReason = "allowed";
    let displaced = { typing: false, keepsLiveText: false };
    // Every permitted replacement goes through the same History check, while
    // the document lock still protects the exact state we inspected.
    const protect =
      (
        decide: (
          ctx: SnapshotAdoptionBeforeCommitContext & {
            liveBefore: LiveBody;
            liveAfter: LiveBody;
          },
        ) => Promise<SnapshotAdoptionDecision>,
      ) =>
      async (
        ctx: SnapshotAdoptionBeforeCommitContext,
      ): Promise<SnapshotAdoptionDecision> => {
        displaced = { typing: false, keepsLiveText: false };
        if (ctx.isEmptyLiveDoc && !ctx.hasPriorWrites) {
          decisionReason = "empty_live_doc";
          return mergeOnServer === "only" ? "stale" : "allow";
        }
        const liveBefore = materializeDocCopy(ctx.committed);
        const liveAfter = materializeDocCopy(ctx.proposal);
        const lossy = liveBefore.kind === "lossy";
        if (
          lossy &&
          liveAfter.kind === "lossy" &&
          ctx.committed.getXmlFragment("default").toString() ===
            ctx.proposal.getXmlFragment("default").toString()
        ) {
          decisionReason = "unchanged_unreadable_body";
          return "allow";
        }
        const text =
          liveBefore.kind === "body"
            ? liveBefore.markdown
            : extractFallbackPlainText(ctx.committed);
        if (lossy && !text.trim()) unreadable(new Error());
        const decision = await decide({ ...ctx, liveBefore, liveAfter });
        const outcome =
          typeof decision === "string" ? decision : decision.decision;
        if (outcome !== "allow") return decision;
        // A server merge commits its own update in place of the proposal.
        // Inspect exactly that result before permitting the write.
        const after =
          typeof decision !== "string" && "update" in decision
            ? materializeDocCopy(ctx.committed, decision.update)
            : liveAfter;
        if (
          liveMatchesSaved(liveBefore, page.content ?? "") ||
          (after.kind === "body" &&
            liveMatchesSaved(liveBefore, after.markdown))
        )
          return decision;
        // A merge that puts something beside the live text leaves the typing in
        // place. A recovery entry would tell a delayed save otherwise. Where the
        // saved page replaces the live text, a typed word it has elsewhere can
        // look kept, so that always gets its entry.
        if (
          displaced.keepsLiveText &&
          liveBefore.kind === "body" &&
          after.kind === "body" &&
          addsOnlyTo(liveBefore.markdown, after.markdown) &&
          // Every word is still whole too.
          !unsavedWordChanges(
            after.markdown,
            liveBefore.markdown,
            liveBefore.markdown,
          ).deleted
        )
          return decision;
        if (isNonEmptyMarkdown(text)) {
          await historyQuery(() =>
            preserveLiveTextBeforeAdopt({
              ownerEmail: page.ownerEmail,
              documentId: id,
              title: page.title,
              liveMarkdown: text,
              revision,
              lossy,
              requireRecovery: displaced.typing,
            }),
          );
        } else {
          displaced.typing = false;
        }
        return decision;
      };
    const result = await adoptSnapshotOnce(
      id,
      adoptionUpdateBase64
        ? base64ToUint8Array(adoptionUpdateBase64)
        : EMPTY_UPDATE,
      revision,
      {
        ignoreHeldMark: mergeOnServer === undefined,
        mergeBehind: mergeOnServer !== undefined,
        recheckHeld: mergeOnServer === "first" || mergeOnServer === "last",
        // The right to edit can go while this waits for another adoption.
        authorize: async () => {
          await editableDocument();
        },
        isCurrent: async () => {
          const current = await resolveDocumentAccess(id);
          return (
            !!current &&
            documentRevisionToken(
              current.resource.bodyRevision,
              current.resource.content ?? "",
            ) === revision
          );
        },
        body:
          documentRevisionToken(access.resource.bodyRevision, savedBody) ===
          revision
            ? savedBody
            : undefined,
        beforeCommit: protect(async (context) => {
          const {
            liveBefore,
            liveAfter,
            proposalBehind,
            adoptedRevision,
            adoptedBody,
            hasPriorWrites,
          } = context;
          if (mergeOnServer === undefined) {
            decisionReason = "older_page";
            return "allow";
          }
          if (
            editorStateVectorBase64 !== undefined &&
            editorIsAhead(context.committed, editorStateVectorBase64)
          ) {
            decisionReason = "editor_ahead_of_live";
            return "stale";
          }
          const current = await resolveDocumentAccess(id);
          if (!current || current.resource.trashedAt) {
            decisionReason = "missing_or_trashed";
            return "stale";
          }
          const doc = current.resource;
          page = doc;
          const currentSavedBody = doc.content ?? "";
          if (
            documentRevisionToken(doc.bodyRevision, currentSavedBody) !==
            revision
          ) {
            decisionReason = "revision_moved";
            return "stale";
          }

          const heldBefore = adoptedRevision === revision;
          if (liveMatchesSaved(liveBefore, currentSavedBody)) {
            decisionReason = "live_already_matches";
            if (heldBefore) return "already-adopted";
            return { decision: "allow", update: EMPTY_UPDATE };
          }

          const [bodyMeta, collabTime] = await historyQuery(() =>
            Promise.all([
              readBodyCreationMetadata({
                ownerEmail: doc.ownerEmail,
                documentId: id,
                bodyRevision: doc.bodyRevision,
                currentSavedBody,
                liveBefore,
                hasPriorWrites,
              }),
              loadYDocUpdatedAt(id),
            ]),
          );
          const previousSavedBody = bodyMeta?.previousSavedBody ?? null;
          const verifiedBase = bodyMeta?.verifiedBase ?? null;
          const collabUpdatedAtMs = parseTimestampMs(collabTime?.updatedAt);
          const dbNowMs = parseTimestampMs(collabTime?.dbNow);
          const bodySavedAtMs = parseTimestampMs(
            bodyMeta ? bodyMeta.createdAt : doc.updatedAt,
          );
          const collabRecentlyEdited =
            collabUpdatedAtMs !== null &&
            dbNowMs !== null &&
            dbNowMs - collabUpdatedAtMs <= ACTIVE_TYPING_RECENCY_MS;
          const collabStrictlyAfterSave =
            collabUpdatedAtMs !== null &&
            bodySavedAtMs !== null &&
            collabUpdatedAtMs > bodySavedAtMs;
          const collabYoungerThanSave =
            collabUpdatedAtMs !== null &&
            bodySavedAtMs !== null &&
            collabUpdatedAtMs + CLOCK_SKEW_GUARD_MS >= bodySavedAtMs;
          const isExplicitRestore =
            bodyMeta !== null &&
            bodyMeta.operation !== null &&
            EXPLICIT_RESTORE_OPERATIONS.has(bodyMeta.operation);

          const liveMatchesMarker =
            adoptedBody !== null && liveMatchesSaved(liveBefore, adoptedBody);

          const refuseWithVerifiedBase = (reason: string) => {
            decisionReason = reason;
            if (
              adoptedBody !== null &&
              liveBefore.kind === "body" &&
              bodyHoldsChanges(
                adoptedBody,
                liveBefore.markdown,
                currentSavedBody,
              )
            ) {
              return "stale" as const;
            }
            return {
              decision: "refuse-and-mark" as const,
              stampBase:
                adoptedRevision === null && verifiedBase !== null
                  ? {
                      revision: verifiedBase.revision,
                      body: verifiedBase.body,
                    }
                  : null,
            };
          };

          // The save of a tab that just closed can still be on its way, so what
          // it typed stays for now while what it deleted comes back.
          const withTypingKept = (base: string) => {
            const content =
              liveBefore.kind === "body"
                ? savedWithTyping(liveBefore.markdown, base, currentSavedBody)
                : null;
            const update =
              content !== null &&
              liveBefore.kind === "body" &&
              content !== liveBefore.markdown
                ? updateToPage(context.committed, liveBefore.markdown, content)
                : null;
            displaced.keepsLiveText = !!update;
            decisionReason = update
              ? "unsaved_deletion_abandoned"
              : "unsaved_live_change_in_use";
            return update ? { decision: "allow" as const, update } : "stale";
          };

          // The live copy held this saved body and doesn't any more: an editor
          // changed it and never saved that. While one is open its text stands;
          // without one the saved page wins, for a line as for the whole page.
          if (heldBefore) {
            if (
              editorHoldsUnsaved ||
              !isNonEmptyMarkdown(currentSavedBody) ||
              !liveMatchesSaved(liveAfter, currentSavedBody)
            ) {
              decisionReason = "saved_body_held_before";
              return "already-adopted";
            }
            const typed =
              liveBefore.kind === "body"
                ? !addsOnlyTo(
                    liveBefore.markdown.replace(/<empty-block\s*\/>\n?/g, ""),
                    currentSavedBody,
                  )
                : isNonEmptyMarkdown(
                    extractFallbackPlainText(context.committed),
                  );
            if (
              proposalBehind ||
              (await otherEditorSeenAt(id, editorClientId)) !== null
            ) {
              decisionReason = "unsaved_live_change_in_use";
              return "stale";
            }
            if (typed && collabRecentlyEdited)
              return withTypingKept(currentSavedBody);
            displaced.typing = typed;
            decisionReason = "unsaved_live_change_abandoned";
            return "allow";
          }

          if (doc.bodyRevision === 0) {
            decisionReason = "body0_nonempty_live";
            return "stale";
          }

          const liveBase =
            adoptedRevision !== null && adoptedBody !== null
              ? { revision: adoptedRevision, body: adoptedBody }
              : verifiedBase;
          if (
            !proposalBehind &&
            liveBase !== null &&
            liveBefore.kind === "body" &&
            liveAfter.kind === "body" &&
            liveMatchesSaved(liveAfter, currentSavedBody) &&
            (await addsOnlyOutsideWrites({
              ownerEmail: doc.ownerEmail,
              documentId: id,
              liveRevision: liveBase.revision,
              liveBase: liveBase.body,
              bodyRevision: doc.bodyRevision,
              liveBefore,
              proposed: liveAfter.markdown,
            }))
          ) {
            decisionReason = "live_plus_outside_writes";
            displaced.keepsLiveText = true;
            // The same text, but placed so that typing beside it stays whole.
            const update = updateToPage(
              context.committed,
              liveBefore.markdown,
              liveAfter.markdown,
            );
            return update ? { decision: "allow", update } : "allow";
          }

          // The live copy lacks text it held and the saved page still has: an
          // editor deleted that and never saved it. Merged with what was saved
          // since, the deletion would look like part of the saved page.
          if (
            liveBase !== null &&
            liveBefore.kind === "body" &&
            !editorHoldsUnsaved
          ) {
            const unsaved = unsavedWordChanges(
              liveBefore.markdown.replace(/<empty-block\s*\/>/g, ""),
              liveBase.body,
              currentSavedBody,
            );
            // Typing newer than a restore stays, as below.
            const abandoned =
              unsaved.deleted &&
              !(isExplicitRestore && unsaved.typed && collabStrictlyAfterSave);
            // An open tab saves its own deletion and takes the saved page in
            // itself. Taking it in here would settle the deletion for good,
            // even if that tab is gone and only its row is still fresh.
            if (
              abandoned &&
              (await otherEditorSeenAt(id, editorClientId)) !== null
            ) {
              decisionReason = "unsaved_deletion_in_use";
              return "stale";
            }
            if (abandoned && unsaved.typed && collabRecentlyEdited)
              return withTypingKept(liveBase.body);
            const update = abandoned
              ? updateToPage(
                  context.committed,
                  liveBefore.markdown,
                  currentSavedBody,
                )
              : null;
            if (update) {
              displaced.typing = unsaved.typed;
              decisionReason = "unsaved_live_change_abandoned";
              return { decision: "allow", update };
            }
          }

          // The live copy's own text plus what it hasn't seen, whenever History
          // accounts for all of that. Then nothing depends on which is newer.
          const livePage =
            liveBase !== null && liveBefore.kind === "body"
              ? await livePageWithUnseenWrites({
                  db: getDb(),
                  ownerEmail: doc.ownerEmail,
                  documentId: id,
                  live: liveBefore.markdown,
                  marker: liveBase,
                  current: {
                    content: currentSavedBody,
                    bodyRevision: doc.bodyRevision,
                  },
                })
              : null;
          // Someone changed the very words a write changed. Their save decides
          // that, and tells them.
          if (livePage && !livePage.setAside && liveBefore.kind === "body") {
            const update = updateToPage(
              context.committed,
              liveBefore.markdown,
              livePage.content,
            );
            if (update) {
              decisionReason = "live_plus_unseen_writes";
              displaced.keepsLiveText = true;
              return { decision: "allow", update };
            }
          }

          if (mergeOnServer === "only") {
            decisionReason = "server_merge_unproven";
            return "stale";
          }
          if (mergeOnServer === "last") {
            // A tab that still types writes to the live copy; one whose saves
            // fail brings its text back with the next save that goes through.
            if (
              proposalBehind ||
              collabUpdatedAtMs === null ||
              dbNowMs === null ||
              collabRecentlyEdited ||
              !liveMatchesSaved(liveAfter, currentSavedBody)
            ) {
              decisionReason = "last_request_live_in_use";
              return "stale";
            }
            displaced.typing = true;
            decisionReason = "last_request_saved_body_wins";
            return "allow";
          }
          if (proposalBehind) {
            decisionReason = "proposal_behind_live";
            return "allow";
          }

          const hasVerifiedBase =
            adoptedRevision !== null || verifiedBase !== null;

          // Clean own browser save runs BEFORE marker_proposal_preserves_live so
          // a person's post-save deletion (e.g. "Plan now please" -> "Plan now")
          // is never undone, while a save that never reached live (or an old
          // unmarked page with no verifiable base after 10 s idle — 3.4) is not
          // refused forever.
          if (bodyMeta?.isCleanOwnBrowserSave) {
            const liveHoldsThisSave =
              liveBefore.kind === "body" &&
              previousSavedBody !== null &&
              (bodyHoldsChanges(
                previousSavedBody,
                liveBefore.markdown,
                currentSavedBody,
              ) ||
                (doc.bodyRevision === 1 &&
                  liveHoldsAllLinesFromRoot(
                    previousSavedBody,
                    liveBefore.markdown,
                    currentSavedBody,
                  )));
            if (liveHoldsThisSave) {
              decisionReason = "browser_save_live_active";
              return "stale";
            }
            if (
              liveBefore.kind === "body" &&
              !isNonEmptyMarkdown(liveBefore.markdown) &&
              hasPriorWrites &&
              (collabYoungerThanSave || collabRecentlyEdited)
            ) {
              decisionReason = "browser_save_live_active";
              return "stale";
            }
            const mustRefuseBrowserSave = hasVerifiedBase
              ? collabYoungerThanSave || collabRecentlyEdited
              : collabRecentlyEdited;
            if (mustRefuseBrowserSave) {
              return refuseWithVerifiedBase("browser_save_live_diverged");
            }

            decisionReason = "browser_save_missing_from_live_with_backup";
            return "allow";
          }

          if (
            adoptedBody !== null &&
            liveBefore.kind === "body" &&
            liveAfter.kind === "body"
          ) {
            if (liveMatchesMarker && !collabStrictlyAfterSave) {
              decisionReason = "marker_live_matches_adopted";
              return "allow";
            }
            if (
              !liveMatchesMarker &&
              bodyHoldsChanges(
                adoptedBody,
                liveAfter.markdown,
                liveBefore.markdown,
              )
            ) {
              decisionReason = "marker_proposal_preserves_live";
              return "allow";
            }
          }

          // 3.3: Historical equality only applies when live was NOT edited
          // after the save (preventing a post-save revert to an older revision
          // from being overwritten).
          if (
            adoptedRevision === null &&
            !collabStrictlyAfterSave &&
            ((previousSavedBody !== null &&
              liveMatchesSaved(liveBefore, previousSavedBody)) ||
              (verifiedBase !== null &&
                !collabYoungerThanSave &&
                !collabRecentlyEdited &&
                liveMatchesSaved(liveBefore, verifiedBase.body)))
          ) {
            decisionReason = "no_marker_live_matches_previous";
            return "allow";
          }

          // 3.3: Restore adopts with a History backup when live predates the
          // restore, and refuses typing made strictly AFTER the restore when a
          // base is verified (even past the 10 s idle window).
          if (isExplicitRestore) {
            const mustRefuseRestore = hasVerifiedBase
              ? collabStrictlyAfterSave
              : collabStrictlyAfterSave && collabRecentlyEdited;
            if (mustRefuseRestore) {
              return refuseWithVerifiedBase("restore_live_active");
            }

            decisionReason = "explicit_restore_with_backup";
            return "allow";
          }

          // Release invariant: when a base is known or verified in History
          // (checked against live), NEVER overwrite a live copy that may be
          // younger than the save (even >10 s later); stamping the verified base
          // at refusal lets the next save merge base + live + outside edit.
          // Only when NO base can be verified does the 10 s idle window allow
          // adopting with a History backup first.
          const mustRefuseForLive = hasVerifiedBase
            ? collabYoungerThanSave || collabRecentlyEdited
            : collabRecentlyEdited;
          if (mustRefuseForLive) {
            if (currentSavedBody.trim() === "") {
              return refuseWithVerifiedBase("empty_snapshot_live_active");
            }
            return refuseWithVerifiedBase(
              adoptedRevision === null
                ? "live_newer_no_marker"
                : "blind_overwrite_active_live",
            );
          }

          decisionReason =
            currentSavedBody.trim() === ""
              ? "empty_snapshot_outside_clear"
              : adoptedRevision === null
                ? "no_marker_outside_edit"
                : "marker_overwrite_with_backup";
          return "allow";
        }),
      },
    );
    recordAdoptionMetric(result.status, decisionReason);
    return {
      status: result.status,
      adoptedRevision: result.adoptedRevision,
      adoptedBody: result.adoptedBody,
      stateBase64: uint8ArrayToBase64(result.state),
      ...(displaced.typing && result.status === "adopted"
        ? { typingInHistory: true as const }
        : {}),
    };
  },
});
