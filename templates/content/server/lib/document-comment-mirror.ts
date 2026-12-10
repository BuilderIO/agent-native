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
import { and, asc, eq, inArray, sql } from "drizzle-orm";

import { readStoredCommentImages } from "../../shared/comment-images.js";
import {
  type CommentMention,
  commentMentionKey,
  readStoredCommentMentions,
} from "../../shared/comment-mentions.js";
import type { CommentQuoteAnchor } from "../../shared/comment-reanchor.js";
import { drizzleOverExec } from "../db/exec.js";
import { getDb, schema } from "../db/index.js";
import { commentActorKind } from "./comment-submission-source.js";
import { firstRow } from "./first-row.js";

export const DOCUMENT_COMMENTS_REVIEW_RESOURCE = "document-comments";

export const QUOTE_ANCHOR = "quote";
export const BLOCK_ANCHOR = "block";
export const PROPERTY_ANCHOR = "property";

type CommentRow = typeof schema.documentComments.$inferSelect;
type ReactionRow = Pick<
  typeof schema.documentCommentReactions.$inferSelect,
  "commentId" | "actorEmail" | "reaction" | "createdAt"
>;
type CommentReader = Pick<ReturnType<typeof getDb>, "select">;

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

function commentMetadata(
  row: CommentRow,
  mentions: readonly CommentMention[],
): Record<string, unknown> {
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
    mentions: mentions.some(({ kind }) => kind === "agent") ? mentions : null,
  };
  return Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== null),
  );
}

function isoTime(stored: string): string | undefined {
  const time = Date.parse(stored);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

export function documentCommentCopy(
  row: CommentRow,
  reactions: readonly ReactionRow[],
): ReviewCommentCopy {
  const mentions = readStoredCommentMentions(row.mentionsJson);
  return {
    id: row.id,
    threadId: row.threadId,
    parentCommentId: row.parentId,
    surfaceId: row.fieldId,
    ...commentAnchor(row),
    body: row.content,
    authorEmail: row.authorEmail,
    authorName: row.authorName,
    createdBy: commentActorKind(row) === "agent" ? "agent" : "human",
    resolutionTarget: "human",
    mentions: mentions.map((mention) =>
      mention.kind === "person"
        ? { label: mention.name, email: mention.email }
        : { label: mention.name, id: commentMentionKey(mention) },
    ),
    resolved: Boolean(row.resolved),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    metadata: commentMetadata(row, mentions),
    reactions: reactions
      .filter(({ commentId }) => commentId === row.id)
      .map(({ actorEmail, reaction, createdAt }) => ({
        actorEmail,
        reaction,
        createdAt: isoTime(createdAt),
      })),
  };
}

type DocumentReviewResource = ReviewMirrorResource & { ownerEmail: string };

async function reviewResource(
  db: CommentReader,
  documentId: string,
): Promise<DocumentReviewResource | null> {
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

function pageComments(documentId: string, ids: readonly string[]) {
  return and(
    eq(schema.documentComments.documentId, documentId),
    inArray(schema.documentComments.id, [...ids]),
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
      createdAt: schema.documentCommentReactions.createdAt,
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

export async function mirrorDocumentComments(
  db: CommentReader,
  documentId: string,
  writtenIds: readonly string[],
): Promise<void> {
  if (!writtenIds.length) return;
  const rows = await db
    .select()
    .from(schema.documentComments)
    .where(pageComments(documentId, writtenIds))
    .orderBy(asc(schema.documentComments.id));
  if (!rows.length) return;
  const resource = await reviewResource(db, documentId);
  if (!resource) return;
  await mirrorReviewComments(resource, await withReactions(db, rows));
}

export function mirrorDocumentCommentsIn(
  tx: DbExec,
  documentId: string,
  writtenIds: readonly string[],
): Promise<void> {
  return withDbExec(tx, () =>
    mirrorDocumentComments(drizzleOverExec(tx), documentId, writtenIds),
  );
}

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
      { keepUpdatedAt: true },
    ),
  );
}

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

async function staleCopies(
  tx: CommentReader & Pick<ReturnType<typeof getDb>, "execute">,
  documentId: string,
  ownerEmail: string,
  extraIds: readonly string[],
): Promise<string[]> {
  if (!extraIds.length) return [];
  await tx.execute(
    sql`SELECT id FROM agent_review_comments WHERE id IN (${sql.join(
      extraIds.map((id) => sql`${id}`),
      sql`, `,
    )}) ORDER BY id FOR UPDATE`,
  );
  const written = await tx
    .select({ id: schema.documentComments.id })
    .from(schema.documentComments)
    .where(
      and(
        pageComments(documentId, extraIds),
        eq(schema.documentComments.ownerEmail, ownerEmail),
      ),
    );
  const kept = new Set(written.map(({ id }) => id));
  return extraIds.filter((id) => !kept.has(id));
}

export async function copyDocumentComments(
  documentId: string,
): Promise<CopiedDocumentComments> {
  await prepareDocumentCommentMirror();
  return getDb().transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(schema.documentComments)
      .where(eq(schema.documentComments.documentId, documentId))
      .orderBy(asc(schema.documentComments.id))
      .for("update", { noWait: true });
    const resource = await reviewResource(tx, documentId);
    if (!resource) {
      await deleteMirroredDocumentComments(documentId, "all");
      return { comments: 0, differences: [] };
    }
    const copies = await withReactions(
      tx,
      rows.filter(({ ownerEmail }) => ownerEmail === resource.ownerEmail),
    );
    await mirrorReviewComments(resource, copies);
    const { differences } = await compareMirroredReviewComments(
      resource,
      copies,
    );
    const extraIds = differences
      .filter(({ problem }) => problem === "extra")
      .map(({ id }) => id);
    await deleteMirroredDocumentComments(
      documentId,
      await staleCopies(tx, documentId, resource.ownerEmail, extraIds),
    );
    return {
      comments: copies.length,
      differences: differences.filter(({ problem }) => problem !== "extra"),
    };
  });
}
