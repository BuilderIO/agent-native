import { randomUUID } from "node:crypto";

import { defineAction } from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  loadYDocUpdatedAt,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { and, desc, eq } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentRevisionToken } from "../server/lib/document-revision.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { bodyHoldsChanges } from "../shared/document-intent-merge.js";
import { compareLiveBody, materializeLiveBody } from "../shared/live-body.js";
import { canonicalizeNfm } from "../shared/nfm.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

const BROWSER_SAVE_CLOCK_SKEW_MS = 5_000;
const ACTIVE_TYPING_RECENCY_MS = 10_000;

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
  else if (reason === "empty_snapshot")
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
  const now = new Date().toISOString();
  await db.insert(schema.documentVersions).values({
    id: randomUUID(),
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    title: args.title,
    content: args.liveMarkdown,
    bodyRevision: null,
    groupId: `collab-before-adopt:${randomUUID()}`,
    groupKind: "operation",
    actorKind: "system",
    origin: "collab",
    operation: "collab-before-adopt",
    checkpointKind: "before",
    createdAt: now,
    updatedAt: now,
  });
  adoptionCounters.historyBackups += 1;
  return true;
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
          if (doc.bodyRevision === 0) {
            decisionReason = "body0_nonempty_live";
            return "stale";
          }
          const liveBefore = materializeDocCopy(committed);
          if (liveBefore.kind === "body") {
            const beforeParity = compareLiveBody(liveBefore, currentSavedBody);
            if (beforeParity === "match" || beforeParity === "equivalent") {
              decisionReason = "live_already_matches";
              return "allow";
            }
          }
          const db = getDb();
          const latestVersions = await db
            .select({
              groupKind: schema.documentVersions.groupKind,
              actorKind: schema.documentVersions.actorKind,
              createdAt: schema.documentVersions.createdAt,
            })
            .from(schema.documentVersions)
            .where(
              and(
                eq(schema.documentVersions.ownerEmail, doc.ownerEmail),
                eq(schema.documentVersions.documentId, id),
                eq(schema.documentVersions.bodyRevision, doc.bodyRevision),
              ),
            )
            .orderBy(
              desc(schema.documentVersions.createdAt),
              desc(schema.documentVersions.id),
            )
            .limit(1);
          const latestVersion =
            latestVersions.length > 0 ? latestVersions[0] : undefined;
          if (
            currentSavedBody.trim() === "" &&
            (adoptedRevision === null ||
              latestVersion?.groupKind === "human_session")
          ) {
            decisionReason = "empty_snapshot";
            return "stale";
          }
          const collabTime = await loadYDocUpdatedAt(id);
          const collabUpdatedAtMs = parseTimestampMs(collabTime?.updatedAt);
          const dbNowMs = parseTimestampMs(collabTime?.dbNow);
          const bodySavedAtMs = parseTimestampMs(
            latestVersion ? latestVersion.createdAt : doc.updatedAt,
          );
          const collabRecentlyEdited =
            collabUpdatedAtMs !== null &&
            dbNowMs !== null &&
            dbNowMs - collabUpdatedAtMs <= ACTIVE_TYPING_RECENCY_MS;

          if (latestVersion?.groupKind === "human_session") {
            const nearOrAfterSave =
              collabUpdatedAtMs !== null &&
              bodySavedAtMs !== null &&
              collabUpdatedAtMs >= bodySavedAtMs - BROWSER_SAVE_CLOCK_SKEW_MS;
            if (nearOrAfterSave || collabRecentlyEdited) {
              decisionReason = "browser_save_live_active";
              return "stale";
            }
          }

          if (adoptedRevision === null) {
            const collabYoungerThanSave =
              collabUpdatedAtMs !== null &&
              bodySavedAtMs !== null &&
              collabUpdatedAtMs > bodySavedAtMs;
            if (collabYoungerThanSave) {
              decisionReason = "live_newer_no_marker";
              return "refuse-and-mark";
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
            decisionReason = "no_marker_outside_edit";
            return "allow";
          }

          if (adoptedBody !== null && liveBefore.kind === "body") {
            const liveMatchesAdopted =
              compareLiveBody(liveBefore, adoptedBody) === "match" ||
              compareLiveBody(liveBefore, adoptedBody) === "equivalent";
            if (!liveMatchesAdopted) {
              const liveAfter = materializeDocCopy(proposal);
              const proposalMatchesSaved =
                liveAfter.kind === "body" &&
                (compareLiveBody(liveAfter, currentSavedBody) === "match" ||
                  compareLiveBody(liveAfter, currentSavedBody) ===
                    "equivalent");
              const savedAlreadyHoldsLive = bodyHoldsChanges(
                adoptedBody,
                currentSavedBody,
                liveBefore.markdown,
              );
              if (proposalMatchesSaved && !savedAlreadyHoldsLive) {
                const collabYoungerThanSave =
                  collabUpdatedAtMs !== null &&
                  bodySavedAtMs !== null &&
                  collabUpdatedAtMs > bodySavedAtMs;
                if (collabYoungerThanSave || collabRecentlyEdited) {
                  decisionReason = "blind_overwrite_active_live";
                  return "refuse-and-mark";
                }
                await preserveLiveTextBeforeAdopt({
                  ownerEmail: doc.ownerEmail,
                  documentId: id,
                  title: doc.title,
                  liveMarkdown: liveBefore.markdown,
                });
              }
            }
          }
          decisionReason = "marker_reconciled_adopt";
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
