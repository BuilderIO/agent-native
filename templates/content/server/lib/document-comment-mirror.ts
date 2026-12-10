import { type DbExec, withDbExec } from "@agent-native/core/db";
import {
  compareMirroredReviewComments,
  deleteMirroredReviewComments,
  ensureReviewTables,
  mirrorReviewComments,
  moveMirroredReviewAnchors,
  type ReviewCommentCopy,
  type ReviewMirrorDifference,
  type ReviewMirrorResource,
} from "@agent-native/core/review";
import { and, asc, eq, inArray } from "drizzle-orm";

import { readStoredCommentImages } from "../../shared/comment-images.js";
import {
  commentMentionKey,
  readStoredCommentMentions,
} from "../../shared/comment-mentions.js";
import type { CommentQuoteAnchor } from "../../shared/comment-reanchor.js";
import { drizzleOverExec } from "../db/exec.js";
import { getDb, schema } from "../db/index.js";
import { firstRow } from "./first-row.js";

/**
 * The type the review kit keeps Page comments under. It isn't `document`,
 * which the kit's own comment actions serve to anyone who can read the Page,
 * and it stays unregistered while Content still reads its own table, so no
 * kit action can reach these copies.
 */
export const DOCUMENT_COMMENTS_REVIEW_RESOURCE = "document-comments";

const QUOTE_ANCHOR = "quote";
const BLOCK_ANCHOR = "block";
const PROPERTY_ANCHOR = "property";

type CommentRow = typeof schema.documentComments.$inferSelect;
type ReactionRow = Pick<
  typeof schema.documentCommentReactions.$inferSelect,
  "commentId" | "actorEmail" | "reaction"
>;
type CommentReader = Pick<ReturnType<typeof getDb>, "select">;

/** Which of a Page's comments a write changed. */
export type ChangedComments =
  | { ids: readonly string[] }
  | { threadId: string }
  | "all";

/** Call before opening the transaction the comments are written in. */
export function prepareDocumentCommentMirror(): Promise<void> {
  return ensureReviewTables();
}

function quoteAnchor(quote: CommentQuoteAnchor) {
  return {
    quotedText: quote.quotedText,
    prefix: quote.prefix,
    suffix: quote.suffix,
    startOffset: quote.startOffset,
  };
}

function commentAnchor(
  row: CommentRow,
): Pick<ReviewCommentCopy, "anchor" | "anchorKind" | "anchorVersion"> {
  if (row.propertyId) {
    return {
      anchor: {
        propertyId: row.propertyId,
        propertyName: row.propertyName,
        propertyValue: row.propertyValue,
      },
      anchorKind: PROPERTY_ANCHOR,
      anchorVersion: 1,
    };
  }
  if (row.blockId) {
    return {
      anchor: { blockId: row.blockId, blockType: row.blockType },
      anchorKind: BLOCK_ANCHOR,
      anchorVersion: 1,
    };
  }
  if (row.quotedText) {
    return {
      anchor: quoteAnchor({
        quotedText: row.quotedText,
        prefix: row.anchorPrefix,
        suffix: row.anchorSuffix,
        startOffset: row.anchorStartOffset,
      }),
      anchorKind: QUOTE_ANCHOR,
      anchorVersion: 1,
    };
  }
  return {};
}

function commentMetadata(row: CommentRow): Record<string, unknown> {
  const mentions = readStoredCommentMentions(row.mentionsJson);
  const attachments = readStoredCommentImages(row.attachmentsJson);
  const metadata = {
    fieldName: row.fieldName,
    submissionSource: row.submissionSource,
    submissionRunId: row.submissionRunId,
    submissionThreadId: row.submissionThreadId,
    authorModel: row.authorModel,
    authorEffort: row.authorEffort,
    authorClient: row.authorClient,
    notionCommentId: row.notionCommentId,
    notionDiscussionId: row.notionDiscussionId,
    attachments: attachments.length ? attachments : null,
    // The kit's mentions hold a name and an ID; an agent's model, engine and
    // thread don't fit in them.
    mentions: mentions.some(({ kind }) => kind === "agent") ? mentions : null,
  };
  return Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== null),
  );
}

export function documentCommentCopy(
  row: CommentRow,
  reactions: readonly ReactionRow[],
): ReviewCommentCopy {
  return {
    id: row.id,
    threadId: row.threadId,
    parentCommentId: row.parentId,
    surfaceId: row.fieldId,
    ...commentAnchor(row),
    body: row.content,
    authorEmail: row.authorEmail,
    authorName: row.authorName,
    createdBy: row.actorKind === "agent" ? "agent" : "human",
    // Left empty, the kit would put the comment in its agent queue.
    resolutionTarget: "human",
    mentions: readStoredCommentMentions(row.mentionsJson).map((mention) =>
      mention.kind === "person"
        ? { label: mention.name, email: mention.email }
        : { label: mention.name, id: commentMentionKey(mention) },
    ),
    resolved: Boolean(row.resolved),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    metadata: commentMetadata(row),
    reactions: reactions
      .filter(({ commentId }) => commentId === row.id)
      .map(({ actorEmail, reaction }) => ({ actorEmail, reaction })),
  };
}

