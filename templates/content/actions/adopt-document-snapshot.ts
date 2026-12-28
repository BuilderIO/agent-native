import { createHash } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import {
  adoptSnapshotOnce,
  base64ToUint8Array,
  extractTextFromYXml,
  uint8ArrayToBase64,
} from "@agent-native/core/collab";
import { and, desc, eq } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentRevisionToken } from "../server/lib/document-revision.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { materializeLiveBody } from "../shared/live-body.js";
import { canonicalizeNfm } from "../shared/nfm.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

// Materialization can discard nodes the schema rejects. Work on a copy
// and keep the original text as a fallback for older editor schemas.
function snapshotBody(state: Uint8Array) {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const fragment = doc.getXmlFragment("default");
    const text = extractTextFromYXml(fragment);
    const xml = fragment.toString();
    const live = materializeLiveBody(doc);
    if (live.kind === "uninitialized") return { content: "" };
    if (live.kind === "lossy") return { content: text, lossyXml: xml };
    const blank = live.root.content.content.every(
      (block) => block.type.name === "paragraph" && block.childCount === 0,
    );
    return { content: blank ? "" : live.markdown };
  } finally {
    doc.destroy();
  }
}

class UnreadableLiveBodyError extends Error {}

// Driver messages and query parameters can include the entire page.
function historyFailureKind(error: unknown): string {
  const dbError = error as {
    code?: unknown;
    cause?: { code?: unknown };
  } | null;
  const code = dbError?.cause?.code ?? dbError?.code;
  if (typeof code === "string" && /^[A-Z0-9_]{5,40}$/.test(code)) return code;
  return error instanceof Error ? error.constructor.name : "UnknownError";
}

// Only a database outage should hold up adoption. A page the current editor
// cannot convert may stay unreadable no matter how many times we retry.
class HistoryDatabaseError extends Error {
  constructor(readonly kind: string) {
    super();
  }
}

async function historyQuery<T>(query: () => PromiseLike<T>): Promise<T> {
  try {
    return await query();
  } catch (error) {
    throw new HistoryDatabaseError(historyFailureKind(error));
  }
}

async function preserveLiveTextBeforeAdopt(
  documentId: string,
  page: { ownerEmail: string; title: string; content: string | null },
  revision: string,
  currentState: Uint8Array,
  proposal: Uint8Array,
) {
  const { content, lossyXml } = snapshotBody(currentState);
  if (lossyXml !== undefined) {
    // Matching words alone cannot account for blocks the schema discarded.
    if (lossyXml === snapshotBody(proposal).lossyXml) return;
    if (!content.trim()) throw new UnreadableLiveBodyError();
  } else if (!content.trim() || content === snapshotBody(proposal).content)
    return;
  const canonical = canonicalizeNfm(content);

  const versions = schema.documentVersions;
  if (lossyXml === undefined) {
    if (canonical === canonicalizeNfm(page.content ?? "")) return;
    const recent = await historyQuery(() =>
      getDb()
        .select({ content: versions.content })
        .from(versions)
        .where(
          and(
            eq(versions.ownerEmail, page.ownerEmail),
            eq(versions.documentId, documentId),
          ),
        )
        .orderBy(desc(versions.createdAt), desc(versions.id))
        .limit(4),
    );
    if (recent.some((row) => canonicalizeNfm(row.content) === canonical))
      return;
  }

  // The doc lock is per process. Two servers can race before either
  // commits the proposal, so use the same checkpoint id on both.
  const digest = createHash("sha256")
    .update(JSON.stringify([page.ownerEmail, documentId, revision, canonical]))
    .digest("hex");
  const id = `collab-before-adopt:${digest}`;
  const now = new Date().toISOString();
  await historyQuery(() =>
    getDb()
      .insert(versions)
      .values({
        id,
        ownerEmail: page.ownerEmail,
        documentId,
        title: page.title,
        content,
        groupId: id,
        groupKind: "operation",
        actorKind: "system",
        origin: "collab",
        operation: "collab-before-adopt",
        checkpointKind: "recovery",
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: versions.id }),
  );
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
    const proposal = base64ToUint8Array(adoptionUpdateBase64);
    let page = access.resource;
    const result = await adoptSnapshotOnce(id, proposal, revision, {
      // Checked under the doc lock: a body saved since the editor read this
      // revision would be reverted by adopting it.
      isCurrent: async () => {
        const current = await resolveDocumentAccess(id);
        if (!current) return false;
        page = current.resource;
        return (
          documentRevisionToken(
            current.resource.bodyRevision,
            current.resource.content ?? "",
          ) === revision
        );
      },
      beforeCommit: async (currentState) => {
        try {
          await preserveLiveTextBeforeAdopt(
            id,
            page,
            revision,
            currentState,
            proposal,
          );
        } catch (error) {
          const kind =
            error instanceof HistoryDatabaseError
              ? error.kind
              : error instanceof Error
                ? error.constructor.name
                : "UnknownError";
          console.error(
            `[content-adopt-snapshot] History backup failed (${kind})`,
          );
          if (!(error instanceof HistoryDatabaseError)) return;
          throw new ActionContractError(
            "Could not save the live page to History.",
            {
              errorCode: "DOCUMENT_HISTORY_UNAVAILABLE",
              statusCode: 503,
            },
          );
        }
      },
      // Read before the lock; `isCurrent` refuses the adoption unless the
      // saved body is still this one.
      body:
        documentRevisionToken(access.resource.bodyRevision, savedBody) ===
        revision
          ? savedBody
          : undefined,
    });
    return {
      status: result.status,
      adoptedRevision: result.adoptedRevision,
      adoptedBody: result.adoptedBody,
      stateBase64: uint8ArrayToBase64(result.state),
    };
  },
});
