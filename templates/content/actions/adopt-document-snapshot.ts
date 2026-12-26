import { createHash } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  loadYDocUpdatedAt,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentRevisionToken } from "../server/lib/document-revision.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { bodyHoldsChanges } from "../shared/document-intent-merge.js";
import {
  compareLiveBody,
  type LiveBody,
  materializeLiveBody,
} from "../shared/live-body.js";
import { canonicalizeNfm, docToNfm, nfmToDoc } from "../shared/nfm.js";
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
function safeBackupErrorKind(error: unknown): string {
  if (!error || typeof error !== "object") return typeof error;
  const record = error as { name?: unknown; code?: unknown; cause?: unknown };
  const name = typeof record.name === "string" ? record.name : "Error";
  const directCode =
    typeof record.code === "string" || typeof record.code === "number"
      ? String(record.code)
      : null;
  const cause =
    record.cause && typeof record.cause === "object"
      ? (record.cause as { code?: unknown })
      : null;
  const causeCode =
    cause && (typeof cause.code === "string" || typeof cause.code === "number")
      ? String(cause.code)
      : null;
  const code = directCode ?? causeCode;
  return code ? `${name}(${code})` : name;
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

function materializeDocCopy(source: Y.Doc) {
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(source));
    return materializeLiveBody(copy);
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
  const parity = compareLiveBody(live, expected);
  return parity === "match" || parity === "equivalent";
}

function serializedNonEmptyBlocks(markdown: string): string[] | null {
  try {
    const parsed = nfmToDoc(markdown);
    const out: string[] = [];
    for (const block of parsed.content) {
      const text = docToNfm({ type: "doc", content: [block] })
        .replace(/<empty-block\s*\/>/g, "")
        .trim();
      if (text.length > 0) out.push(text);
    }
    return out;
  } catch {
    // coercion-ok: unparseable NFM falls back to false in block-membership check
    return null;
  }
}

/**
 * For a browser save `prev -> cand` (never an outside write), checks whether
 * `live` holds at least one non-empty block introduced by `cand` that was not
 * in `prev` — proving live received `cand` even if the user later edited or
 * deleted text in another block of `cand`.
 */
function liveHoldsAddedBrowserBlocks(
  prevBody: string,
  liveMarkdown: string,
  candBody: string,
): boolean {
  const prevBlocks = serializedNonEmptyBlocks(prevBody);
  const candBlocks = serializedNonEmptyBlocks(candBody);
  const liveBlocks = serializedNonEmptyBlocks(liveMarkdown);
  if (!prevBlocks || !candBlocks || !liveBlocks) return false;
  if (liveBlocks.length === 0) return false;
  const prevSet = new Set(prevBlocks);
  const liveSet = new Set(liveBlocks);
  const addedInCand = candBlocks.filter((block) => !prevSet.has(block));
  if (addedInCand.length === 0) return false;
  return addedInCand.some((block) => liveSet.has(block));
}

function isNonEmptyMarkdown(markdown: string): boolean {
  return markdown.replace(/<empty-block\s*\/>/g, "").trim().length > 0;
}

