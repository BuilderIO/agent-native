import { ActionContractError } from "@agent-native/core";
import { fail } from "@agent-native/core/action";
import type { ActionRunContext } from "@agent-native/core/action";
import {
  AGENT_CLIENT_ID,
  LiveCopyError,
  loadAwarenessRows,
  loadAwarenessRowsWith,
  withPreparedYDocMutation,
  type PreparedYDocMutationLease,
} from "@agent-native/core/collab";
import { getDbExec, withDbExec, type DbExec } from "@agent-native/core/db";
import type {
  ResourceSuggestion,
  SuggestionAdapter,
  SuggestionContext,
  SuggestionDecisionContext,
  SuggestionDecisionRunOptions,
  SuggestionOperation,
} from "@agent-native/core/review";
import {
  prepareTransactionalChange,
  type TransactionalChange,
} from "@agent-native/core/server";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pg-proxy";
import type * as Y from "yjs";

import {
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
} from "../../actions/_blocks-field-identity.js";
import { lockExistingDatabaseMemberships } from "../../actions/_database-membership-lock.js";
import { accessibleDocumentIds } from "../../actions/_document-access.js";
import { assertAgentsMayEditPageText } from "../../actions/_document-agent-lock.js";
import {
  documentContentHash,
  documentRevisionToken,
} from "../../actions/_document-edit-mutation.js";
import { hasSuggestionBodyTarget } from "../../actions/_suggestion-eligibility.js";
import { commentIdForIdempotency } from "../../actions/add-comment.js";
import { ANALYTICS_CHART_TAG } from "../../shared/analytics-chart-block.js";
import {
  commentAnchorHoldsOn,
  commentAnchorText,
  reanchoredCommentQuote,
} from "../../shared/comment-reanchor.js";
import { mergeDocumentBodyIntents } from "../../shared/document-intent-merge.js";
import { withListNumbersInOrder } from "../../shared/list-numbers.js";
import { canonicalizeNfm } from "../../shared/nfm.js";
import { PRIVATE_MEDIA_PATH_PREFIX } from "../../shared/private-media.js";
import {
  applyMarkdownSuggestionOperation,
  applyMarkdownSuggestionWithSiblings,
  markdownPayload,
  parseSuggestionMarkdown,
  reopenMarkdownSuggestionOperation,
  suggestionEditorSchema,
  supportedSuggestionStructure,
} from "../../shared/suggestion-apply.js";
import { contentSuggestionPath } from "../../shared/suggestion-link.js";
import { parseSuggestionPlacement } from "../../shared/suggestion-placement.js";
import { rebaselineSuggestions } from "../../shared/suggestion-rebaseline.js";
import { getDb, schema } from "../db/index.js";
import type { ApplySuggestionRefusalReason } from "../live-copy/apply-suggestion-edit.js";
import {
  liveCopyComparer,
  liveCopyMarkdown,
  replaceLiveCopy,
  writeAcceptedSuggestion,
} from "./accepted-suggestion-live-copy.js";
import { commitCanonicalDocumentBodyMutation } from "./canonical-document-body-mutation.js";
import { commentThreadDigest } from "./comment-ai.js";
import { recordDocumentBodyIntent } from "./document-body-intents.js";
import { lockLegacyBodyWrites } from "./document-body-revision.js";
import {
  documentCommentQuote,
  documentCommentQuoteColumns,
  readDocumentCommentRows,
  saveDocumentComments,
  withDocumentComments,
} from "./document-comment-store.js";
import { recordDocumentHistoryTransition } from "./document-history.js";
import { assertInteractiveHtmlBlocks } from "./interactive-html-blocks.js";
import { liveBodyWriterGate } from "./live-body-writer.js";
import { syncPrivateBodyReferences } from "./private-icon-references.js";
import {
  acceptedRangesOnSameText,
  acceptOnLiveCopy,
  isLiveCopyDecision,
  LiveCopyAcceptUnavailable,
  suggestionWriteIntentId,
  type LiveCopyDecision,
} from "./suggestion-live-accept.js";

export { applyMarkdownSuggestionOperation } from "../../shared/suggestion-apply.js";

export const CONTENT_DOCUMENT_SUGGESTION_ADAPTER = "content.document-markdown";

const ACCEPT_WRITER_ATTEMPTS = 3;

/** The Page's owner, when its body is written through its live copy. */
async function liveCopyPage(documentId: string) {
  if ((await liveBodyWriterGate(documentId)).writePath !== "live_copy")
    return undefined;
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before coordinating.
  const [page] = await getDb()
    .select({ ownerEmail: schema.documents.ownerEmail })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId))
    .limit(1);
  return page;
}

/**
 * The refusal of a writer that does not write the Page, which wrote nothing:
 * the live copy's for a legacy Page, or the legacy writer's for a live copy.
 */
function writerRefusal(documentId: string, error: unknown): unknown {
  if (error instanceof LiveCopyAcceptUnavailable) return error.refusal;
  if (
    error instanceof LiveCopyError &&
    error.code === "write_refused" &&
    error.reason === "withPreparedYDocMutation" &&
    error.docId === documentId
  )
    return error;
  if (
    error instanceof ActionContractError &&
    error.errorCode === "LIVE_BODY_WRITE_PATH_CHANGED" &&
    error.details?.documentId === documentId &&
    error.details.reason === "live_copy"
  )
    return error;
  return undefined;
}

async function acceptOnLegacyWriter<T>(
  context: SuggestionDecisionContext,
  run: (
    coordination?: unknown,
    options?: SuggestionDecisionRunOptions,
  ) => Promise<T>,
): Promise<T> {
  const sync = await prepareTransactionalChange({
    source: "action",
    type: "change",
    key: context.reopening
      ? "reopen-resource-suggestion"
      : "decide-resource-suggestion",
    owner: context.suggestion.ownerEmail ?? undefined,
    orgId: context.suggestion.orgId ?? undefined,
    resourceType: context.resourceType,
    resourceId: context.resourceId,
  });
  const db = getDbExec();
  if (!db.transaction)
    throw new Error(
      "Suggestion decisions require an atomic database transaction",
    );
  // `apply` reads presence inside the transaction, once the live copy is
  // held. That read doesn't set up the presence table, which PGlite can't do
  // inside a transaction, so a read here does it first. If it fails, the read
  // in the transaction reports that when an accept needs it.
  await loadAwarenessRows(context.resourceId).catch(() => undefined);
  const result = await withPreparedYDocMutation(
    context.resourceId,
    acceptedSuggestionRequestSource(context.ctx?.requestSource),
    (ydoc) =>
      // A conversion locks the Page, then the suggestions it moves onto the
      // new body. Core's decision claims the suggestion before `apply`
      // locks the Page, so the Page and its memberships are locked first
      // here, in the transaction the decision then runs in; the other order
      // deadlocks.
      db.transaction!(async (tx) => {
        const heldMembershipIds = await lockSuggestionPage(
          tx,
          context.resourceId,
        );
        // guard:allow-unscoped — core's decide action asserted edit access to this Page before coordinating.
        const lockedPage = await tx.execute({
          sql: "SELECT agent_text_locked FROM documents WHERE id = ?",
          args: [context.resourceId],
        });
        // A person's switch waits for the Page row `lockSuggestionPage` holds,
        // so this read has the last word.
        assertAgentsMayEditPageText(
          {
            agentTextLocked: Number(lockedPage.rows[0]?.agent_text_locked ?? 0),
          },
          context.ctx as ActionRunContext | undefined,
        );
        return run(
          {
            ydoc,
            sync,
            heldMembershipIds,
            deferPersistence: context.proposalDecision === true,
          } satisfies ContentDecisionCoordination,
          { transaction: tx },
        );
      }),
  );
  publishPersistedAcceptedSuggestion(sync, result);
  return result;
}

