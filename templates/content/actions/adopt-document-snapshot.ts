import { createHash } from "node:crypto";

import { defineAction } from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  loadYDocUpdatedAt,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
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

interface BodyCreationMetadata {
  groupId: string | null;
  groupKind: string | null;
  actorKind: string | null;
  operation: string | null;
  createdAt: string;
  isCleanOwnBrowserSave: boolean;
  previousSavedBody: string | null;
  verifiedBase: { revision: string; body: string } | null;
}

async function readBodyCreationMetadata(args: {
  ownerEmail: string;
  documentId: string;
  bodyRevision: number;
  currentSavedBody: string;
}): Promise<BodyCreationMetadata | null> {
  const db = getDb();
  const [creatingRows, intentRows] = await Promise.all([
    db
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
  ]);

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

  const browserIntent = intentRows.find((r) =>
    r.writerId.startsWith("browser:"),
  );
  const isCleanOwnBrowserSave =
    creating.groupKind === "human_session" &&
    browserIntent !== undefined &&
    browserIntent.authoredBaseRevision === args.bodyRevision - 1;

  let previousSavedBody: string | null = null;
  let previousSavedRevNum: number | null = null;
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
    const beforeRow = beforeRows.at(0);
    if (beforeRow) {
      previousSavedBody = beforeRow.content;
      previousSavedRevNum = beforeRow.bodyRevision;
    }
  }
  if (previousSavedBody === null && args.bodyRevision > 0) {
    const prevRevRows = await db
      .select({
        content: schema.documentVersions.content,
        bodyRevision: schema.documentVersions.bodyRevision,
      })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.ownerEmail, args.ownerEmail),
          eq(schema.documentVersions.documentId, args.documentId),
          eq(schema.documentVersions.bodyRevision, args.bodyRevision - 1),
          inArray(schema.documentVersions.checkpointKind, ["before", "after"]),
        ),
      )
      .orderBy(
        asc(schema.documentVersions.createdAt),
        asc(schema.documentVersions.id),
      )
      .limit(1);
    const prevRevRow = prevRevRows.at(0);
    if (prevRevRow) {
      previousSavedBody = prevRevRow.content;
      previousSavedRevNum = prevRevRow.bodyRevision;
    }
  }

  let verifiedBase: { revision: string; body: string } | null = null;
  const targetBaseRevNum =
    browserIntent !== undefined &&
    browserIntent.authoredBaseRevision < args.bodyRevision
      ? browserIntent.authoredBaseRevision
      : previousSavedRevNum !== null && previousSavedRevNum < args.bodyRevision
        ? previousSavedRevNum
        : args.bodyRevision > 0
          ? args.bodyRevision - 1
          : null;

  if (targetBaseRevNum !== null && targetBaseRevNum >= 0) {
    if (
      previousSavedBody !== null &&
      previousSavedRevNum === targetBaseRevNum
    ) {
      verifiedBase = {
        revision: documentRevisionToken(targetBaseRevNum, previousSavedBody),
        body: previousSavedBody,
      };
    } else {
      const baseRows = await db
        .select({
          content: schema.documentVersions.content,
          bodyRevision: schema.documentVersions.bodyRevision,
        })
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.ownerEmail, args.ownerEmail),
            eq(schema.documentVersions.documentId, args.documentId),
            eq(schema.documentVersions.bodyRevision, targetBaseRevNum),
            inArray(schema.documentVersions.checkpointKind, [
              "before",
              "after",
            ]),
          ),
        )
        .orderBy(
          asc(schema.documentVersions.createdAt),
          asc(schema.documentVersions.id),
        )
        .limit(1);
      const baseRow = baseRows.at(0);
      if (baseRow && baseRow.bodyRevision !== null) {
        verifiedBase = {
          revision: documentRevisionToken(
            baseRow.bodyRevision,
            baseRow.content,
          ),
          body: baseRow.content,
        };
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

async function preserveLiveTextBeforeAdopt(args: {
  ownerEmail: string;
  documentId: string;
  title: string;
  liveMarkdown: string;
}): Promise<boolean> {
  if (args.liveMarkdown.trim().length === 0) return false;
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
          if (isEmptyLiveDoc && !hasPriorWrites) {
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

          if (doc.bodyRevision === 0) {
            decisionReason = "body0_nonempty_live";
            return "stale";
          }

          if (bodyMeta?.isCleanOwnBrowserSave) {
            decisionReason = "browser_save_live_active";
            return "stale";
          }

          if (
            adoptedRevision === null &&
            ((previousSavedBody !== null &&
              liveMatchesSaved(liveBefore, previousSavedBody)) ||
              (bodyMeta?.verifiedBase != null &&
                liveMatchesSaved(liveBefore, bodyMeta.verifiedBase.body)))
          ) {
            decisionReason = "no_marker_live_matches_previous";
            return "allow";
          }

          const backupLiveBeforeAllow = async () => {
            const textToBackup =
              liveBefore.kind === "body"
                ? liveBefore.markdown
                : extractFallbackPlainText(committed);
            if (textToBackup.trim().length > 0) {
              await preserveLiveTextBeforeAdopt({
                ownerEmail: doc.ownerEmail,
                documentId: id,
                title: doc.title,
                liveMarkdown: textToBackup,
              });
            }
          };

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
                adoptedRevision === null
                  ? (bodyMeta?.verifiedBase ?? null)
                  : null,
            };
          };

          if (isExplicitRestore) {
            if (collabYoungerThanSave && collabRecentlyEdited) {
              return refuseWithVerifiedBase("restore_live_active");
            }
            await backupLiveBeforeAllow();
            decisionReason = "explicit_restore_with_backup";
            return "allow";
          }

          // Release invariant: when a base is known or can be verified in History,
          // NEVER overwrite a live copy that is younger than the save (even >10 s
          // later); stamping the verified base at refusal lets the next save merge
          // base + live + outside edit cleanly. Only when NO base can be verified
          // (old page without History) does the 10 s idle window allow adopting
          // with a History backup first so the page never gets stuck.
          const hasVerifiedBase =
            adoptedRevision !== null || bodyMeta?.verifiedBase != null;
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
