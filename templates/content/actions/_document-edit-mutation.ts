import { ActionContractError } from "@agent-native/core";
import type { ActionRunContext } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { assertAccess } from "@agent-native/core/sharing";
import { recordGenerationCreativeContext } from "@agent-native/creative-context/server";
import type { CreativeContextReuseLabel } from "@agent-native/creative-context/types";
import { and, eq, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  documentEditAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import {
  findDocumentBodyBase,
  preserveDocumentBodyIntent,
  readDocumentBodyIntents,
  recordDocumentBodyIntent,
} from "../server/lib/document-body-intents.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { rebuildDocumentBodyBase } from "../server/lib/document-body-steps.js";
import {
  documentHistoryGrouping,
  recordDocumentHistoryTransition,
} from "../server/lib/document-history.js";
import {
  documentContentHash,
  documentRevisionToken,
  parseDocumentRevisionToken,
} from "../server/lib/document-revision.js";
import { nextDocumentUpdatedAt } from "../server/lib/document-updated-at.js";
import { assertInteractiveHtmlBlocks } from "../server/lib/interactive-html-blocks.js";
import { assertNoNewlySharedVideoIds } from "../server/lib/video-block-ids.js";
export {
  documentContentHash,
  documentRevisionToken,
  parseDocumentRevisionToken,
} from "../server/lib/document-revision.js";
import { liveBodyWriterGate } from "../server/lib/live-body-writer.js";
import { syncPrivateBodyReferences } from "../server/lib/private-icon-references.js";
import { CONTENT_LIVE_COPY_EDITS } from "../server/live-copy/binding.js";
import { drizzleOverExec } from "../server/live-copy/exec-db.js";
import { persistedContentBodyCommit } from "../server/live-copy/persist.js";
import {
  editContentLiveCopy,
  liveCopyRebaseConflict,
  liveCopyWriteLeftPath,
  unrepresentableBodyError,
  type ContentLiveCopyRebaseInput,
} from "../server/live-copy/write.js";
import {
  bodyHoldsChanges,
  mergeDocumentBodyIntents,
} from "../shared/document-intent-merge.js";
import {
  resolveDocumentTextEdits,
  type DocumentTextEdit,
} from "../shared/document-text-edits.js";
import {
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
} from "./_blocks-field-identity.js";
import {
  boundedContentSaveReason,
  recordContentSaveOutcome,
} from "./_content-save-outcomes.js";
import {
  assertAgentsMayEditPagesText,
  assertAgentsMayEditPageText,
} from "./_document-agent-lock.js";
import {
  assertLocalFolderAllowsPageEdit,
  assertSourceAllowsPageEdit,
} from "./_document-source.js";

type Db = ReturnType<typeof getDb>;

function digest(value: unknown): string {
  return documentContentHash(JSON.stringify(value));
}

function conflict(
  errorCode: string,
  message: string,
  details: Record<string, unknown>,
): never {
  throw new ActionContractError(message, {
    errorCode,
    details,
    statusCode: 409,
  });
}

// A page in Trash refuses edits the way get-document refuses to read it.
export function assertEditableDocument<T extends { trashedAt: string | null }>(
  document: T | undefined,
): asserts document is T {
  if (!document || document.trashedAt) {
    throw new ActionContractError("Document not found.", {
      errorCode: "DOCUMENT_NOT_FOUND",
      statusCode: 404,
    });
  }
}

function validateDocumentEditSnapshot(
  document: typeof schema.documents.$inferSelect | undefined,
  base: { revision: number; contentHash: string },
  baseRevision: string,
  edits: DocumentTextEdit[] | undefined,
  initializeContent?: string,
  baseContent?: string,
) {
  assertEditableDocument(document);
  const beforeContent = baseContent ?? document.content ?? "";
  const beforeHash = documentContentHash(beforeContent);
  if (
    (baseContent === undefined && document.bodyRevision !== base.revision) ||
    beforeHash !== base.contentHash
  ) {
    conflict("STALE_BASE_REVISION", "The document changed after it was read.", {
      expectedRevision: baseRevision,
      currentRevision: documentRevisionToken(
        document.bodyRevision,
        beforeContent,
      ),
      currentBodyRevision: document.bodyRevision,
      currentContentHash: beforeHash,
    });
  }
  const resolved = edits
    ? resolveDocumentTextEdits(beforeContent, edits)
    : beforeContent === ""
      ? {
          ok: true as const,
          content: initializeContent as string,
          ranges: [{ start: 0, end: 0 }],
        }
      : conflict(
          "DOCUMENT_BODY_NOT_EMPTY",
          "Document initialization requires a literally empty body.",
          { currentRevision: baseRevision },
        );
  if (!resolved.ok) {
    conflict(
      resolved.error.kind === "missing"
        ? "EDIT_MATCH_MISSING"
        : resolved.error.kind === "ambiguous"
          ? "EDIT_MATCH_AMBIGUOUS"
          : "EDIT_RANGES_OVERLAP",
      "The complete edit batch could not be resolved against the base document.",
      { validation: resolved.error },
    );
  }
  assertNoNewlySharedVideoIds(beforeContent, resolved.content);
  return { document, beforeContent, beforeHash, resolved };
}

function callerScope(ctx: ActionRunContext): string {
  if (!ctx.userEmail) {
    throw new ActionContractError(
      "External document edits require an authenticated caller scope.",
      { errorCode: "CALLER_SCOPE_REQUIRED", statusCode: 401 },
    );
  }
  const organization = ctx.orgId ? `:org:${ctx.orgId}` : "";
  return `${ctx.caller}:user:${ctx.userEmail.toLowerCase()}${organization}`;
}

function replayResult(stored: typeof schema.documentEditReceipts.$inferSelect) {
  const parsed = JSON.parse(stored.resultJson) as DocumentEditMutationResult;
  if (
    parsed.receipt.receiptId !== stored.id ||
    parsed.receipt.revisions.after !==
      `body:${stored.resultRevision}:${stored.afterHash}` ||
    parsed.receipt.hashes.after !== stored.afterHash
  ) {
    conflict(
      "RECEIPT_MISMATCH",
      "The stored document edit receipt is inconsistent.",
      {
        receiptId: stored.id,
      },
    );
  }
  return {
    ...parsed,
    receipt: {
      ...parsed.receipt,
      idempotency: {
        ...parsed.receipt.idempotency,
        result: "replayed" as const,
      },
    },
  };
}

export interface DocumentEditMutationResult {
  applied: number;
  total: number;
  preservationRequired?: {
    reason: "structure" | "provenance";
    checkpointId: string;
  };
  receipt: {
    receiptId: string;
    outcome:
      | "applied"
      | "unchanged"
      | "displaced-preserved"
      | "preservation-required";
    displacedCheckpointId?: string;
    historyGroupId?: string;
    documentId: string;
    revisions: { before: string; after: string };
    bodyRevision: { before: number; after: number };
    hashes: { before: string; after: string };
    ranges: Array<{ editIndex: number; start: number; end: number }>;
    idempotency: {
      key: string;
      result: "applied" | "replayed";
      payloadDigest: string;
    };
    readback: { verified: true };
  };
}

export interface DocumentEditCreativeContext {
  contextMode: "off" | "auto" | "pinned";
  contextPackId: string | null;
  reuseLabels: CreativeContextReuseLabel[];
  elementProvenance: Array<{
    elementId: string;
    influence: "reused" | "adapted" | "reference-conditioned" | "generated";
    itemId?: string;
    itemVersionId?: string;
    label?: string;
  }>;
}

type DocumentBodyMutation =
  | { edits: DocumentTextEdit[]; initializeContent?: never }
  | { edits?: never; initializeContent: string };

export async function mutateDocumentBody(
  args: Parameters<typeof performDocumentBodyMutation>[0],
): Promise<DocumentEditMutationResult> {
  const observation: { staleBase: "true" | "false" | "unknown" } = {
    staleBase: "unknown",
  };
  try {
    const result = await performDocumentBodyMutation(args, observation);
    const replay = result.receipt.idempotency.result === "replayed";
    const changed =
      result.receipt.bodyRevision.after !== result.receipt.bodyRevision.before;
    const preserved =
      result.receipt.outcome === "displaced-preserved" ||
      result.receipt.outcome === "preservation-required";
    const base = parseDocumentRevisionToken(args.baseRevision);
    recordContentSaveOutcome("edit_document", {
      outcome: replay
        ? "replay"
        : result.receipt.outcome === "displaced-preserved"
          ? "displaced_preserved"
          : result.receipt.outcome === "preservation-required"
            ? "preservation_required"
            : result.receipt.outcome,
      origin: "agent",
      stale_base:
        replay || base === null
          ? "unknown"
          : base.revision !== result.receipt.bodyRevision.before ||
              base.contentHash !== result.receipt.hashes.before
            ? "true"
            : "false",
      history_effect: replay
        ? "none"
        : changed && preserved
          ? "transition_and_preservation"
          : preserved
            ? "preservation"
            : changed
              ? "transition"
              : "none",
      reason_code: replay ? undefined : result.preservationRequired?.reason,
    });
    return result;
  } catch (error) {
    const reason = boundedContentSaveReason(error);
    recordContentSaveOutcome("edit_document", {
      outcome: "refusal",
      origin: "agent",
      stale_base:
        reason === "STALE_BASE_REVISION" ? "true" : observation.staleBase,
      history_effect: "none",
      reason_code: reason,
    });
    throw error;
  }
}

async function performDocumentBodyMutation(
  args: {
    documentId: string;
    baseRevision: string;
    idempotencyKey: string;
    creativeContext?: DocumentEditCreativeContext;
    creativeContextDigest?: unknown;
    resolveCreativeContext?: () => Promise<
      DocumentEditCreativeContext | undefined
    >;
    ctx: ActionRunContext;
    db?: Db;
    currentBaseOnly?: boolean | undefined;
    requestDigest?: unknown;
  } & DocumentBodyMutation,
  observation: { staleBase: "true" | "false" | "unknown" },
): Promise<DocumentEditMutationResult> {
  const db = args.db ?? getDb();
  const scope = callerScope(args.ctx);
  const actor = requireDocumentRequestActor(args.ctx);
  const base = parseDocumentRevisionToken(args.baseRevision);
  if (base === null) {
    throw new ActionContractError(
      "baseRevision is not a valid document revision token.",
      {
        errorCode: "INVALID_BASE_REVISION",
        statusCode: 400,
      },
    );
  }
  const normalizedEdits = args.edits?.map(({ find, replace }) => ({
    find,
    replace,
  }));
  const initializationContent = args.initializeContent;
  if (!normalizedEdits && initializationContent === undefined) {
    throw new ActionContractError("A document body mutation is required.", {
      errorCode: "DOCUMENT_EDIT_MODE_REQUIRED",
      statusCode: 400,
    });
  }
  if (
    initializationContent !== undefined &&
    initializationContent.trim().length === 0
  ) {
    throw new ActionContractError(
      "initializeContent must contain non-whitespace content.",
      {
        errorCode: "DOCUMENT_INITIALIZATION_CONTENT_REQUIRED",
        statusCode: 400,
      },
    );
  }
  const payloadDigest = digest(
    args.requestDigest !== undefined
      ? {
          documentId: args.documentId,
          baseRevision: args.baseRevision,
          request: args.requestDigest,
          creativeContext:
            args.creativeContextDigest ?? args.creativeContext ?? null,
        }
      : normalizedEdits
        ? {
            documentId: args.documentId,
            baseRevision: args.baseRevision,
            edits: normalizedEdits,
            creativeContext:
              args.creativeContextDigest ?? args.creativeContext ?? null,
          }
        : {
            documentId: args.documentId,
            baseRevision: args.baseRevision,
            operation: "initialize",
            initializeContent: initializationContent,
            creativeContext:
              args.creativeContextDigest ?? args.creativeContext ?? null,
          },
  );

  const readReplay = async (client: Db) => {
    const [stored] = await client
      .select()
      .from(schema.documentEditReceipts)
      .where(
        and(
          eq(schema.documentEditReceipts.documentId, args.documentId),
          eq(schema.documentEditReceipts.callerScope, scope),
          eq(schema.documentEditReceipts.idempotencyKey, args.idempotencyKey),
        ),
      );
    if (stored) {
      if (stored.payloadDigest !== payloadDigest) {
        conflict(
          "IDEMPOTENCY_KEY_REUSED",
          "This idempotency key was already used for a different document edit.",
          { idempotencyKey: args.idempotencyKey },
        );
      }
      return replayResult(stored);
    }
    return null;
  };

  try {
    const access = await assertAccess("document", args.documentId, "editor", {
      ...(args.ctx.userEmail !== undefined
        ? { userEmail: args.ctx.userEmail }
        : {}),
      ...(args.ctx.orgId != null ? { orgId: args.ctx.orgId } : {}),
    });
    const previous = await readReplay(db);
    if (previous) return previous;
    // After the replay: a write that landed before the lock keeps its receipt.
    assertAgentsMayEditPageText(
      access.resource as { agentTextLocked?: number | null },
      args.ctx,
    );
    if ((await liveBodyWriterGate(args.documentId)).writePath === "live_copy") {
      const live = await mutateLiveCopyDocumentBody({
        db,
        documentId: args.documentId,
        base,
        baseRevision: args.baseRevision,
        idempotencyKey: args.idempotencyKey,
        edits: normalizedEdits,
        initializeContent: initializationContent,
        payloadDigest,
        scope,
        ctx: args.ctx,
        resolveCreativeContext: args.resolveCreativeContext
          ? args.resolveCreativeContext
          : async () => args.creativeContext,
        readReplay,
        observation,
      });
      if (live) return live;
    }
    const [preflightDocument] = await db
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, args.documentId));
    assertEditableDocument(preflightDocument);
    const preflightHasCurrentBase =
      preflightDocument?.bodyRevision === base.revision &&
      documentContentHash(preflightDocument.content ?? "") === base.contentHash;
    if (preflightDocument)
      observation.staleBase = preflightHasCurrentBase ? "false" : "true";
    if (args.currentBaseOnly && !preflightHasCurrentBase) {
      conflict(
        "STALE_BASE_REVISION",
        "The page changed after this revision; read it again before editing.",
        {
          expectedRevision: args.baseRevision,
          currentRevision: documentRevisionToken(
            preflightDocument.bodyRevision,
            preflightDocument.content,
          ),
        },
      );
    }
    const preflightBaseContent = preflightHasCurrentBase
      ? (preflightDocument.content ?? "")
      : preflightDocument
        ? await findDocumentBodyBase({
            db,
            ownerEmail: preflightDocument.ownerEmail,
            documentId: args.documentId,
            contentHash: base.contentHash,
            revision: base.revision,
          })
        : null;
    if (preflightBaseContent === null) {
      conflict("STALE_BASE_REVISION", "The exact edit base is unavailable.", {
        expectedRevision: args.baseRevision,
        currentRevision: preflightDocument
          ? documentRevisionToken(
              preflightDocument.bodyRevision,
              preflightDocument.content,
            )
          : undefined,
      });
    }
    validateDocumentEditSnapshot(
      preflightDocument,
      base,
      args.baseRevision,
      normalizedEdits,
      initializationContent,
      preflightBaseContent,
    );
    const creativeContext = args.resolveCreativeContext
      ? await args.resolveCreativeContext()
      : args.creativeContext;
    return await db.transaction(async (transaction) => {
      const tx = transaction as unknown as Db;
      // Before any read: a save that commits between an unlocked read and the
      // UPDATE below refuses an edit the merge would have placed.
      const primaryBlocksFields = await lockPrimaryBlocksFields(
        tx,
        args.documentId,
      );
      // The page may have switched since the gate above chose this path.
      await lockLegacyBodyWrites(tx, [args.documentId], {
        operation: "edit-document",
        routed: true,
        content: null,
      });
      const concurrent = await readReplay(tx);
      if (concurrent) return concurrent;

      await assertAccess("document", args.documentId, "editor", {
        userEmail: args.ctx.userEmail,
        orgId: args.ctx.orgId ?? undefined,
        transaction: getDbExec(),
      });

      const [document] = await tx
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, args.documentId));
      assertEditableDocument(document);
      assertSourceAllowsPageEdit(document);
      await assertLocalFolderAllowsPageEdit(document, "edit", tx);
      assertAgentsMayEditPageText(document, args.ctx);
      const hasCurrentBase =
        document?.bodyRevision === base.revision &&
        documentContentHash(document.content ?? "") === base.contentHash;
      if (document) observation.staleBase = hasCurrentBase ? "false" : "true";
      if (args.currentBaseOnly && !hasCurrentBase) {
        conflict(
          "STALE_BASE_REVISION",
          "The page changed after this revision; read it again before editing.",
          {
            expectedRevision: args.baseRevision,
            currentRevision: documentRevisionToken(
              document.bodyRevision,
              document.content,
            ),
          },
        );
      }
      const baseContent = hasCurrentBase
        ? (document.content ?? "")
        : document
          ? await findDocumentBodyBase({
              db: tx,
              ownerEmail: document.ownerEmail,
              documentId: args.documentId,
              contentHash: base.contentHash,
              revision: base.revision,
            })
          : null;
      if (baseContent === null) {
        conflict("STALE_BASE_REVISION", "The exact edit base is unavailable.", {
          expectedRevision: args.baseRevision,
        });
      }
      const validated = validateDocumentEditSnapshot(
        document,
        base,
        args.baseRevision,
        normalizedEdits,
        initializationContent,
        baseContent,
      );
      const { resolved } = validated;
      assertInteractiveHtmlBlocks(
        args.ctx,
        validated.beforeContent,
        resolved.content,
      );

      if (
        initializationContent !== undefined &&
        document.bodyRevision !== base.revision
      ) {
        conflict(
          "DOCUMENT_BODY_NOT_EMPTY",
          "Document initialization requires the current body to be empty.",
          {
            currentRevision: documentRevisionToken(
              document.bodyRevision,
              document.content,
            ),
          },
        );
      }

      const intent = {
        writerId: `${scope}:edit-document`,
        operationId: args.idempotencyKey,
        authoredBaseRevision: base.revision,
      };
      const priorIntents = await readDocumentBodyIntents({
        db: tx,
        ownerEmail: document.ownerEmail,
        documentId: document.id,
        afterRevision: base.revision,
        throughRevision: document.bodyRevision,
      });
      const merged = mergeDocumentBodyIntents({
        authoredBaseContent: baseContent,
        authoredCandidateContent: resolved.content,
        currentContent: document.content,
        currentRevision: document.bodyRevision,
        incoming: intent,
        priorIntents,
      });
      // A save that landed while this edit waited for the lock keeps its text:
      // the merge's order can let an agent replace the same words.
      if (
        document.content !== preflightDocument.content &&
        (merged.status !== "resolved" ||
          merged.displaced ||
          !bodyHoldsChanges(
            preflightDocument.content,
            merged.content,
            document.content,
          ))
      ) {
        conflict(
          "STALE_BASE_REVISION",
          "The document changed while the edit was committing.",
          { expectedRevision: args.baseRevision },
        );
      }
      const now = nextDocumentUpdatedAt(document.updatedAt);
      const receiptId = crypto.randomUUID();
      if (merged.status === "preservation-required") {
        const checkpointId = await preserveDocumentBodyIntent({
          db: tx,
          ownerEmail: document.ownerEmail,
          documentId: document.id,
          title: document.title,
          candidateContent: resolved.content,
          actorEmail: args.ctx.userEmail ?? null,
          origin: args.ctx.caller,
          operation: "edit-document-preservation",
          now,
        });
        const result: DocumentEditMutationResult = {
          applied: 0,
          total: normalizedEdits?.length ?? 1,
          preservationRequired: { reason: merged.reason, checkpointId },
          receipt: {
            receiptId,
            outcome: "preservation-required",
            documentId: document.id,
            revisions: {
              before: documentRevisionToken(
                document.bodyRevision,
                document.content,
              ),
              after: documentRevisionToken(
                document.bodyRevision,
                document.content,
              ),
            },
            bodyRevision: {
              before: document.bodyRevision,
              after: document.bodyRevision,
            },
            hashes: {
              before: documentContentHash(document.content),
              after: documentContentHash(document.content),
            },
            ranges: [],
            idempotency: {
              key: args.idempotencyKey,
              result: "applied",
              payloadDigest,
            },
            readback: { verified: true },
          },
        };
        await tx.insert(schema.documentEditReceipts).values({
          id: receiptId,
          ownerEmail: document.ownerEmail,
          orgId: document.orgId,
          documentId: document.id,
          callerScope: scope,
          idempotencyKey: args.idempotencyKey,
          payloadDigest,
          baseRevision: base.revision,
          resultRevision: document.bodyRevision,
          beforeHash: documentContentHash(document.content),
          afterHash: documentContentHash(document.content),
          rangesJson: "[]",
          actorJson: JSON.stringify({
            caller: args.ctx.caller,
            userEmail: args.ctx.userEmail,
          }),
          resultJson: JSON.stringify(result),
          createdAt: now,
        });
        return result;
      }

      const changed = merged.content !== document.content;
      const afterRevision = changed
        ? document.bodyRevision + 1
        : document.bodyRevision;
      const afterHash = documentContentHash(merged.content);
      const historyGrouping = documentHistoryGrouping({
        ctx: args.ctx,
        operation: "edit-document",
      });
      if (changed) {
        // Under the row lock, which a person's switch has to wait for.
        await assertAgentsMayEditPagesText(
          tx as unknown as ReturnType<typeof getDb>,
          [args.documentId],
          args.ctx,
        );
        const updated = await tx
          .update(schema.documents)
          .set({
            content: merged.content,
            bodyRevision: afterRevision,
            ...documentEditAttribution(actor),
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.documents.id, document.id),
              eq(schema.documents.bodyRevision, document.bodyRevision),
              eq(schema.documents.content, document.content),
              isNull(schema.documents.trashedAt),
            ),
          )
          .returning({ bodyRevision: schema.documents.bodyRevision });
        if (updated.length !== 1) {
          const [current] = await tx
            .select()
            .from(schema.documents)
            .where(eq(schema.documents.id, document.id));
          assertEditableDocument(current);
          conflict(
            "STALE_BASE_REVISION",
            "The document changed while the edit was committing.",
            {
              expectedRevision: args.baseRevision,
            },
          );
        }
        await syncPrivateBodyReferences(tx, {
          documentId: document.id,
          before: document.content,
          after: merged.content,
          userEmail: actor,
          ownerEmail: document.ownerEmail,
          orgId: document.orgId,
        });
        for (const field of primaryBlocksFields) {
          await persistBlocksFieldIdentity({
            db: tx,
            ownerEmail: field.ownerEmail,
            documentId: document.id,
            propertyId: field.propertyId,
            previousMarkdown: document.content,
            markdown: merged.content,
            now,
          });
        }
        await recordDocumentHistoryTransition({
          db: tx,
          ownerEmail: document.ownerEmail,
          documentId: document.id,
          before: { title: document.title, content: document.content },
          after: { title: document.title, content: merged.content },
          beforeBodyRevision: document.bodyRevision,
          afterBodyRevision: afterRevision,
          cause: {
            ctx: args.ctx,
            operation: "edit-document",
            ...historyGrouping,
          },
          now,
        });
        if (creativeContext) {
          await recordGenerationCreativeContext(
            {
              appId: "content",
              artifactType: "document",
              artifactId: document.id,
              ...creativeContext,
            },
            { db: tx },
          );
        }
      }
      const displacedCheckpointId = merged.displaced
        ? await preserveDocumentBodyIntent({
            db: tx,
            ownerEmail: document.ownerEmail,
            documentId: document.id,
            title: document.title,
            candidateContent: resolved.content,
            actorEmail: args.ctx.userEmail ?? null,
            origin: args.ctx.caller,
            operation: "edit-document-displaced",
            now,
          })
        : undefined;
      await recordDocumentBodyIntent({
        db: tx,
        ownerEmail: document.ownerEmail,
        orgId: document.orgId ?? "",
        documentId: document.id,
        intent,
        candidateHash: documentContentHash(resolved.content),
        committedRevision: afterRevision,
        changedBlockIndexes: merged.changedBlockIndexes,
        canonicalChanged: changed,
        displacedCheckpointId,
        now,
      });
      const ranges = resolved.ranges.map((range, editIndex) => ({
        editIndex,
        start: range.start,
        end: range.end,
      }));
      const result: DocumentEditMutationResult = {
        applied: changed ? resolved.ranges.length : 0,
        total: normalizedEdits?.length ?? 1,
        receipt: {
          receiptId,
          outcome: merged.displaced
            ? "displaced-preserved"
            : changed
              ? "applied"
              : "unchanged",
          ...(displacedCheckpointId ? { displacedCheckpointId } : {}),
          ...(changed ? { historyGroupId: historyGrouping.groupId } : {}),
          documentId: document.id,
          revisions: {
            before: documentRevisionToken(
              document.bodyRevision,
              document.content,
            ),
            after: documentRevisionToken(afterRevision, merged.content),
          },
          bodyRevision: { before: document.bodyRevision, after: afterRevision },
          hashes: {
            before: documentContentHash(document.content),
            after: afterHash,
          },
          ranges,
          idempotency: {
            key: args.idempotencyKey,
            result: "applied",
            payloadDigest,
          },
          readback: { verified: true },
        },
      };
      await tx.insert(schema.documentEditReceipts).values({
        id: receiptId,
        ownerEmail: document.ownerEmail,
        orgId: document.orgId,
        documentId: document.id,
        callerScope: scope,
        idempotencyKey: args.idempotencyKey,
        payloadDigest,
        baseRevision: base.revision,
        resultRevision: afterRevision,
        beforeHash: documentContentHash(document.content),
        afterHash,
        rangesJson: JSON.stringify(ranges),
        actorJson: JSON.stringify({
          caller: args.ctx.caller,
          userEmail: args.ctx.userEmail,
          orgId: args.ctx.orgId,
          networkProtocol: args.ctx.networkProtocol,
          networkId: args.ctx.networkId,
          networkPeer: args.ctx.networkPeer,
          runId: args.ctx.runId,
          threadId: args.ctx.threadId,
        }),
        resultJson: JSON.stringify(result),
        createdAt: now,
      });
      const [readback] = await tx
        .select({
          content: schema.documents.content,
          bodyRevision: schema.documents.bodyRevision,
        })
        .from(schema.documents)
        .where(eq(schema.documents.id, document.id));
      if (
        !readback ||
        readback.content !== merged.content ||
        readback.bodyRevision !== afterRevision ||
        documentContentHash(readback.content) !== afterHash
      ) {
        conflict(
          "STALE_BASE_REVISION",
          "The document changed while the edit was being verified.",
          { expectedRevision: args.baseRevision },
        );
      }
      return result;
    });
  } catch (error) {
    const replay = await readReplay(db);
    if (!replay) throw error;
    await assertAccess("document", args.documentId, "editor", {
      userEmail: args.ctx.userEmail,
      orgId: args.ctx.orgId ?? undefined,
    });
    return replay;
  }
}