/** The edits a Content suggestion can make, on the body or on a tab. */
export const CONTENT_SUGGESTION_OPERATION_KINDS: readonly string[] = [
  "insert_text",
  "delete_text",
  "replace_text",
  "add_text_block",
  "set_inline_mark",
];

function validateOperations(
  operations: SuggestionOperation[],
): SuggestionOperation[] {
  if (operations.length !== 1) {
    throw new Error(
      "Content v1 accepts one independently reviewable edit per suggestion",
    );
  }
  const operation = operations[0]!;
  if (!CONTENT_SUGGESTION_OPERATION_KINDS.includes(operation.kind)) {
    throw new Error(
      `Unsupported Content suggestion operation: ${operation.kind}`,
    );
  }
  if (operation.schemaVersion !== 1 || operation.targetId !== "body") {
    throw new Error(
      "Content suggestions must target the version 1 Page body grammar",
    );
  }
  const before = markdownPayload(operation.before, "before");
  const after = markdownPayload(operation.after, "after");
  if (before.markdown === after.markdown) {
    throw new Error("A suggestion must change the Page body");
  }
  return operations;
}

function documentFromContext(ctx: Record<string, unknown> | undefined) {
  const access = ctx?.suggestionAccess as
    | { resource?: Record<string, unknown> }
    | undefined;
  return access?.resource;
}

function matchesDocumentRevision(
  baseRevision: string,
  document: {
    bodyRevision?: unknown;
    content?: unknown;
    updatedAt?: unknown;
  },
) {
  const canonicalRevision =
    typeof document.bodyRevision === "number" &&
    Number.isSafeInteger(document.bodyRevision) &&
    typeof document.content === "string"
      ? documentRevisionToken(document.bodyRevision, document.content)
      : null;
  return (
    baseRevision === canonicalRevision || baseRevision === document.updatedAt
  );
}

type LockedSuggestionTarget = {
  current: Record<string, unknown>;
  primaryBlocksFields: Awaited<ReturnType<typeof lockPrimaryBlocksFields>>;
  identityTx: ReturnType<typeof drizzleTransactionForExec>;
};

// A proposal decision places every member on the Page in memory, then commits
// the result once: one write, one Page version, one Yjs update.
type DeferredProposalCommit = LockedSuggestionTarget & {
  content: string;
  /** The Page after each earlier member, kept only for Blocks identity. */
  intermediateContents: string[];
  /** Whether a member added or removed a top-level block. */
  blockCountChanged: boolean;
  document: ProseMirrorNode;
  ctx: Record<string, unknown> | undefined;
  orgId: string | null;
  operationId: string;
  now: string;
};

type ContentDecisionCoordination = {
  ydoc: PreparedYDocMutationLease;
  sync: TransactionalChange;
  /** The Page's memberships, locked before the Page. */
  heldMembershipIds?: ReadonlySet<string>;
  deferPersistence?: boolean;
  proposal?: DeferredProposalCommit;
};

export function publishPersistedAcceptedSuggestion(
  sync: TransactionalChange,
  result: unknown,
): void {
  if (
    sync.isPersisted() &&
    ((result as { decision?: { outcome?: string } }).decision?.outcome ===
      "accepted" ||
      (result as { suggestions?: { status?: string }[] }).suggestions?.some(
        (suggestion) => suggestion.status === "accepted",
      ))
  ) {
    sync.publish();
  }
}

export function acceptedSuggestionRequestSource(
  requestSource: unknown,
): "agent" | undefined {
  return requestSource === "agent" ? "agent" : undefined;
}

export function validateSuggestionStructure(
  beforeMarkdown: string,
  afterMarkdown: string,
  refusal: string,
) {
  const after = supportedSuggestionStructure(beforeMarkdown, afterMarkdown);
  if (!after) {
    fail(refusal, {
      statusCode: 422,
      errorCode: "suggestion_structure_unsupported",
    });
  }
  return after;
}

export function drizzleTransactionForExec(transaction: DbExec) {
  return drizzle(
    async (sql, args, method) => {
      const result = await transaction.execute({ sql, args });
      return {
        rows:
          method === "all"
            ? result.rows.map((row) =>
                Array.isArray(row) ? row : Object.values(row),
              )
            : result.rows,
      };
    },
    { schema },
  );
}

