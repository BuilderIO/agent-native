import { createHash } from "node:crypto";

import { fail } from "@agent-native/core/action";
import { type DbExec, withDbExec } from "@agent-native/core/db";
import {
  mirrorReviewComments,
  ReviewCommentResourceConflictError,
} from "@agent-native/core/review";
import {
  and,
  asc,
  eq,
  getTableColumns,
  inArray,
  notExists,
  sql,
} from "drizzle-orm";

import { serializeStoredCommentImages } from "../../shared/comment-images.js";
import { serializeStoredCommentMentions } from "../../shared/comment-mentions.js";
import type { CommentQuoteAnchor } from "../../shared/comment-reanchor.js";
import { drizzleOverExec } from "../db/exec.js";
import { getDb, schema } from "../db/index.js";
import {
  deleteMirroredDocumentComments,
  documentCommentCopies,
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

function uncopiedComments(db: DocumentCommentReader, documentId: string) {
  // guard:allow-unscoped — copies a Page's comments as they are, for nobody to see; its resource says who may.
  return db
    .select()
    .from(schema.documentComments)
    .where(
      and(
        eq(schema.documentComments.documentId, documentId),
        notExists(
          db
            .select({ found: sql`1` })
            .from(reviewComments)
            .where(eq(reviewComments.id, schema.documentComments.id)),
        ),
      ),
    )
    .orderBy(asc(schema.documentComments.id));
}

export async function prepareDocumentComments(
  documentId: string,
): Promise<void> {
  await prepareDocumentCommentMirror();
  const db = getDb();
  if (!(await uncopiedComments(db, documentId).limit(1)).length) return;
  await db.transaction(async (tx) => {
    const rows = await uncopiedComments(tx, documentId).for("update");
    const resource = await documentReviewResource(tx, documentId);
    if (!resource) return;
    await mirrorReviewComments(
      resource,
      await documentCommentCopies(tx, rows),
      { onlyMissing: true },
    );
  });
}

async function lockCopies(
  db: DocumentCommentReader,
  { documentId, ids, threadId }: DocumentCommentSelection,
  lock: DocumentCommentLock,
): Promise<void> {
  // guard:allow-unscoped — rows are only locked, and only their ids are read.
  await db
    .select({ id: schema.documentComments.id })
    .from(schema.documentComments)
    .where(
      and(
        eq(schema.documentComments.documentId, documentId),
        ids && inArray(schema.documentComments.id, [...ids]),
        threadId === undefined
          ? undefined
          : eq(schema.documentComments.threadId, threadId),
      ),
    )
    .orderBy(asc(schema.documentComments.id))
    .for("update", LOCK_CONFIG[lock]);
}

export async function readDocumentCommentRows(
  db: DocumentCommentReader,
  selection: DocumentCommentSelection,
  lock?: DocumentCommentLock,
): Promise<DocumentCommentRow[]> {
  if (lock) await lockCopies(db, selection, lock);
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

function copiedValues() {
  const { id, ownerEmail, documentId, createdAt, ...copied } = getTableColumns(
    schema.documentComments,
  );
  return Object.fromEntries(
    Object.entries(copied).map(([field, column]) => [
      field,
      sql`excluded.${sql.identifier(column.name)}`,
    ]),
  );
}

const COPIED_PER_INSERT = 500;

async function copyBack(
  tx: DocumentCommentWriter,
  documentId: string,
  ownerEmail: string,
  comments: readonly DocumentCommentRow[],
): Promise<void> {
  for (let start = 0; start < comments.length; start += COPIED_PER_INSERT) {
    const rows = comments
      .slice(start, start + COPIED_PER_INSERT)
      .map((comment) => ({ ...comment, ownerEmail }));
    const saved = await tx
      .insert(schema.documentComments)
      .values(rows)
      .onConflictDoUpdate({
        target: schema.documentComments.id,
        set: copiedValues(),
        setWhere: eq(schema.documentComments.documentId, documentId),
      })
      .returning({ id: schema.documentComments.id });
    if (saved.length < rows.length)
      fail("Another Page already has a comment with this ID", {
        statusCode: 409,
        errorCode: "comment_submission_conflict",
      });
  }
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
  await copyBack(tx, row.documentId, resource.ownerEmail, [row]);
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
  await copyBack(tx, documentId, resource.ownerEmail, comments);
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

function reactionId(commentId: string, actorEmail: string, reaction: string) {
  return createHash("sha256")
    .update(`${commentId}\0${actorEmail}\0${reaction}`)
    .digest("hex")
    .slice(0, 32);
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
  if (active) {
    await tx
      .insert(schema.documentCommentReactions)
      .values({
        id: reactionId(commentId, actorEmail, reaction),
        ownerEmail: resource.ownerEmail,
        documentId: comment.documentId,
        commentId,
        actorEmail,
        reaction,
        createdAt,
      })
      .onConflictDoNothing();
  } else {
    await tx
      .delete(schema.documentCommentReactions)
      .where(
        and(
          eq(schema.documentCommentReactions.commentId, commentId),
          eq(schema.documentCommentReactions.actorEmail, actorEmail),
          eq(schema.documentCommentReactions.reaction, reaction),
        ),
      );
  }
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