/**
 * An edit to a switched page, through its live copy. The edits resolve
 * against the exact body they were made on, as on a legacy page, and the
 * live copy applies the blocks they changed to the body it holds when the
 * edit commits (`rebase-body`), keeping what tabs typed since. An edit whose
 * place in that body is ambiguous is refused, since an exact find run again
 * there can match a different passage. The receipt is written in the
 * commit's transaction. Undefined when the page left its live copy before
 * anything committed; the caller takes its legacy path.
 */
async function mutateLiveCopyDocumentBody(input: {
  db: Db;
  documentId: string;
  base: { revision: number; contentHash: string };
  baseRevision: string;
  idempotencyKey: string;
  edits: DocumentTextEdit[] | undefined;
  initializeContent: string | undefined;
  payloadDigest: string;
  scope: string;
  ctx: ActionRunContext;
  resolveCreativeContext: () => Promise<
    DocumentEditCreativeContext | undefined
  >;
  readReplay: (client: Db) => Promise<DocumentEditMutationResult | null>;
  observation: { staleBase: "true" | "false" | "unknown" };
}): Promise<DocumentEditMutationResult | undefined> {
  const { db, documentId, base, baseRevision, edits } = input;
  // guard:allow-unscoped — the caller asserted editor access to this page.
  const [document] = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId));
  if (!document) {
    throw new ActionContractError("Document not found.", {
      errorCode: "DOCUMENT_NOT_FOUND",
      statusCode: 404,
    });
  }
  const current = document.content ?? "";
  const currentRevision = documentRevisionToken(document.bodyRevision, current);
  const hasCurrentBase =
    document.bodyRevision === base.revision &&
    documentContentHash(current) === base.contentHash;
  input.observation.staleBase = hasCurrentBase ? "false" : "true";
  if (
    input.initializeContent !== undefined &&
    document.bodyRevision !== base.revision
  ) {
    conflict(
      "DOCUMENT_BODY_NOT_EMPTY",
      "Document initialization requires the current body to be empty.",
      { currentRevision },
    );
  }
  // A tab's commits can move past the base inside one History interval, so
  // no row holds it; the commits' body steps rebuild it exactly.
  const baseContent = hasCurrentBase
    ? current
    : ((await findDocumentBodyBase({
        db,
        ownerEmail: document.ownerEmail,
        documentId,
        contentHash: base.contentHash,
        revision: base.revision,
      })) ??
      (await rebuildDocumentBodyBase({
        db,
        ownerEmail: document.ownerEmail,
        documentId,
        contentHash: base.contentHash,
        revision: base.revision,
        current: { revision: document.bodyRevision, content: current },
      })));
  const { beforeContent, resolved } = validateDocumentEditSnapshot(
    document,
    base,
    baseRevision,
    edits,
    input.initializeContent,
    baseContent ?? undefined,
  );
  assertInteractiveHtmlBlocks(input.ctx, beforeContent, resolved.content);
  const rebase: ContentLiveCopyRebaseInput = {
    base: beforeContent,
    candidate: resolved.content,
    authored: resolved.ranges,
  };
  const creativeContext = await input.resolveCreativeContext();
  const historyGrouping = documentHistoryGrouping({
    ctx: input.ctx,
    operation: "edit-document",
  });
  let result: DocumentEditMutationResult | undefined;
  try {
    await editContentLiveCopy(documentId, {
      cause: {
        ctx: input.ctx,
        operation: "edit-document",
        historyGrouping,
        intent: {
          intent: {
            writerId: `${input.scope}:edit-document`,
            operationId: input.idempotencyKey,
            authoredBaseRevision: base.revision,
          },
          candidateHash: documentContentHash(resolved.content),
        },
      },
      edit: CONTENT_LIVE_COPY_EDITS.rebaseBody,
      input: rebase,
      persist: async (tx) => {
        const txDb = drizzleOverExec(tx);
        // A concurrent call with this key committed first; the caller
        // answers with its receipt.
        if (await input.readReplay(txDb)) {
          conflict(
            "IDEMPOTENCY_KEY_REUSED",
            "This document edit was already applied.",
            { idempotencyKey: input.idempotencyKey },
          );
        }
        await assertAccess("document", documentId, "editor", {
          userEmail: input.ctx.userEmail,
          orgId: input.ctx.orgId ?? undefined,
          transaction: tx,
        });
        // guard:allow-unscoped — reads the page row this transaction locked.
        const [row] = await txDb
          .select({
            content: schema.documents.content,
            bodyRevision: schema.documents.bodyRevision,
            ownerEmail: schema.documents.ownerEmail,
            orgId: schema.documents.orgId,
            updatedAt: schema.documents.updatedAt,
          })
          .from(schema.documents)
          .where(eq(schema.documents.id, documentId));
        const committed = persistedContentBodyCommit(tx);
        if (
          !row ||
          (committed &&
            (row.content !== committed.after ||
              row.bodyRevision !== committed.bodyRevision))
        ) {
          conflict(
            "STALE_BASE_REVISION",
            "The document changed while the edit was being verified.",
            { expectedRevision: baseRevision },
          );
        }
        const before = committed?.before ?? row.content;
        const after = committed?.after ?? row.content;
        const changed = after !== before;
        const beforeRevision = changed
          ? row.bodyRevision - 1
          : row.bodyRevision;
        const now =
          committed?.updatedAt ?? nextDocumentUpdatedAt(row.updatedAt);
        if (changed && creativeContext) {
          await recordGenerationCreativeContext(
            {
              appId: "content",
              artifactType: "document",
              artifactId: documentId,
              ...creativeContext,
            },
            { db: txDb },
          );
        }
        const receiptId = crypto.randomUUID();
        const ranges = resolved.ranges.map((range, editIndex) => ({
          editIndex,
          start: range.start,
          end: range.end,
        }));
        const afterHash = documentContentHash(after);
        result = {
          applied: changed ? resolved.ranges.length : 0,
          total: edits?.length ?? 1,
          receipt: {
            receiptId,
            outcome: changed ? "applied" : "unchanged",
            ...(changed ? { historyGroupId: historyGrouping.groupId } : {}),
            documentId,
            revisions: {
              before: documentRevisionToken(beforeRevision, before),
              after: documentRevisionToken(row.bodyRevision, after),
            },
            bodyRevision: { before: beforeRevision, after: row.bodyRevision },
            hashes: { before: documentContentHash(before), after: afterHash },
            ranges,
            idempotency: {
              key: input.idempotencyKey,
              result: "applied",
              payloadDigest: input.payloadDigest,
            },
            readback: { verified: true },
          },
        };
        await txDb.insert(schema.documentEditReceipts).values({
          id: receiptId,
          ownerEmail: row.ownerEmail,
          orgId: row.orgId,
          documentId,
          callerScope: input.scope,
          idempotencyKey: input.idempotencyKey,
          payloadDigest: input.payloadDigest,
          baseRevision: base.revision,
          resultRevision: row.bodyRevision,
          beforeHash: documentContentHash(before),
          afterHash,
          rangesJson: JSON.stringify(ranges),
          actorJson: JSON.stringify({
            caller: input.ctx.caller,
            userEmail: input.ctx.userEmail,
            orgId: input.ctx.orgId,
            networkProtocol: input.ctx.networkProtocol,
            networkId: input.ctx.networkId,
            networkPeer: input.ctx.networkPeer,
            runId: input.ctx.runId,
            threadId: input.ctx.threadId,
          }),
          resultJson: JSON.stringify(result),
          createdAt: now,
        });
      },
    });
  } catch (error) {
    if (liveCopyWriteLeftPath(error)) return undefined;
    if (liveCopyRebaseConflict(error)) {
      conflict(
        "STALE_BASE_REVISION",
        "The document changed where these edits apply after it was read. Read it again with get-document and retry.",
        { expectedRevision: baseRevision },
      );
    }
    throw unrepresentableBodyError(error) ?? error;
  }
  if (!result) {
    // guard:allow-bare-error — invariant: persist sets the result before its transaction commits.
    throw new Error(
      `The live-copy edit of page ${documentId} committed without its receipt.`,
    );
  }
  return result;
}