async function assertSuggestionBodyTarget(
  transaction: DbExec,
  documentId: string,
) {
  const row = (
    await transaction.execute({
      sql: `SELECT
              EXISTS (SELECT 1 FROM content_databases d WHERE d.document_id = ?) AS is_database,
              EXISTS (SELECT 1 FROM content_database_items i INNER JOIN content_databases d ON d.id = i.database_id WHERE i.document_id = ? AND d.deleted_at IS NULL) AS has_membership`,
      args: [documentId, documentId],
    })
  ).rows[0];
  if (row?.is_database) {
    fail("Collection Pages cannot receive body suggestions.", {
      statusCode: 409,
      errorCode: "suggestion_body_unavailable",
    });
  }
  const memberships = (
    await transaction.execute({
      sql: `SELECT d.document_id AS database_document_id, d.system_role, p.id AS primary_id
            FROM content_database_items i
            INNER JOIN content_databases d ON d.id = i.database_id
            LEFT JOIN document_property_definitions p ON p.id = d.primary_blocks_property_id AND p.database_id = d.id AND p.type = 'blocks'
            WHERE i.document_id = ? AND d.deleted_at IS NULL
            ORDER BY d.id`,
      args: [documentId],
    })
  ).rows;
  const ordinaryMemberships = memberships.filter(
    (membership) => membership.system_role === null,
  );
  const eligibleDocumentIds = ordinaryMemberships
    .filter((membership) => membership.primary_id)
    .map((membership) => String(membership.database_document_id));
  const identityDb = drizzleTransactionForExec(transaction);
  const accessibleIds = await accessibleDocumentIds(
    eligibleDocumentIds,
    undefined,
    identityDb,
    transaction,
  );
  let hasAccessiblePrimary = accessibleIds.size > 0;
  if (!hasAccessiblePrimary && !ordinaryMemberships.length) {
    hasAccessiblePrimary = memberships.some(
      (membership) =>
        membership.system_role === "files" && membership.primary_id,
    );
  }
  if (
    !hasSuggestionBodyTarget({
      hasDatabaseMembership: Boolean(row?.has_membership),
      hasPrimaryBlocksField: hasAccessiblePrimary,
    })
  ) {
    fail(
      "This database item has no primary Blocks field for body suggestions.",
      {
        statusCode: 409,
        errorCode: "suggestion_body_unavailable",
      },
    );
  }
  return memberships
    .filter(
      (membership) =>
        membership.primary_id &&
        ((membership.system_role === null &&
          accessibleIds.has(String(membership.database_document_id))) ||
          (membership.system_role === "files" && !ordinaryMemberships.length)),
    )
    .map((membership) => String(membership.primary_id));
}

const STALE_ACCEPT_MESSAGE =
  "The text around this suggestion changed, so it can't be placed on the current Page. It's still pending: reject it, or suggest the edit again.";
const PARTIAL_UNIT_ACCEPT_MESSAGE =
  "This suggestion is one piece of a bigger edit, so accepting it alone would land only part of that edit. It's still pending: accept the edit's pending pieces together with decide-resource-suggestion-proposal, or reject it. Its pending pieces:";
const CLOSED_UNIT_ACCEPT_MESSAGE =
  "Another piece of this edit was rejected or withdrawn, so accepting this one would land only part of that edit. It's still pending: reject it, or suggest the whole edit again.";
const UNSUPPORTED_ACCEPT_MESSAGE =
  "This suggestion changes a table's rows or cells, a callout's icon, a toggle's title, a column layout, an image, or other content or formatting that suggestions do not support yet, so it cannot be accepted.";
const INLINE_DATABASE_ACCEPT_MESSAGE =
  "Pages containing inline databases cannot accept suggestions yet.";
const UNPLACEABLE_REOPEN_MESSAGE =
  "This accepted suggestion can't be undone without changing other parts of the Page, so it's still accepted. Edit the text back yourself.";
const EDITED_REOPEN_MESSAGE =
  "The words this suggestion changed were just edited, so it wasn't undone. It's still accepted: edit the text back yourself.";
const UNSAVED_LIVE_COPY_MESSAGE =
  "This page may have edits that haven't saved yet, so this suggestion wasn't accepted, to keep them. It's still pending: open the page and accept it there, or reject it and make the edit yourself.";

/** Core turns this into a 409 `suggestion_stale` and keeps it pending. */
export function suggestionStaleError(message: string) {
  const error = new Error(message);
  error.name = "SuggestionStaleError";
  return error;
}

async function refusePartOfUnit(
  tx: DbExec,
  context: SuggestionDecisionContext,
) {
  const { proposalId } = context.suggestion;
  if (context.reopening || !proposalId) return;
  const decided = new Set(context.proposalMemberIds ?? [context.suggestion.id]);
  const pieces = (
    await tx.execute({
      sql: "SELECT id, status, metadata_json FROM agent_review_suggestions WHERE proposal_id = ? ORDER BY created_at, id",
      args: [proposalId],
    })
  ).rows.map((row) => ({
    id: String(row.id),
    status: String(row.status),
    unit: (
      JSON.parse(String(row.metadata_json)) as { reviewUnit?: unknown } | null
    )?.reviewUnit,
  }));
  const units = new Set<unknown>(
    pieces.flatMap(({ id, unit }) =>
      decided.has(id) && typeof unit === "string" ? [unit] : [],
    ),
  );
  const unitPieces = pieces.filter(({ unit }) => units.has(unit));
  const left = unitPieces.filter(
    ({ id, status }) => !decided.has(id) && status !== "accepted",
  );
  if (left.some(({ status }) => status === "stale"))
    fail(STALE_ACCEPT_MESSAGE, {
      statusCode: 409,
      errorCode: "suggestion_stale",
    });
  if (left.some(({ status }) => status !== "pending"))
    fail(CLOSED_UNIT_ACCEPT_MESSAGE, {
      statusCode: 409,
      errorCode: "suggestion_partial_unit",
    });
  if (left.length) {
    const pending = unitPieces
      .filter(({ status }) => status === "pending")
      .map(({ id }) => id);
    fail(`${PARTIAL_UNIT_ACCEPT_MESSAGE} ${pending.join(", ")}.`, {
      statusCode: 409,
      errorCode: "suggestion_partial_unit",
    });
  }
}

function failBeforeStateConflict(): never {
  fail(
    "The suggestion before-state does not match the Page; refresh before saving this suggestion",
    {
      statusCode: 409,
      errorCode: "suggestion_conflict",
    },
  );
}

/**
 * A Page written through its live copy stores its body in canonical form, so
 * an agent can propose against the same body written another way, such as
 * `$60` for the stored `\$60`. That proposal is moved onto the stored text.
 * Any other Page keeps the exact before-state comparison.
 */
async function proposalOnStoredBody(
  transaction: DbExec | undefined,
  documentId: string,
  content: unknown,
  operation: SuggestionOperation,
): Promise<SuggestionOperation> {
  if (!transaction || typeof content !== "string") failBeforeStateConflict();
  const gate = await liveBodyWriterGate(documentId, {
    context: { kind: "transaction", executor: transaction },
  });
  const before = markdownPayload(operation.before, "before").markdown;
  if (gate.writePath !== "live_copy" || canonicalizeNfm(before) !== content)
    failBeforeStateConflict();
  const outcome = rebaselineSuggestions(
    [{ id: "proposal", group: "proposal", operation }],
    before,
    content,
  ).get("proposal");
  if (outcome?.kind === "rebased") return outcome.operation;
  if (outcome?.kind === "blocked" && outcome.reason === "change_vanishes")
    fail("This suggestion changes nothing once written in the Page's form.", {
      statusCode: 422,
      errorCode: "suggestion_no_change",
    });
  if (outcome?.kind === "blocked")
    fail(
      "This suggestion changes content or formatting that suggestions do not support yet once written in the Page's form. Suggest a change to the text instead.",
      {
        statusCode: 422,
        errorCode: "suggestion_structure_unsupported",
      },
    );
  failBeforeStateConflict();
}

