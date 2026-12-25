import { createHash } from "node:crypto";

import { defineAction } from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  loadYDocUpdatedAt,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import DiffMatchPatch, { DIFF_DELETE } from "diff-match-patch";
import { and, asc, desc, eq } from "drizzle-orm";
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
import { canonicalizeNfm } from "../shared/nfm.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

const BROWSER_SAVE_CLOCK_SKEW_MS = 5_000;
const ACTIVE_TYPING_RECENCY_MS = 10_000;
const EXPLICIT_RESTORE_OPERATIONS = new Set([
  "restore-document-version",
  "undo-document-change",
]);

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
  else if (reason === "browser_save_live_active")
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

function parseTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function onlyAddsText(fromMarkdown: string, toMarkdown: string): boolean {
  const fromCanon = canonicalizeNfm(fromMarkdown);
  const toCanon = canonicalizeNfm(toMarkdown);
  if (fromCanon === toCanon) return true;
  const diffs = new DiffMatchPatch().diff_main(fromCanon, toCanon);
  return diffs.every(([op]) => op !== DIFF_DELETE);
}

function liveMatchesSaved(live: LiveBody, expected: string): boolean {
  if (live.kind !== "body") return false;
  const parity = compareLiveBody(live, expected);
  return parity === "match" || parity === "equivalent";
}

function savedHoldsSomethingLiveLacks(args: {
  liveBefore: LiveBody;
  currentSavedBody: string;
  adoptedBody: string | null;
  previousSavedBody: string | null;
  bodyRevision: number;
}): boolean {
  if (args.liveBefore.kind !== "body") return true;
  if (liveMatchesSaved(args.liveBefore, args.currentSavedBody)) return false;
  if (args.adoptedBody !== null) {
    return !bodyHoldsChanges(
      args.adoptedBody,
      args.liveBefore.markdown,
      args.currentSavedBody,
    );
  }
  if (args.previousSavedBody !== null) {
    return !bodyHoldsChanges(
      args.previousSavedBody,
      args.liveBefore.markdown,
      args.currentSavedBody,
    );
  }
  if (args.bodyRevision === 0 && args.currentSavedBody.trim() === "") {
    return false;
  }
  return !onlyAddsText(args.currentSavedBody, args.liveBefore.markdown);
}

interface BodyCreationMetadata {
  groupId: string | null;
  groupKind: string | null;
  actorKind: string | null;
  operation: string | null;
  createdAt: string;
  previousSavedBody: string | null;
}

