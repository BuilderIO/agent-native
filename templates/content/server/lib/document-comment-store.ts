import { fail } from "@agent-native/core/action";
import { type DbExec, withDbExec } from "@agent-native/core/db";
import {
  mirrorReviewComments,
  ReviewCommentResourceConflictError,
} from "@agent-native/core/review";
import { and, asc, eq, inArray } from "drizzle-orm";

import { serializeStoredCommentImages } from "../../shared/comment-images.js";
import { serializeStoredCommentMentions } from "../../shared/comment-mentions.js";
import type { CommentQuoteAnchor } from "../../shared/comment-reanchor.js";
import { drizzleOverExec } from "../db/exec.js";
import { getDb, schema } from "../db/index.js";
import {
  deleteMirroredDocumentComments,
  documentCommentCopy,
  documentReviewResource,
  type DocumentCommentRow,
  prepareDocumentCommentMirror,
} from "./document-comment-mirror.js";
import {
  documentCommentFromReview,
  liveDocumentComments,
  reviewCommentReactions,
  reviewComments,
} from "./document-comments.js";
import { firstRow } from "./first-row.js";

export type { DocumentCommentRow };

type Database = ReturnType<typeof getDb>;
export type DocumentCommentReader = Pick<Database, "select">;
export type DocumentCommentWriter = Pick<
  Database,
  "select" | "insert" | "delete"
>;

export interface DocumentCommentSelection {
  documentId: string;
  ids?: readonly string[];
  threadId?: string;
  pageOwner?: string;
}

const LOCK_CONFIG = { wait: {}, nowait: { noWait: true } } as const;

export type DocumentCommentLock = keyof typeof LOCK_CONFIG;

export type NewDocumentComment = Pick<
  DocumentCommentRow,
  "id" | "documentId" | "threadId" | "parentId" | "content" | "authorEmail"
> &
  Partial<DocumentCommentRow>;

function commentRow(
  review: typeof reviewComments.$inferSelect,
): DocumentCommentRow {
  const { mentions, attachments, resolved, ...comment } =
    documentCommentFromReview(review);
  return {
    ...comment,
    mentionsJson: serializeStoredCommentMentions(mentions),
    attachmentsJson: serializeStoredCommentImages(attachments),
    resolved: resolved ? 1 : 0,
  };
}

function newCommentRow(comment: NewDocumentComment): DocumentCommentRow {
  const now = new Date().toISOString();
  return {
    quotedText: null,
    anchorPrefix: null,
    anchorSuffix: null,
    anchorStartOffset: null,
    propertyId: null,
    propertyName: null,
    propertyValue: null,
    fieldId: null,
    fieldName: null,
    blockId: null,
    blockType: null,
    mentionsJson: null,
    attachmentsJson: null,
    authorName: null,
    submissionSource: null,
    submissionRunId: null,
    submissionThreadId: null,
    actorKind: null,
    authorModel: null,
    authorEffort: null,
    authorClient: null,
    resolved: 0,
    createdAt: now,
    updatedAt: now,
    notionCommentId: null,
    notionDiscussionId: null,
    ...comment,
  };
}

export function prepareDocumentComments(): Promise<void> {
  return prepareDocumentCommentMirror();
}

export async function readDocumentCommentRows(
  db: DocumentCommentReader,
  selection: DocumentCommentSelection,
  lock?: DocumentCommentLock,
): Promise<DocumentCommentRow[]> {
  const { documentId, ids, threadId, pageOwner } = selection;
  // guard:allow-unscoped — the caller checks access to the Page, which its comments follow, before it shows or changes one.
  const query = db
    .select()
    .from(reviewComments)
    .where(
      and(
        liveDocumentComments(pageOwner),
        eq(reviewComments.resourceId, documentId),
        ids && inArray(reviewComments.id, [...ids]),
        threadId === undefined
          ? undefined
          : eq(reviewComments.threadId, threadId),
      ),
    )
    .orderBy(asc(reviewComments.createdAt), asc(reviewComments.id));
  const rows = await (lock ? query.for("update", LOCK_CONFIG[lock]) : query);
  return rows.map(commentRow);
}

export async function findDocumentComment(
  db: DocumentCommentReader,
  id: string,
): Promise<DocumentCommentRow | undefined> {
  // guard:allow-unscoped — the caller checks access to the Page this comment turns out to be on.
  const row = firstRow(
    await db
      .select()
      .from(reviewComments)
      .where(and(liveDocumentComments(), eq(reviewComments.id, id)))
      .limit(1),
  );
  return row && commentRow(row);
}