/**
 * Whether a person has the Page open in an editor now. Agents don't count.
 * Reads through the decision's transaction: a serverless pool has one
 * connection, and that transaction holds it.
 */
async function openInEditor(tx: DbExec, documentId: string): Promise<boolean> {
  const present = await loadAwarenessRowsWith(tx, documentId);
  return present.some((entry) => entry.clientId !== AGENT_CLIENT_ID);
}

const SAVED_VERSIONS_READ = 50;
const SAVED_CHECKPOINT =
  "(checkpoint_kind IS NULL OR checkpoint_kind <> 'recovery')";
const LIVE_COPY_CHANGED_AT =
  "(SELECT updated_at::timestamptz FROM _collab_docs WHERE doc_id = ?)";

async function liveCopyMatchesSave(
  tx: DbExec,
  documentId: string,
  ownerEmail: string,
  doc: Y.Doc,
  stored: { content: string; document: ProseMirrorNode; updatedAt: string },
): Promise<boolean> {
  const matches = liveCopyComparer(doc, suggestionEditorSchema());
  if (!matches) return false;
  const readsAs = (content: string, page?: ProseMirrorNode) => {
    try {
      return matches(page ?? parseSuggestionMarkdown(content));
    } catch {
      // coercion-ok: a version this schema can't read can't be the live copy.
      return false;
    }
  };
  if (readsAs(stored.content, stored.document)) return true;
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before coordinating.
  const changed = await tx.execute({
    sql: "SELECT EXTRACT(EPOCH FROM updated_at::timestamptz) * 1000 AS changed_at FROM _collab_docs WHERE doc_id = ?",
    args: [documentId],
  });
  const liveChangedAt = Number(changed.rows[0]?.changed_at ?? Number.NaN);
  if (liveChangedAt > Date.parse(stored.updatedAt)) return false;
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before coordinating.
  const { rows } = await tx.execute({
    sql: `SELECT content FROM document_versions
      WHERE owner_email = ? AND document_id = ? AND ${SAVED_CHECKPOINT}
        AND created_at::timestamptz >= COALESCE(
          (SELECT MAX(created_at::timestamptz) FROM document_versions
            WHERE owner_email = ? AND document_id = ? AND ${SAVED_CHECKPOINT}
              AND created_at::timestamptz <= ${LIVE_COPY_CHANGED_AT}),
          ${LIVE_COPY_CHANGED_AT})
      ORDER BY created_at DESC, id DESC LIMIT ?`,
    args: [
      ownerEmail,
      documentId,
      ownerEmail,
      documentId,
      documentId,
      documentId,
      SAVED_VERSIONS_READ,
    ],
  });
  const seen = new Set<string>();
  for (const row of rows) {
    const content = String(row.content ?? "");
    if (seen.has(content)) continue;
    seen.add(content);
    if (readsAs(content)) return true;
  }
  return false;
}

/**
 * Accepting an AI suggestion leaves the comment that asked for it open, so its
 * quote follows the rewritten text instead of losing its highlight. `fieldId`
 * is the tab the text is in, or null for the body. `followedOnto` is the body
 * a live-copy commit already moved the anchors of intact quotes onto; such an
 * anchor no longer describes `before`.
 */
export async function reanchorSourceComment(
  tx: DbExec,
  documentId: string,
  suggestion: ResourceSuggestion,
  before: string,
  after: string,
  now: string,
  fieldId: string | null,
  followedOnto?: string,
) {
  const threadId = suggestion.metadata?.sourceThreadId;
  // Only a request-bound thread was checked against the request on create.
  if (
    typeof threadId !== "string" ||
    typeof suggestion.metadata?.commentAiRequestId !== "string"
  )
    return;
  const root = (
    await withDocumentComments(tx, (db) =>
      readDocumentCommentRows(db, { documentId, threadId }),
    )
  ).find(
    (comment) =>
      comment.parentId === null && (comment.fieldId ?? "") === (fieldId ?? ""),
  );
  if (!root || root.quotedText === null) return;
  const quote = documentCommentQuote(root);
  if (
    followedOnto !== undefined &&
    commentAnchorHoldsOn(quote, commentAnchorText(followedOnto))
  )
    return;
  const next = reanchoredCommentQuote(quote, before, after);
  if (!next) return;
  await withDocumentComments(tx, async (db) => {
    const locked = await readDocumentCommentRows(
      db,
      { documentId, ids: [root.id] },
      "wait",
    );
    await saveDocumentComments(
      db,
      documentId,
      locked.map((comment) => ({
        ...comment,
        ...documentCommentQuoteColumns(next),
        updatedAt: now,
      })),
    );
  });
}

function failLiveCopyRefusal(
  reason: ApplySuggestionRefusalReason,
  reopening: boolean | undefined,
): never {
  if (reopening && reason !== "suggestion_stale")
    fail(UNPLACEABLE_REOPEN_MESSAGE, {
      statusCode: reason === "suggestion_structure_unsupported" ? 422 : 409,
      errorCode: "suggestion_reopen_unavailable",
    });
  switch (reason) {
    case "suggestion_stale":
      throw suggestionStaleError(STALE_ACCEPT_MESSAGE);
    case "suggestion_structure_unsupported":
      fail(UNSUPPORTED_ACCEPT_MESSAGE, { statusCode: 422, errorCode: reason });
    case "suggestion_body_unavailable":
      fail(INLINE_DATABASE_ACCEPT_MESSAGE, {
        statusCode: 409,
        errorCode: reason,
      });
    case "suggestion_unmappable":
      fail(
        "This suggestion can't be placed without changing other parts of the Page, so it was not accepted. It's still pending: reject it, or suggest the edit again.",
        { statusCode: 409, errorCode: reason },
      );
  }
}

function failDecisionMoved(reopening?: boolean): never {
  fail(
    reopening
      ? "The suggestion changed while it was being undone; refresh and try again"
      : "The suggestion changed while it was being accepted; refresh before deciding",
    { statusCode: 409, errorCode: "suggestion_conflict" },
  );
}

/**
 * Accepts one suggestion inside the commit of the live-copy edit that placed
 * it. The body persist has already written the Page. This checks that the
 * decided suggestion is the one the edit placed and that the Page may take it,
 * then re-anchors the comment that asked for it.
 */