function isOutsideWriteRow(row: {
  groupKind: string | null;
  actorKind: string | null;
  origin: string | null;
}): boolean {
  return !(
    row.groupKind === "human_session" &&
    row.actorKind === "human" &&
    row.origin === "frontend"
  );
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
  const [creatingRows, intentRows, recentVersions] = await Promise.all([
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
      .limit(4),
    db
      .select({
        id: schema.documentVersions.id,
        content: schema.documentVersions.content,
        bodyRevision: schema.documentVersions.bodyRevision,
        groupId: schema.documentVersions.groupId,
        groupKind: schema.documentVersions.groupKind,
        actorKind: schema.documentVersions.actorKind,
        origin: schema.documentVersions.origin,
        operation: schema.documentVersions.operation,
        checkpointKind: schema.documentVersions.checkpointKind,
        createdAt: schema.documentVersions.createdAt,
      })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.ownerEmail, args.ownerEmail),
          eq(schema.documentVersions.documentId, args.documentId),
          lte(schema.documentVersions.bodyRevision, args.bodyRevision),
        ),
      )
      .orderBy(
        desc(schema.documentVersions.bodyRevision),
        asc(schema.documentVersions.createdAt),
        asc(schema.documentVersions.id),
      )
      .limit(64),
  ]);

  let creating:
    | {
        groupId: string | null;
        groupKind: string | null;
        actorKind: string | null;
        origin?: string | null;
        operation: string | null;
        createdAt: string;
      }
    | undefined = creatingRows.length > 0 ? creatingRows[0] : undefined;

  if (!creating) {
    // Legacy restores wrote after checkpoints without bodyRevision; match the
    // newest after checkpoint whose content matches the saved body.
    const recentAfter = await db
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
          eq(schema.documentVersions.checkpointKind, "after"),
        ),
      )
      .orderBy(
        desc(schema.documentVersions.createdAt),
        desc(schema.documentVersions.id),
      )
      .limit(4);
    const canonicalSaved = canonicalizeNfm(args.currentSavedBody);
    creating = recentAfter.find(
      (row) =>
        row.content === args.currentSavedBody ||
        canonicalizeNfm(row.content) === canonicalSaved,
    );
  }
  if (!creating) return null;

  const browserIntent = intentRows.find((r) =>
    r.writerId.startsWith("browser:"),
  );
  const isCleanOwnBrowserSave =
    creating.groupKind === "human_session" &&
    browserIntent !== undefined &&
    browserIntent.authoredBaseRevision === args.bodyRevision - 1;

  let previousSavedBody: string | null = null;
  if (creating.groupId) {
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
          eq(schema.documentVersions.groupId, creating.groupId),
          eq(schema.documentVersions.checkpointKind, "before"),
        ),
      )
      .orderBy(
        desc(schema.documentVersions.createdAt),
        desc(schema.documentVersions.id),
      )
      .limit(1);
    const beforeRow: (typeof beforeRows)[number] | undefined =
      beforeRows.length > 0 ? beforeRows[0] : undefined;
    if (beforeRow) {
      previousSavedBody = beforeRow.content;
    }
  }
  if (previousSavedBody === null && args.bodyRevision > 0) {
    const prevRow = recentVersions.find(
      (row) =>
        row.bodyRevision === args.bodyRevision - 1 &&
        (row.checkpointKind === "before" || row.checkpointKind === "after"),
    );
    if (prevRow) {
      previousSavedBody = prevRow.content;
    }
  }

  // Build revision map (newest first, up to MAX_VERIFIED_BASE_STEPS below
  // bodyRevision) and ONLY verify a base that the live copy can be shown to
  // hold. This prevents stamping an unreceived intermediate revision (e.g. R2
  // after two quick agent edits R2 + R3 while live still holds R1 + typing).
  type RevEntry = {
    revNum: number;
    body: string;
    groupId: string | null;
    isOutsideWrite: boolean;
    fromAfter: boolean;
  };
  const revMap = new Map<number, RevEntry>();
  const groupBeforeBody = new Map<string, string>();
  for (const row of recentVersions) {
    if (row.checkpointKind === "before" && row.groupId) {
      groupBeforeBody.set(row.groupId, row.content);
    }
    if (
      row.bodyRevision === null ||
      row.bodyRevision >= args.bodyRevision ||
      (row.checkpointKind !== "before" && row.checkpointKind !== "after")
    ) {
      continue;
    }
    const existing = revMap.get(row.bodyRevision);
    // Prefer the `after` row that created this revision; fall back to `before`
    // (such as rev 0 recorded only as the `before` checkpoint of rev 1).
    if (!existing || (!existing.fromAfter && row.checkpointKind === "after")) {
      revMap.set(row.bodyRevision, {
        revNum: row.bodyRevision,
        body: row.content,
        groupId: row.groupId,
        isOutsideWrite:
          row.checkpointKind === "after" ? isOutsideWriteRow(row) : false,
        fromAfter: row.checkpointKind === "after",
      });
    }
  }

  const candidateRevs = [...revMap.keys()]
    .sort((a, b) => b - a)
    .slice(0, MAX_VERIFIED_BASE_STEPS);

  let verifiedBase: VerifiedBaseMatch | null = null;
  if (args.liveBefore.kind === "body") {
    const liveMarkdown = args.liveBefore.markdown;
    const liveHasText = isNonEmptyMarkdown(liveMarkdown);
    for (const revNum of candidateRevs) {
      const cand = revMap.get(revNum);
      if (!cand) continue;
      if (liveMatchesSaved(args.liveBefore, cand.body)) {
        verifiedBase = {
          revNum,
          revision: documentRevisionToken(revNum, cand.body),
          body: cand.body,
        };
        break;
      }
      const prevEntry = revMap.get(revNum - 1);
      const prevBody =
        prevEntry?.body ??
        (cand.groupId ? (groupBeforeBody.get(cand.groupId) ?? null) : null);
      if (
        prevBody !== null &&
        prevBody !== cand.body &&
        bodyHoldsChanges(prevBody, liveMarkdown, cand.body)
      ) {
        verifiedBase = {
          revNum,
          revision: documentRevisionToken(revNum, cand.body),
          body: cand.body,
        };
        break;
      }
      if (
        !cand.isOutsideWrite &&
        prevBody !== null &&
        prevBody !== cand.body &&
        liveHoldsAddedBrowserBlocks(prevBody, liveMarkdown, cand.body)
      ) {
        verifiedBase = {
          revNum,
          revision: documentRevisionToken(revNum, cand.body),
          body: cand.body,
        };
        break;
      }
      if (revNum === 0 && (liveHasText || args.hasPriorWrites)) {
        verifiedBase = {
          revNum: 0,
          revision: documentRevisionToken(0, cand.body),
          body: cand.body,
        };
        break;
      }
    }
  }

  return {
    groupId: creating.groupId,
    groupKind: creating.groupKind,
    actorKind: creating.actorKind,
    operation: creating.operation,
    createdAt: creating.createdAt,
    isCleanOwnBrowserSave,
    previousSavedBody,
    verifiedBase,
  };
}