function commentReactions(
  db: DocumentCommentReader,
  commentIds: readonly string[],
) {
  return db
    .select()
    .from(reviewCommentReactions)
    .where(inArray(reviewCommentReactions.commentId, [...commentIds]));
}

async function isDeletedComment(
  tx: DocumentCommentReader,
  { id, documentId }: NewDocumentComment,
): Promise<boolean> {
  const rows = await tx
    .select({ deletedAt: reviewComments.deletedAt })
    .from(reviewComments)
    .where(
      and(eq(reviewComments.id, id), eq(reviewComments.resourceId, documentId)),
    )
    .for("update");
  return rows.some(({ deletedAt }) => deletedAt !== null);
}

export async function addDocumentComment(
  tx: DocumentCommentWriter,
  comment: NewDocumentComment,
): Promise<boolean> {
  const resource = await documentReviewResource(tx, comment.documentId);
  if (!resource)
    fail("This Page no longer exists", {
      statusCode: 404,
      errorCode: "not_found",
    });
  const row = newCommentRow(comment);
  const copies = [documentCommentCopy(row, [])];
  try {
    const { written } = await mirrorReviewComments(resource, copies, {
      onlyMissing: true,
    });
    if (!written) {
      if (!(await isDeletedComment(tx, row))) return false;
      await mirrorReviewComments(resource, copies);
    }
  } catch (error) {
    if (error instanceof ReviewCommentResourceConflictError) return false;
    throw error;
  }
  return true;
}

export async function saveDocumentComments(
  tx: DocumentCommentWriter,
  documentId: string,
  comments: readonly DocumentCommentRow[],
): Promise<void> {
  if (!comments.length) return;
  const resource = await documentReviewResource(tx, documentId);
  if (!resource) return;
  const reactions = await commentReactions(
    tx,
    comments.map(({ id }) => id),
  );
  await mirrorReviewComments(
    resource,
    comments.map((comment) => documentCommentCopy(comment, reactions)),
  );
}

export async function deleteDocumentComments(
  tx: DocumentCommentWriter,
  documentId: string,
  ids: readonly string[],
  deletedBy?: string | null,
): Promise<void> {
  if (!ids.length) return;
  await tx
    .delete(schema.documentComments)
    .where(
      and(
        eq(schema.documentComments.documentId, documentId),
        inArray(schema.documentComments.id, [...ids]),
      ),
    );
  await tx
    .delete(schema.documentCommentReactions)
    .where(
      and(
        eq(schema.documentCommentReactions.documentId, documentId),
        inArray(schema.documentCommentReactions.commentId, [...ids]),
      ),
    );
  await deleteMirroredDocumentComments(documentId, ids, deletedBy);
}

export async function setDocumentCommentReaction(
  tx: DocumentCommentWriter,
  comment: DocumentCommentRow,
  {
    actorEmail,
    reaction,
    active,
  }: { actorEmail: string; reaction: string; active: boolean },
): Promise<void> {
  const commentId = comment.id;
  const resource = await documentReviewResource(tx, comment.documentId);
  if (!resource) return;
  const reactions = await commentReactions(tx, [commentId]);
  const theirs = reactions.find(
    (made) => made.actorEmail === actorEmail && made.reaction === reaction,
  );
  const createdAt = theirs?.createdAt ?? new Date().toISOString();
  await mirrorReviewComments(resource, [
    documentCommentCopy(comment, [
      ...reactions.filter((made) => made !== theirs),
      ...(active ? [{ commentId, actorEmail, reaction, createdAt }] : []),
    ]),
  ]);
}

export function documentCommentQuote(
  comment: Pick<
    DocumentCommentRow,
    "quotedText" | "anchorPrefix" | "anchorSuffix" | "anchorStartOffset"
  >,
): CommentQuoteAnchor {
  return {
    quotedText: comment.quotedText ?? "",
    prefix: comment.anchorPrefix,
    suffix: comment.anchorSuffix,
    startOffset: comment.anchorStartOffset,
  };
}

export function documentCommentQuoteColumns(quote: CommentQuoteAnchor) {
  return {
    quotedText: quote.quotedText,
    anchorPrefix: quote.prefix,
    anchorSuffix: quote.suffix,
    anchorStartOffset: quote.startOffset,
  };
}

export function withDocumentComments<T>(
  tx: DbExec,
  run: (db: Database) => Promise<T>,
): Promise<T> {
  return withDbExec(tx, () => run(drizzleOverExec(tx)));
}