async function applyOnLiveCopy(
  context: SuggestionContext,
  coordination: LiveCopyDecision,
) {
  if (coordination.liveCopy === "replaying")
    failDecisionMoved(context.reopening);
  if (coordination.liveCopy === "refused")
    failLiveCopyRefusal(coordination.reason, context.reopening);
  validateOperations(context.operations);
  const step = coordination.steps.get(context.suggestion.id);
  if (
    !step ||
    JSON.stringify(step.operation) !== JSON.stringify(context.operations[0])
  )
    failDecisionMoved(context.reopening);
  const tx = context.transaction as DbExec;
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before applying.
  const current = (
    await tx.execute({
      sql: "SELECT content,body_revision,updated_at,source_mode,source_kind,source_path,trashed_at FROM documents WHERE id = ? FOR UPDATE",
      args: [context.resourceId],
    })
  ).rows[0];
  if (!current) throw new Error("Document not found");
  if (
    current.source_mode ||
    current.source_kind ||
    current.source_path ||
    current.trashed_at
  ) {
    throw new Error("This Page can no longer accept suggestions");
  }
  const sourceLink = await tx.execute({
    sql: "SELECT state FROM document_sync_links WHERE document_id = ? AND state != 'unlinked' LIMIT 1",
    args: [context.resourceId],
  });
  if (sourceLink.rows.length) {
    throw new Error("Externally linked Pages cannot accept suggestions yet");
  }
  await assertSuggestionBodyTarget(tx, context.resourceId);

  const content = String(current.content);
  const { commit } = coordination;
  if (commit && content !== commit.after)
    throw new Error("The Page's body is not the one its live copy committed");
  const before = coordination.text ?? commit?.before ?? content;
  const placed = applyMarkdownSuggestionWithSiblings(
    before,
    step.operation,
    step.acceptedSiblingRanges,
  );
  if (placed === null) {
    if (commit)
      throw new Error(
        "The live copy placed a suggestion its committed body cannot hold",
      );
    throw suggestionStaleError(
      "The Page changed while accepting this suggestion",
    );
  }
  coordination.text = placed;
  coordination.applied.push(context.suggestion.id);

  if (!commit) {
    // The edit changed nothing because the live copy already read as the
    // result, so the Page's body must too.
    if (
      coordination.applied.length === coordination.steps.size &&
      canonicalizeNfm(placed) !== content
    )
      throw suggestionStaleError(
        "The Page changed while accepting this suggestion",
      );
    const bodyRevision = Number(current.body_revision);
    const revision = documentRevisionToken(bodyRevision, content);
    return {
      resourceId: context.resourceId,
      updatedAt: String(current.updated_at),
      revision,
      baseRevision: revision,
      bodyRevision,
    };
  }
  await reanchorSourceComment(
    tx,
    context.resourceId,
    context.suggestion,
    before,
    placed,
    commit.updatedAt,
    null,
    commit.after,
  );
  const revision = documentRevisionToken(commit.bodyRevision, commit.after);
  return {
    resourceId: context.resourceId,
    updatedAt: commit.updatedAt,
    revision,
    baseRevision: revision,
    bodyRevision: commit.bodyRevision,
  };
}

async function readSuggestionTarget(tx: DbExec, documentId: string) {
  const current = (
    await tx.execute({
      sql: "SELECT id,title,content,body_revision,owner_email,org_id,updated_at,source_mode,source_kind,source_path,trashed_at FROM documents WHERE id = ?",
      args: [documentId],
    })
  ).rows[0];
  if (!current) throw new Error("Document not found");
  if (
    current.source_mode ||
    current.source_kind ||
    current.source_path ||
    current.trashed_at
  ) {
    throw new Error("This Page can no longer accept suggestions");
  }
  const sourceLink = await tx.execute({
    sql: "SELECT state FROM document_sync_links WHERE document_id = ? AND state != 'unlinked' LIMIT 1",
    args: [documentId],
  });
  if (sourceLink.rows.length) {
    throw new Error("Externally linked Pages cannot accept suggestions yet");
  }
  return current;
}

async function placeSuggestion(
  tx: DbExec,
  suggestion: ResourceSuggestion,
  operation: SuggestionOperation,
  currentContent: string,
) {
  const nextContent =
    applyMarkdownSuggestionOperation(currentContent, operation) ??
    applyMarkdownSuggestionWithSiblings(
      currentContent,
      operation,
      await acceptedRangesOnSameText(
        tx,
        suggestion,
        markdownPayload(operation.before, "before").markdown,
      ),
    );
  if (nextContent === null) throw suggestionStaleError(STALE_ACCEPT_MESSAGE);
  return nextContent;
}

/**
 * Locks a Page for a legacy accept in Content's row-lock order
 * (`_row-lock-order.ts`): its memberships, then the Page. Returns the
 * memberships it holds, for `lockSuggestionTarget`.
 */
export async function lockSuggestionPage(
  tx: DbExec,
  documentId: string,
): Promise<ReadonlySet<string>> {
  const memberships = await tx.execute({
    sql: "SELECT id FROM content_database_items WHERE document_id = ?",
    args: [documentId],
  });
  const held = await lockExistingDatabaseMemberships(
    drizzleTransactionForExec(tx),
    memberships.rows.map((row) => String(row.id)),
  );
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before coordinating.
  await tx.execute({
    sql: "SELECT id FROM documents WHERE id = ? FOR UPDATE",
    args: [documentId],
  });
  return held;
}

async function lockSuggestionTarget(
  tx: DbExec,
  documentId: string,
  heldMembershipIds: ReadonlySet<string>,
) {
  const eligiblePrimaryIds = await assertSuggestionBodyTarget(tx, documentId);
  const identityTx = drizzleTransactionForExec(tx);
  // guard:allow-unscoped — core's decide action asserted edit access to this Page before applying.
  await tx.execute({
    sql: "SELECT id FROM documents WHERE id = ? FOR UPDATE",
    args: [documentId],
  });
  // Memberships have no document foreign key, so one added since
  // `lockSuggestionPage` isn't held. Never wait for it after locking the
  // Page: other editors lock memberships before the Page.
  const memberships = await tx.execute({
    sql: "SELECT id FROM content_database_items WHERE document_id = ?",
    args: [documentId],
  });
  if (memberships.rows.some((row) => !heldMembershipIds.has(String(row.id)))) {
    fail(
      "The Page was added to a collection during the accept. Try accepting the suggestion again.",
      { statusCode: 409, errorCode: "suggestion_conflict" },
    );
  }
  const primaryBlocksFields = await lockPrimaryBlocksFields(
    identityTx,
    documentId,
    { heldMembershipIds },
  );
  const currentTargets = await tx.execute({
    sql: `SELECT d.system_role, p.id FROM content_database_items i
          INNER JOIN content_databases d ON d.id = i.database_id AND d.deleted_at IS NULL
          LEFT JOIN document_property_definitions p ON p.id = d.primary_blocks_property_id AND p.database_id = d.id AND p.type = 'blocks'
          WHERE i.document_id = ?`,
    args: [documentId],
  });
  const hasOrdinaryMembership = currentTargets.rows.some(
    (row) => row.system_role === null,
  );
  const hasEligibleTarget = currentTargets.rows.some(
    (row) =>
      (row.system_role === null ||
        (row.system_role === "files" && !hasOrdinaryMembership)) &&
      eligiblePrimaryIds.includes(String(row.id)) &&
      primaryBlocksFields.some((field) => field.propertyId === row.id),
  );
  if (
    !hasEligibleTarget &&
    (eligiblePrimaryIds.length > 0 || currentTargets.rows.length > 0)
  ) {
    fail(
      "This database item has no primary Blocks field for body suggestions.",
      {
        statusCode: 409,
        errorCode: "suggestion_body_unavailable",
      },
    );
  }
  return { primaryBlocksFields, identityTx };
}