async function readBodyCreationMetadata(args: {
  ownerEmail: string;
  documentId: string;
  bodyRevision: number;
  currentSavedBody: string;
}): Promise<BodyCreationMetadata | null> {
  const db = getDb();
  const creatingRows = await db
    .select({
      groupId: schema.documentVersions.groupId,
      groupKind: schema.documentVersions.groupKind,
      actorKind: schema.documentVersions.actorKind,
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
    .limit(1);

  let creating = creatingRows.length > 0 ? creatingRows[0] : undefined;
  if (!creating) {
    // Legacy restores wrote after checkpoints without bodyRevision; match the
    // newest after checkpoint whose content matches the saved body.
    const recentAfter = await db
      .select({
        groupId: schema.documentVersions.groupId,
        groupKind: schema.documentVersions.groupKind,
        actorKind: schema.documentVersions.actorKind,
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

  let previousSavedBody: string | null = null;
  if (creating.groupId) {
    const beforeRows = await db
      .select({ content: schema.documentVersions.content })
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
    if (beforeRows.length > 0) {
      previousSavedBody = beforeRows[0].content;
    }
  }
  if (previousSavedBody === null && args.bodyRevision > 0) {
    const prevRevRows = await db
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.ownerEmail, args.ownerEmail),
          eq(schema.documentVersions.documentId, args.documentId),
          eq(schema.documentVersions.bodyRevision, args.bodyRevision - 1),
        ),
      )
      .orderBy(
        asc(schema.documentVersions.createdAt),
        asc(schema.documentVersions.id),
      )
      .limit(1);
    if (prevRevRows.length > 0) {
      previousSavedBody = prevRevRows[0].content;
    }
  }

  return {
    groupId: creating.groupId,
    groupKind: creating.groupKind,
    actorKind: creating.actorKind,
    operation: creating.operation,
    createdAt: creating.createdAt,
    previousSavedBody,
  };
}

async function preserveLiveTextBeforeAdopt(args: {
  ownerEmail: string;
  documentId: string;
  title: string;
  liveMarkdown: string;
}): Promise<boolean> {
  const db = getDb();
  const recent = await db
    .select({ content: schema.documentVersions.content })
    .from(schema.documentVersions)
    .where(
      and(
        eq(schema.documentVersions.ownerEmail, args.ownerEmail),
        eq(schema.documentVersions.documentId, args.documentId),
      ),
    )
    .orderBy(
      desc(schema.documentVersions.createdAt),
      desc(schema.documentVersions.id),
    )
    .limit(4);
  const canonicalLive = canonicalizeNfm(args.liveMarkdown);
  if (recent.some((row) => canonicalizeNfm(row.content) === canonicalLive)) {
    return false;
  }
  const stableHash = createHash("sha256")
    .update(
      `collab-before-adopt:${args.ownerEmail}:${args.documentId}:${canonicalLive}`,
    )
    .digest("hex")
    .slice(0, 32);
  const backupId = `collab-before-adopt:${stableHash}`;
  const now = new Date().toISOString();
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
      checkpointKind: "before",
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: schema.documentVersions.id });
  if (inserted.length > 0) {
    adoptionCounters.historyBackups += 1;
    return true;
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
    // A live-copy page's saved body is written through its live doc, so
    // there is never an outside snapshot to take in.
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
        // Checked under the doc lock: a body saved since the editor read this
        // revision would be reverted by adopting it.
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
        // Read before the lock; `isCurrent` refuses the adoption unless the
        // saved body is still this one.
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
        }) => {
          if (isEmptyLiveDoc) {
            decisionReason = "empty_live_doc";
            return "allow";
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
          const liveAfter = materializeDocCopy(proposal);

          if (liveMatchesSaved(liveBefore, currentSavedBody)) {
            decisionReason = "live_already_matches";
            return "allow";
          }

          // Rule (a): With a known adopted base, allow immediately whenever the
          // proposal keeps every change the live copy made since that base —
          // regardless of author or timing.
          if (
            adoptedBody !== null &&
            liveBefore.kind === "body" &&
            liveAfter.kind === "body"
          ) {
            if (
              liveMatchesSaved(liveBefore, adoptedBody) ||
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

          // Rule (b): With no marker yet, allow immediately when going from the
          // live copy to the proposal only adds text.
          if (
            adoptedRevision === null &&
            liveBefore.kind === "body" &&
            liveAfter.kind === "body" &&
            onlyAddsText(liveBefore.markdown, liveAfter.markdown)
          ) {
            decisionReason = "no_marker_additive_proposal";
            return "allow";
          }

          // Rule (c) & (d): Live text would be lost (or live/proposal cannot be
          // read cleanly). Use the body's creating author/time to decide, and
          // mark every refusal where the saved body holds something live lacks.
          const [bodyMeta, collabTime] = await Promise.all([
            readBodyCreationMetadata({
              ownerEmail: doc.ownerEmail,
              documentId: id,
              bodyRevision: doc.bodyRevision,
              currentSavedBody,
            }),
            loadYDocUpdatedAt(id),
          ]);
          const previousSavedBody = bodyMeta?.previousSavedBody ?? null;
          const refuseDecision = (reason: string) => {
            decisionReason = reason;
            return savedHoldsSomethingLiveLacks({
              liveBefore,
              currentSavedBody,
              adoptedBody,
              previousSavedBody,
              bodyRevision: doc.bodyRevision,
            })
              ? ("refuse-and-mark" as const)
              : ("stale" as const);
          };

          if (doc.bodyRevision === 0) {
            return refuseDecision("body0_nonempty_live");
          }

          const collabUpdatedAtMs = parseTimestampMs(collabTime?.updatedAt);
          const dbNowMs = parseTimestampMs(collabTime?.dbNow);
          const bodySavedAtMs = parseTimestampMs(
            bodyMeta ? bodyMeta.createdAt : doc.updatedAt,
          );
          const collabRecentlyEdited =
            collabUpdatedAtMs !== null &&
            dbNowMs !== null &&
            dbNowMs - collabUpdatedAtMs <= ACTIVE_TYPING_RECENCY_MS;
          const collabYoungerThanSave =
            collabUpdatedAtMs !== null &&
            bodySavedAtMs !== null &&
            collabUpdatedAtMs > bodySavedAtMs;
          const isExplicitRestore =
            bodyMeta !== null &&
            bodyMeta.operation !== null &&
            EXPLICIT_RESTORE_OPERATIONS.has(bodyMeta.operation);

          if (bodyMeta?.groupKind === "human_session") {
            const nearOrAfterSave =
              collabUpdatedAtMs !== null &&
              bodySavedAtMs !== null &&
              collabUpdatedAtMs >= bodySavedAtMs - BROWSER_SAVE_CLOCK_SKEW_MS;
            if (nearOrAfterSave || collabRecentlyEdited) {
              return refuseDecision("browser_save_live_active");
            }
          }

          // When no marker exists yet and the live copy still exactly equals
          // the body from right before this outside edit, there is no unsaved
          // typing to lose (including when an agent clears or deletes text).
          if (
            adoptedRevision === null &&
            previousSavedBody !== null &&
            liveMatchesSaved(liveBefore, previousSavedBody)
          ) {
            decisionReason = "no_marker_live_matches_previous";
            return "allow";
          }

          if (currentSavedBody.trim() === "") {
            if (
              collabYoungerThanSave ||
              (!isExplicitRestore && collabRecentlyEdited)
            ) {
              return refuseDecision("empty_snapshot_live_active");
            }
            if (
              liveBefore.kind === "body" &&
              liveBefore.markdown.trim().length > 0
            ) {
              await preserveLiveTextBeforeAdopt({
                ownerEmail: doc.ownerEmail,
                documentId: id,
                title: doc.title,
                liveMarkdown: liveBefore.markdown,
              });
            }
            decisionReason = "empty_snapshot_outside_clear";
            return "allow";
          }

          if (
            collabYoungerThanSave ||
            (!isExplicitRestore && collabRecentlyEdited)
          ) {
            return refuseDecision(
              adoptedRevision === null
                ? "live_newer_no_marker"
                : "blind_overwrite_active_live",
            );
          }

          if (
            liveBefore.kind === "body" &&
            liveBefore.markdown.trim().length > 0
          ) {
            await preserveLiveTextBeforeAdopt({
              ownerEmail: doc.ownerEmail,
              documentId: id,
              title: doc.title,
              liveMarkdown: liveBefore.markdown,
            });
          }
          decisionReason =
            adoptedRevision === null
              ? "no_marker_outside_edit"
              : "marker_overwrite_with_backup";
          return "allow";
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