async function reviewResource(
  db: CommentReader,
  documentId: string,
): Promise<ReviewMirrorResource | null> {
  // guard:allow-unscoped — the caller checked access to write this Page's comments; only its sharing is read.
  const document = firstRow(
    await db
      .select({
        ownerEmail: schema.documents.ownerEmail,
        orgId: schema.documents.orgId,
        visibility: schema.documents.visibility,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId))
      .limit(1),
  );
  return document
    ? {
        resourceType: DOCUMENT_COMMENTS_REVIEW_RESOURCE,
        resourceId: documentId,
        ...document,
      }
    : null;
}

function changedCommentsWhere(documentId: string, changed: ChangedComments) {
  const onPage = eq(schema.documentComments.documentId, documentId);
  if (changed === "all") return onPage;
  return and(
    onPage,
    "threadId" in changed
      ? eq(schema.documentComments.threadId, changed.threadId)
      : inArray(schema.documentComments.id, [...changed.ids]),
  );
}

async function withReactions(
  db: CommentReader,
  rows: readonly CommentRow[],
): Promise<ReviewCommentCopy[]> {
  if (!rows.length) return [];
  const reactions = await db
    .select({
      commentId: schema.documentCommentReactions.commentId,
      actorEmail: schema.documentCommentReactions.actorEmail,
      reaction: schema.documentCommentReactions.reaction,
    })
    .from(schema.documentCommentReactions)
    .where(
      inArray(
        schema.documentCommentReactions.commentId,
        rows.map(({ id }) => id),
      ),
    );
  return rows.map((row) => documentCommentCopy(row, reactions));
}

/**
 * Copies the Page's changed comments to the review kit. Run it last in the
 * transaction that changed them, which holds their rows: a comment another
 * transaction is changing is copied by that one.
 */
export async function mirrorDocumentComments(
  db: CommentReader,
  documentId: string,
  changed: ChangedComments,
): Promise<void> {
  const rows = await db
    .select()
    .from(schema.documentComments)
    .where(changedCommentsWhere(documentId, changed))
    .orderBy(asc(schema.documentComments.id));
  if (!rows.length) return;
  const resource = await reviewResource(db, documentId);
  if (!resource) return;
  await mirrorReviewComments(resource, await withReactions(db, rows));
}

/** `mirrorDocumentComments` in a transaction core opened. */
export function mirrorDocumentCommentsIn(
  tx: DbExec,
  documentId: string,
  changed: ChangedComments,
): Promise<void> {
  return withDbExec(tx, () =>
    mirrorDocumentComments(drizzleOverExec(tx), documentId, changed),
  );
}

/**
 * Moves the copies' quotes with the comments', in the transaction that saves
 * the Page's body, so it's one statement.
 */
export async function moveMirroredDocumentCommentQuotes(
  tx: DbExec,
  documentId: string,
  moves: ReadonlyArray<{ id: string; to: CommentQuoteAnchor }>,
): Promise<void> {
  if (!moves.length) return;
  await withDbExec(tx, () =>
    moveMirroredReviewAnchors(
      {
        resourceType: DOCUMENT_COMMENTS_REVIEW_RESOURCE,
        resourceId: documentId,
      },
      moves.map(({ id, to }) => ({ id, anchor: quoteAnchor(to) })),
    ),
  );
}

/** Deletes the copies of comments the enclosing transaction deleted. */
export async function deleteMirroredDocumentComments(
  documentId: string,
  ids: readonly string[] | "all",
  deletedBy?: string | null,
): Promise<void> {
  await deleteMirroredReviewComments(
    { resourceType: DOCUMENT_COMMENTS_REVIEW_RESOURCE, resourceId: documentId },
    ids,
    deletedBy,
  );
}

export interface CopiedDocumentComments {
  comments: number;
  differences: ReviewMirrorDifference[];
}

/**
 * Makes the kit's copy of one Page's comments match Content's, and compares
 * the two. A comment someone is changing fails it rather than waiting, so it
 * can't deadlock with them: run it again later.
 */
export async function copyDocumentComments(
  documentId: string,
): Promise<CopiedDocumentComments> {
  await prepareDocumentCommentMirror();
  return getDb().transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(schema.documentComments)
      .where(changedCommentsWhere(documentId, "all"))
      .orderBy(asc(schema.documentComments.id))
      .for("update", { noWait: true });
    const resource = await reviewResource(tx, documentId);
    if (!resource) {
      await deleteMirroredDocumentComments(documentId, "all");
      return { comments: 0, differences: [] };
    }
    const copies = await withReactions(tx, rows);
    await mirrorReviewComments(resource, copies);
    const { differences } = await compareMirroredReviewComments(
      resource,
      copies,
    );
    const extra = differences
      .filter(({ problem }) => problem === "extra")
      .map(({ id }) => id);
    if (!extra.length) return { comments: rows.length, differences };
    // A comment added since the rows were read has its copy already, so only
    // the ones still missing from Content's table are stale.
    const added = new Set(
      (
        await tx
          .select({ id: schema.documentComments.id })
          .from(schema.documentComments)
          .where(changedCommentsWhere(documentId, { ids: extra }))
      ).map(({ id }) => id),
    );
    await deleteMirroredDocumentComments(
      documentId,
      extra.filter((id) => !added.has(id)),
    );
    return {
      comments: rows.length,
      differences: differences.filter(({ problem }) => problem !== "extra"),
    };
  });
}