/** Writes accepted suggestion content as one Page revision and history entry. */
async function commitAcceptedContent(input: {
  tx: DbExec;
  documentId: string;
  target: LockedSuggestionTarget;
  nextContent: string;
  intermediateContents?: readonly string[];
  blockCountChanged?: boolean;
  nextDocument: ProseMirrorNode;
  ydoc: PreparedYDocMutationLease;
  ctx: Record<string, unknown> | undefined;
  orgId: string | null;
  operationId: string;
  operation: "accept-suggestion" | "reopen-suggestion";
  now: string;
  /** Receives the Markdown the live copy now holds. */
  afterWrite: (collabContent: string) => Promise<void>;
}) {
  const { tx, documentId, nextContent, now } = input;
  const { current, primaryBlocksFields, identityTx } = input.target;
  const currentContent = String(current.content);
  const bodyRevision = Number(current.body_revision);
  const nextBodyRevision = bodyRevision + 1;
  const nextRevision = documentRevisionToken(nextBodyRevision, nextContent);
  const intent = {
    writerId: `suggestion:${String(current.owner_email)}`,
    operationId: input.operationId,
    authoredBaseRevision: bodyRevision,
  };
  const planned = mergeDocumentBodyIntents({
    authoredBaseContent: currentContent,
    authoredCandidateContent: nextContent,
    currentContent,
    currentRevision: bodyRevision,
    incoming: intent,
    priorIntents: [],
  });
  if (planned.status !== "resolved") {
    throw new Error(
      "The accepted suggestion cannot preserve document structure",
    );
  }
  const collabContent = liveCopyMarkdown(
    input.ydoc.doc,
    suggestionEditorSchema(),
    { content: nextContent, document: input.nextDocument },
  );
  // A live copy that also holds typing, or hasn't caught up with a save, keeps
  // its older revision, so open editors still bring the two together.
  const collabBodyRevision =
    collabContent === nextContent ? nextBodyRevision : null;
  const applied = await commitCanonicalDocumentBodyMutation({
    write: async () => {
      // The Page may have switched since the gate chose this writer. The
      // decision's transaction is not `getDbExec()`, so the lock reads on `tx`.
      await lockLegacyBodyWrites(identityTx, [documentId], {
        operation: input.operation,
        routed: true,
        content: null,
        exec: tx,
      });
      const updated = await tx.execute({
        sql: "UPDATE documents SET content = ?, body_revision = ?, collab_body_revision = COALESCE(?, collab_body_revision), updated_at = ? WHERE id = ? AND body_revision = ? AND updated_at = ? AND content = ?",
        args: [
          nextContent,
          nextBodyRevision,
          collabBodyRevision,
          now,
          documentId,
          bodyRevision,
          current.updated_at,
          currentContent,
        ],
      });
      return updated.rowsAffected === 1;
    },
    afterWrite: async () => {
      // Callouts can carry private icons, and the body private images; both
      // need their references on this page.
      if (
        currentContent.includes("<callout") ||
        nextContent.includes("<callout") ||
        nextContent.includes(PRIVATE_MEDIA_PATH_PREFIX) ||
        currentContent.includes(`<${ANALYTICS_CHART_TAG}`) ||
        nextContent.includes(`<${ANALYTICS_CHART_TAG}`)
      ) {
        const actorEmail = input.ctx?.userEmail;
        if (typeof actorEmail !== "string" || !actorEmail) {
          throw new Error("Authentication is required to accept a suggestion");
        }
        // Core opens this transaction without `withDbExec`, which the access
        // checks need to stay on it.
        await withDbExec(tx, () =>
          syncPrivateBodyReferences(identityTx, {
            documentId,
            before: currentContent,
            after: nextContent,
            userEmail: actorEmail,
            ownerEmail: String(current.owner_email),
            orgId: current.org_id === null ? null : String(current.org_id),
          }),
        );
      }
      await withDbExec(tx, async () => {
        for (const field of primaryBlocksFields) {
          await persistBlocksFieldIdentity({
            db: identityTx,
            ownerEmail: field.ownerEmail,
            documentId,
            propertyId: field.propertyId,
            previousMarkdown: currentContent,
            markdown: nextContent,
            ...(input.intermediateContents === undefined
              ? {}
              : { intermediateMarkdown: input.intermediateContents }),
            now,
          });
        }
      });
      await recordDocumentHistoryTransition({
        db: identityTx,
        ownerEmail: String(current.owner_email),
        documentId,
        before: { title: String(current.title), content: currentContent },
        after: { title: String(current.title), content: nextContent },
        beforeBodyRevision: bodyRevision,
        afterBodyRevision: nextBodyRevision,
        cause: {
          ctx: input.ctx as ActionRunContext | undefined,
          operation: input.operation,
          origin: "suggestion",
        },
        now,
      });
      await recordDocumentBodyIntent({
        db: identityTx,
        ownerEmail: String(current.owner_email),
        orgId: input.orgId ?? "",
        documentId,
        intent,
        candidateHash: documentContentHash(nextContent),
        committedRevision: nextBodyRevision,
        // Changed blocks are recorded by position. After a proposal member
        // adds or removes a block, the blocks below it move, so the whole
        // decision records none, as that member's own save did. A stale save
        // over them is then kept for review rather than merged into a block
        // that moved.
        changedBlockIndexes: input.blockCountChanged
          ? []
          : planned.changedBlockIndexes,
        canonicalChanged: true,
        now,
      });
      await input.afterWrite(collabContent);
    },
  });
  if (!applied)
    throw suggestionStaleError(
      "The Page changed while accepting this suggestion",
    );
  return {
    resourceId: documentId,
    updatedAt: now,
    revision: nextRevision,
    baseRevision: nextRevision,
    bodyRevision: nextBodyRevision,
  };
}

