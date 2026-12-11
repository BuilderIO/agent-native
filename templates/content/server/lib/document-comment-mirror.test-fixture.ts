import { getDbExec } from "@agent-native/core/db";
import {
  compareMirroredReviewComments,
  mirrorReviewComments,
} from "@agent-native/core/review";
import { asc, eq, inArray } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  documentCommentCopy,
  DOCUMENT_COMMENTS_REVIEW_RESOURCE,
  documentReviewResource,
  type DocumentCommentRow,
} from "./document-comment-mirror.js";
import { findDocumentComment } from "./document-comment-store.js";
import {
  liveDocumentComments,
  reviewCommentReactions,
  reviewComments,
} from "./document-comments.js";
import { firstRow } from "./first-row.js";

type NewComment = typeof schema.documentComments.$inferInsert;

export async function copyDocumentComments(documentId: string) {
  const db = getDb();
  const resource = await documentReviewResource(db, documentId);
  if (!resource) return;
  const rows = await db
    .select()
    .from(schema.documentComments)
    .where(eq(schema.documentComments.documentId, documentId));
  if (!rows.length) return;
  const reactions = await db
    .select()
    .from(schema.documentCommentReactions)
    .where(
      inArray(
        schema.documentCommentReactions.commentId,
        rows.map(({ id }) => id),
      ),
    );
  await mirrorReviewComments(
    resource,
    rows.map((row) => documentCommentCopy(row, reactions)),
  );
}

export async function seedDocumentComments(...comments: NewComment[]) {
  await getDb().insert(schema.documentComments).values(comments);
  for (const documentId of new Set(comments.map((row) => row.documentId)))
    await copyDocumentComments(documentId);
}

export async function changeDocumentComment(
  id: string,
  values: Partial<DocumentCommentRow>,
) {
  const db = getDb();
  await db
    .update(schema.documentComments)
    .set(values)
    .where(eq(schema.documentComments.id, id));
  const comment = await storedComment(id);
  if (!comment) return;
  const resource = await documentReviewResource(db, comment.documentId);
  if (!resource) return;
  const reactions = await db
    .select()
    .from(reviewCommentReactions)
    .where(eq(reviewCommentReactions.commentId, id));
  await mirrorReviewComments(resource, [
    documentCommentCopy({ ...comment, ...values }, reactions),
  ]);
}

export async function commentCopyDifferences(documentId: string) {
  const db = getDb();
  const document = firstRow(
    await db
      .select({
        ownerEmail: schema.documents.ownerEmail,
        orgId: schema.documents.orgId,
        visibility: schema.documents.visibility,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId)),
  );
  const rows = await db
    .select()
    .from(schema.documentComments)
    .where(eq(schema.documentComments.documentId, documentId));
  const reactions = await db
    .select()
    .from(schema.documentCommentReactions)
    .where(eq(schema.documentCommentReactions.documentId, documentId));
  const { differences } = await compareMirroredReviewComments(
    {
      resourceType: DOCUMENT_COMMENTS_REVIEW_RESOURCE,
      resourceId: documentId,
      ...document,
    },
    rows.map((row) => documentCommentCopy(row, reactions)),
  );
  return differences;
}

export async function kitComment(id: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT * FROM agent_review_comments WHERE id = ?",
    args: [id],
  });
  return rows[0] as Record<string, unknown> | undefined;
}

export function storedComment(id: string) {
  return findDocumentComment(getDb(), id);
}

export async function storedComments(
  where: (comment: DocumentCommentRow) => boolean = () => true,
) {
  const live = await getDb()
    .select({ id: reviewComments.id })
    .from(reviewComments)
    .where(liveDocumentComments())
    .orderBy(asc(reviewComments.createdAt), asc(reviewComments.id));
  const comments: DocumentCommentRow[] = [];
  for (const { id } of live) {
    const comment = await storedComment(id);
    if (comment && where(comment)) comments.push(comment);
  }
  return comments;
}

export async function storedReactions(commentId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT actor_email, reaction FROM agent_review_comment_reactions WHERE comment_id = ? ORDER BY actor_email, reaction",
    args: [commentId],
  });
  return rows;
}

export async function clearComments() {
  const db = getDb();
  await db.delete(schema.documentCommentReactions);
  await db.delete(schema.documentComments);
  await db.delete(reviewCommentReactions);
  await db.delete(reviewComments);
}