function stableBackupVersionId(
  documentId: string,
  liveMarkdown: string,
): string {
  const digest = createHash("sha256")
    .update(`${documentId}\0${liveMarkdown}`)
    .digest("hex")
    .slice(0, 32);
  return `collab-before-adopt:${digest}`;
}

async function preserveLiveTextBeforeAdopt(args: {
  ownerEmail: string;
  documentId: string;
  title: string;
  liveMarkdown: string;
}): Promise<boolean> {
  const now = new Date().toISOString();
  const backupId = stableBackupVersionId(args.documentId, args.liveMarkdown);
  const db = getDb();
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
    adoptionUpdateBase64: z.string().min(1).max(16_000_000),
  }),
  run: async ({ id, revision, adoptionUpdateBase64 }, ctx) => {
    if (ctx?.caller !== "frontend") {
      throw Object.assign(
        new Error("This operation belongs to the browser editor."),
        { statusCode: 403 },
      );
    }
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
    if (await isLiveBodyWriterPage(id)) {
      throw Object.assign(
        new Error("This page's body is already its live document."),
        { statusCode: 409 },
      );
    }
    const savedBody = access.resource.content ?? "";
    let decisionReason = "allowed";
    const result = await adoptSnapshotOnce(
      id,
      base64ToUint8Array(adoptionUpdateBase64),
      revision,
      {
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
        beforeCommit: async ({
          committed,
          proposal,
          adoptedRevision,
          adoptedBody,
          isEmptyLiveDoc,
          hasPriorWrites,
        }) => {
          const liveAfter = materializeDocCopy(proposal);
          const allow =
            liveAfter.kind === "body" && liveAfter.markdown === savedBody
              ? ("allow-verified" as const)
              : ("allow" as const);
          if (isEmptyLiveDoc && !hasPriorWrites) {
            decisionReason = "empty_live_doc";
            return allow;
          }
          const current = await resolveDocumentAccess(id);
          if (!current || current.resource.trashedAt) {
            decisionReason = "missing_or_trashed";
            return "stale";
          }
          const doc = current.resource;
          const currentSavedBody = doc.content ?? "";
          if (
            documentRevisionToken(doc.bodyRevision, currentSavedBody) !==
            revision
          ) {
            decisionReason = "revision_moved";
            return "stale";
          }

          const liveBefore = materializeDocCopy(committed);

          if (liveMatchesSaved(liveBefore, currentSavedBody)) {
            decisionReason = "live_already_matches";
            return allow;
          }

          const [bodyMeta, collabTime] = await Promise.all([
            readBodyCreationMetadata({
              ownerEmail: doc.ownerEmail,
              documentId: id,
              bodyRevision: doc.bodyRevision,
              currentSavedBody,
              liveBefore,
              hasPriorWrites,
            }),
            loadYDocUpdatedAt(id),
          ]);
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

          const backupLiveBeforeAllow = async () => {
            const textToBackup =
              liveBefore.kind === "body"
                ? liveBefore.markdown
                : extractFallbackPlainText(committed);
            if (!isNonEmptyMarkdown(textToBackup)) return;
            try {
              await preserveLiveTextBeforeAdopt({
                ownerEmail: doc.ownerEmail,
                documentId: id,
                title: doc.title,
                liveMarkdown: textToBackup,
              });
            } catch (error) {
              console.error(
                "adopt-document-snapshot: history_backup_failed",
                safeBackupErrorKind(error),
              );
              fail(HISTORY_BACKUP_FAILED_MESSAGE, {
                statusCode: 503,
                errorCode: HISTORY_BACKUP_FAILED_ERROR_CODE,
              });
            }
          };

          const liveChangesOnProposal =
            liveBefore.kind !== "body" ||
            liveAfter.kind !== "body" ||
            !liveMatchesSaved(liveBefore, liveAfter.markdown);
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

          if (doc.bodyRevision === 0) {
            decisionReason = "body0_nonempty_live";
            return "stale";
          }

          // Clean own browser save runs BEFORE marker_proposal_preserves_live so
          // a person's post-save deletion (e.g. "Plan now please" -> "Plan now")
          // is never undone, while a save that never reached live (live still
          // at R0 after A closed) is not refused forever.
          if (bodyMeta?.isCleanOwnBrowserSave) {
            const liveHoldsThisSave =
              liveBefore.kind === "body" &&
              previousSavedBody !== null &&
              bodyHoldsChanges(
                previousSavedBody,
                liveBefore.markdown,
                currentSavedBody,
              );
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
            if (collabYoungerThanSave || collabRecentlyEdited) {
              return refuseWithVerifiedBase("browser_save_live_diverged");
            }
            if (liveChangesOnProposal && !liveMatchesMarker) {
              await backupLiveBeforeAllow();
            }
            decisionReason = "browser_save_missing_from_live_with_backup";
            return allow;
          }

          if (
            adoptedBody !== null &&
            liveBefore.kind === "body" &&
            liveAfter.kind === "body"
          ) {
            if (liveMatchesMarker) {
              decisionReason = "marker_live_matches_adopted";
              return allow;
            }
            if (
              bodyHoldsChanges(
                adoptedBody,
                liveAfter.markdown,
                liveBefore.markdown,
              )
            ) {
              if (liveChangesOnProposal) {
                await backupLiveBeforeAllow();
              }
              decisionReason = "marker_proposal_preserves_live";
              return allow;
            }
          }

          if (
            adoptedRevision === null &&
            ((previousSavedBody !== null &&
              liveMatchesSaved(liveBefore, previousSavedBody)) ||
              (verifiedBase !== null &&
                liveMatchesSaved(liveBefore, verifiedBase.body)))
          ) {
            if (liveChangesOnProposal) {
              await backupLiveBeforeAllow();
            }
            decisionReason = "no_marker_live_matches_previous";
            return allow;
          }

          if (isExplicitRestore) {
            if (collabStrictlyAfterSave && collabRecentlyEdited) {
              return refuseWithVerifiedBase("restore_live_active");
            }
            await backupLiveBeforeAllow();
            decisionReason = "explicit_restore_with_backup";
            return allow;
          }

          // Release invariant: when a base is known or verified in History
          // (checked against live), NEVER overwrite a live copy that may be
          // younger than the save (even >10 s later); stamping the verified base
          // at refusal lets the next save merge base + live + outside edit.
          // Only when NO base can be verified does the 10 s idle window allow
          // adopting with a History backup first.
          const hasVerifiedBase =
            adoptedRevision !== null || verifiedBase !== null;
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

          await backupLiveBeforeAllow();
          decisionReason =
            currentSavedBody.trim() === ""
              ? "empty_snapshot_outside_clear"
              : adoptedRevision === null
                ? "no_marker_outside_edit"
                : "marker_overwrite_with_backup";
          return allow;
        },
      },
    );
    recordAdoptionMetric(result.status, decisionReason);
    return {
      status: result.status,
      adoptedRevision: result.adoptedRevision,
      adoptedBody: result.adoptedBody,
      stateBase64: uint8ArrayToBase64(result.state),
    };
  },
});