/**
 * An Ask AI suggestion is bound to the request that made it: the request's
 * own thread, unchanged since the AI read it, and the text that thread is on,
 * the body or one tab. The UI reviews the suggestion in that thread, and
 * accepting it re-anchors the thread's root comment.
 */
export async function assertCommentAiSuggestionBinding(
  transaction: DbExec,
  input: Pick<
    Parameters<SuggestionAdapter["validateProposal"]>[0],
    "resourceId" | "metadata" | "ctx"
  >,
  fieldId: string,
) {
  const commentAiRequestId = input.metadata?.commentAiRequestId;
  const request =
    typeof commentAiRequestId === "string"
      ? (
          await transaction.execute({
            sql: `SELECT id,document_id,thread_id,field_id,requester_email,thread_digest
                  FROM comment_ai_requests
                  WHERE id = ? AND document_id = ? AND requester_email = ? AND intent = 'suggest'
                  FOR UPDATE`,
            args: [
              commentAiRequestId,
              input.resourceId,
              typeof input.ctx?.userEmail === "string"
                ? input.ctx.userEmail
                : "",
            ],
          })
        ).rows[0]
      : undefined;
  if (!request) throw new Error("The bound comment AI request is unavailable");
  if (input.metadata?.sourceThreadId !== String(request.thread_id)) {
    fail("The source thread does not match the comment AI request", {
      statusCode: 409,
      errorCode: "comment_ai_thread_conflict",
    });
  }
  if (String(request.field_id) !== fieldId) {
    fail("The suggestion edits text its comment AI request isn't on", {
      statusCode: 409,
      errorCode: "comment_ai_thread_conflict",
    });
  }
  const comments = await withDocumentComments(transaction, (db) =>
    readDocumentCommentRows(
      db,
      {
        documentId: String(request.document_id),
        threadId: String(request.thread_id),
      },
      "wait",
    ),
  );
  const receiptId = commentIdForIdempotency(
    String(request.requester_email),
    String(request.document_id),
    `comment-ai:${commentAiRequestId}:receipt`,
  );
  if (
    commentThreadDigest(
      comments.filter((comment) => comment.id !== receiptId),
    ) !== request.thread_digest
  ) {
    fail("The comment changed before this suggestion was committed.", {
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
  }
}

export const contentDocumentSuggestionAdapter: SuggestionAdapter = {
  kind: CONTENT_DOCUMENT_SUGGESTION_ADAPTER,
  version: 1,
  async validateProposal(input) {
    if (input.resourceType !== "document") {
      throw new Error("Content suggestions are only available for Pages");
    }
    let document = documentFromContext(input.ctx);
    const transaction = input.ctx?.transaction as DbExec | undefined;
    if (transaction) {
      const row = (
        await transaction.execute({
          sql: "SELECT content,body_revision,updated_at,trashed_at,source_mode,source_kind,source_path FROM documents WHERE id = ?",
          args: [input.resourceId],
        })
      ).rows[0];
      document = row
        ? {
            content: row.content,
            bodyRevision: Number(row.body_revision),
            updatedAt: row.updated_at,
            trashedAt: row.trashed_at,
            sourceMode: row.source_mode,
            sourceKind: row.source_kind,
            sourcePath: row.source_path,
          }
        : undefined;
      if (input.metadata?.commentAiRequestId !== undefined)
        await assertCommentAiSuggestionBinding(transaction, input, "body");
    }
    if (!document) throw new Error("Document access context is unavailable");
    if (document.trashedAt)
      throw new Error("Trashed Pages cannot receive suggestions");
    if (document.sourceMode || document.sourceKind || document.sourcePath) {
      throw new Error("Source-owned Pages cannot receive suggestions");
    }
    if (!matchesDocumentRevision(input.baseRevision, document)) {
      fail("The Page changed; refresh before saving this suggestion", {
        statusCode: 409,
        errorCode: "suggestion_conflict",
      });
    }
    const exclusions = await (transaction ?? getDbExec()).execute({
      sql: "SELECT state FROM document_sync_links WHERE document_id = ? AND state != 'unlinked' LIMIT 1",
      args: [input.resourceId],
    });
    if (exclusions.rows.length) {
      throw new Error("Externally linked Pages cannot receive suggestions yet");
    }
    await assertSuggestionBodyTarget(
      transaction ?? getDbExec(),
      input.resourceId,
    );
    let operations = validateOperations(input.operations);
    if (
      document.content !==
      markdownPayload(operations[0]!.before, "before").markdown
    ) {
      operations = [
        await proposalOnStoredBody(
          transaction,
          input.resourceId,
          document.content,
          operations[0]!,
        ),
      ];
    }
    const before = markdownPayload(operations[0]!.before, "before");
    const after = markdownPayload(operations[0]!.after, "after");
    if (before.markdown.includes("<InlineDatabase")) {
      fail("Pages with inline databases cannot receive suggestions yet.", {
        statusCode: 409,
        errorCode: "suggestion_body_unavailable",
      });
    }
    validateSuggestionStructure(
      before.markdown,
      after.markdown,
      "Suggestions can change text inside tables, callouts, toggles, and columns, but not a table's rows or cells, a callout's icon, a toggle's title, the columns themselves, images, or other content or formatting they do not support yet. Suggest a change to the text instead.",
    );
    assertInteractiveHtmlBlocks(
      input.ctx as ActionRunContext | undefined,
      before.markdown,
      after.markdown,
    );
    return operations;
  },
  async coordinateDecision(context, run) {
    // Accepting writes the text, so a page locked against agents needs a
    // person to do it. Core only coordinates accepts.
    const [lockState] = await getDb()
      .select({ agentTextLocked: schema.documents.agentTextLocked })
      .from(schema.documents)
      .where(eq(schema.documents.id, context.resourceId));
    assertAgentsMayEditPageText(
      lockState,
      context.ctx as ActionRunContext | undefined,
    );
    const runWholeUnits: typeof run = async (coordination, options) => {
      await refusePartOfUnit(
        (options?.transaction ?? getDbExec()) as DbExec,
        context,
      );
      return run(coordination, options);
    };
    // A Page can change writers between reading the gate and writing; the
    // writer then refuses, and the gate is read again to choose the writer.
    for (let attempt = 1; ; attempt += 1) {
      try {
        const page = await liveCopyPage(context.resourceId);
        return page
          ? await acceptOnLiveCopy(
              context,
              runWholeUnits,
              page,
              acceptedSuggestionRequestSource(context.ctx?.requestSource),
            )
          : await acceptOnLegacyWriter(context, runWholeUnits);
      } catch (error) {
        const refusal = writerRefusal(context.resourceId, error);
        if (refusal === undefined) throw error;
        if (attempt === ACCEPT_WRITER_ATTEMPTS) throw refusal;
      }
    }
  },
  async finalizeProposalDecision(context) {
    // The live-copy edit's commit has written the body already.
    if (isLiveCopyDecision(context.coordination)) return;
    const coordination = context.coordination as
      | ContentDecisionCoordination
      | undefined;
    const proposal = coordination?.proposal;
    if (!coordination?.deferPersistence || !proposal) {
      throw new Error("Content proposal decision coordination is incomplete");
    }
    const tx = context.transaction as DbExec;
    await commitAcceptedContent({
      tx,
      documentId: context.resourceId,
      target: proposal,
      nextContent: withListNumbersInOrder(proposal.content),
      intermediateContents: proposal.intermediateContents,
      blockCountChanged: proposal.blockCountChanged,
      nextDocument: proposal.document,
      ydoc: coordination.ydoc,
      ctx: proposal.ctx,
      orgId: proposal.orgId,
      operationId: proposal.operationId,
      operation: "accept-suggestion",
      now: proposal.now,
      afterWrite: async (collabContent) => {
        await coordination.ydoc.persist(tx, collabContent);
        await coordination.sync.persist(tx);
      },
    });
  },
  async apply(context) {
    if (isLiveCopyDecision(context.coordination))
      return applyOnLiveCopy(context, context.coordination);
    const operations = validateOperations(context.operations);
    const operation = operations[0]!;
    const tx = context.transaction as DbExec;
    const coordination = context.coordination as
      | ContentDecisionCoordination
      | undefined;
    if (!coordination) {
      throw new Error("Content suggestion decision coordination is missing");
    }
    // Later proposal members land on the Page the earlier ones left, which
    // this transaction already read and locked.
    const placed = coordination.proposal;
    const current =
      placed?.current ?? (await readSuggestionTarget(tx, context.resourceId));
    const currentContent = placed?.content ?? String(current.content);
    const nextContent = await placeSuggestion(
      tx,
      context.suggestion,
      operation,
      currentContent,
    );
    const nextDocument = validateSuggestionStructure(
      currentContent,
      nextContent,
      UNSUPPORTED_ACCEPT_MESSAGE,
    );
    if (currentContent.includes("<InlineDatabase")) {
      fail(INLINE_DATABASE_ACCEPT_MESSAGE, {
        statusCode: 409,
        errorCode: "suggestion_body_unavailable",
      });
    }
    const target = placed ?? {
      current,
      ...(await lockSuggestionTarget(
        tx,
        context.resourceId,
        coordination.heldMembershipIds ?? new Set(),
      )),
    };
    const now = placed?.now ?? new Date().toISOString();
    const currentDocument =
      placed?.document ?? parseSuggestionMarkdown(currentContent);
    // Each accepted edit reaches the live copy where the reviewer saw it.
    if (
      !writeAcceptedSuggestion(
        coordination.ydoc.doc,
        suggestionEditorSchema(),
        {
          before: currentDocument,
          after: nextDocument,
          placement: context.placement,
        },
      )
    ) {
      // A click that says where the words were comes from an open editor.
      if (
        parseSuggestionPlacement(context.placement) !== null ||
        (await openInEditor(tx, context.resourceId))
      ) {
        if (context.reopening)
          throw suggestionStaleError(EDITED_REOPEN_MESSAGE);
        fail(
          "The words this suggestion changes were just edited, so it wasn't accepted. It's still pending: try again in a moment, or reject it and make the edit yourself.",
          { statusCode: 409, errorCode: "suggestion_conflict" },
        );
      }
      if (
        !(await liveCopyMatchesSave(
          tx,
          context.resourceId,
          String(current.owner_email),
          coordination.ydoc.doc,
          {
            content: currentContent,
            document: currentDocument,
            updatedAt: String(current.updated_at),
          },
        ))
      ) {
        if (context.reopening)
          throw suggestionStaleError(EDITED_REOPEN_MESSAGE);
        fail(UNSAVED_LIVE_COPY_MESSAGE, {
          statusCode: 409,
          errorCode: "suggestion_conflict",
        });
      }
      replaceLiveCopy(
        coordination.ydoc.doc,
        suggestionEditorSchema(),
        nextDocument,
      );
    }
    if (coordination.deferPersistence) {
      await reanchorSourceComment(
        tx,
        context.resourceId,
        context.suggestion,
        currentContent,
        nextContent,
        now,
        null,
      );
      const intermediateContents = placed?.intermediateContents ?? [];
      // Blocks IDs are matched edit by edit, as when each edit was saved.
      // Matching only the first and last Page can swap blocks whose text
      // one edit hands to another.
      if (placed && target.primaryBlocksFields.length)
        intermediateContents.push(currentContent);
      const blockCountChanged =
        placed?.blockCountChanged === true ||
        nextDocument.childCount !== currentDocument.childCount;
      coordination.proposal = {
        ...target,
        content: nextContent,
        intermediateContents,
        blockCountChanged,
        document: nextDocument,
        ctx: placed?.ctx ?? context.ctx,
        orgId: placed?.orgId ?? context.suggestion.orgId ?? null,
        operationId:
          placed?.operationId ??
          suggestionWriteIntentId(context.suggestion, context.reopening),
        now,
      };
      return { resourceId: context.resourceId };
    }
    const storedContent = withListNumbersInOrder(nextContent);
    return commitAcceptedContent({
      tx,
      documentId: context.resourceId,
      target,
      nextContent: storedContent,
      nextDocument,
      ydoc: coordination.ydoc,
      ctx: context.ctx,
      orgId: context.suggestion.orgId ?? null,
      operationId: suggestionWriteIntentId(
        context.suggestion,
        context.reopening,
      ),
      operation: context.reopening ? "reopen-suggestion" : "accept-suggestion",
      now,
      afterWrite: async (collabContent) => {
        await reanchorSourceComment(
          tx,
          context.resourceId,
          context.suggestion,
          currentContent,
          storedContent,
          now,
          null,
        );
        await coordination.ydoc.persist(tx, collabContent);
        await coordination.sync.persist(tx);
      },
    });
  },
  reopenOperations({ suggestion }) {
    const operation = validateOperations(suggestion.operations).pop();
    const reopening = operation
      ? reopenMarkdownSuggestionOperation(operation)
      : null;
    return reopening ? [reopening] : null;
  },
  describeOperation(operation) {
    return operation.kind.split("_").join(" ");
  },
  buildUrl(resourceId, suggestionId) {
    return contentSuggestionPath(resourceId, suggestionId);
  },
};
