import { table, text } from "@agent-native/core/db/schema";
import { and, asc, eq, isNull, ne, notExists, sql } from "drizzle-orm";

import {
  type CommentImage,
  readStoredCommentImages,
} from "../../shared/comment-images.js";
import {
  type CommentMention,
  readStoredCommentMentions,
} from "../../shared/comment-mentions.js";
import { getDb, schema } from "../db/index.js";
import {
  BLOCK_ANCHOR,
  DOCUMENT_COMMENTS_REVIEW_RESOURCE,
  PROPERTY_ANCHOR,
  QUOTE_ANCHOR,
} from "./document-comment-mirror.js";

export const reviewComments = table("agent_review_comments", {
  id: text("id").primaryKey(),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id").notNull(),
  threadId: text("thread_id").notNull(),
  parentCommentId: text("parent_comment_id"),
  surfaceId: text("surface_id"),
  status: text("status").notNull(),
  anchorJson: text("anchor_json"),
  anchorKind: text("anchor_kind"),
  body: text("body").notNull(),
  authorEmail: text("author_email"),
  authorName: text("author_name"),
  // guard:allow-identity-column — the kit's own column, declared here to be read
  createdBy: text("created_by").notNull(),
  mentionsJson: text("mentions_json"),
  deletedAt: text("deleted_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  metadataJson: text("metadata_json"),
});

export const reviewCommentReactions = table("agent_review_comment_reactions", {
  commentId: text("comment_id").notNull(),
  actorEmail: text("actor_email").notNull(),
  reaction: text("reaction").notNull(),
  createdAt: text("created_at").notNull(),
});

type ReviewCommentRow = typeof reviewComments.$inferSelect;

export function liveDocumentComments(
  pageOwner?: string | typeof schema.documents.ownerEmail,
) {
  return and(
    eq(reviewComments.resourceType, DOCUMENT_COMMENTS_REVIEW_RESOURCE),
    isNull(reviewComments.deletedAt),
    ne(reviewComments.status, "deleted"),
    pageOwner === undefined
      ? undefined
      : notExists(
          getDb()
            .select({ found: sql`1` })
            .from(schema.documentComments)
            .where(
              and(
                eq(schema.documentComments.id, reviewComments.id),
                ne(schema.documentComments.ownerEmail, pageOwner),
              ),
            ),
        ),
  );
}

export function openDocumentComments() {
  return ne(reviewComments.status, "resolved");
}

export interface DocumentCommentTarget {
  quotedText: string | null;
  anchorPrefix: string | null;
  anchorSuffix: string | null;
  anchorStartOffset: number | null;
  propertyId: string | null;
  propertyName: string | null;
  propertyValue: string | null;
  blockId: string | null;
  blockType: string | null;
}

export interface DocumentComment extends DocumentCommentTarget {
  id: string;
  documentId: string;
  threadId: string;
  parentId: string | null;
  content: string;
  fieldId: string | null;
  fieldName: string | null;
  mentions: CommentMention[];
  attachments: CommentImage[];
  authorEmail: string;
  authorName: string | null;
  submissionSource: string | null;
  submissionRunId: string | null;
  submissionThreadId: string | null;
  actorKind: "agent" | "human";
  authorModel: string | null;
  authorEffort: string | null;
  authorClient: string | null;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
  notionCommentId: string | null;
  notionDiscussionId: string | null;
}

function storedObject(json: string | null): Record<string, unknown> {
  const value: unknown = json ? JSON.parse(json) : null;
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

export function documentCommentTarget(
  row: Pick<ReviewCommentRow, "anchorKind" | "anchorJson">,
): DocumentCommentTarget {
  const anchor = row.anchorKind ? storedObject(row.anchorJson) : {};
  const quote = row.anchorKind === QUOTE_ANCHOR ? anchor : {};
  const property = row.anchorKind === PROPERTY_ANCHOR ? anchor : {};
  const block = row.anchorKind === BLOCK_ANCHOR ? anchor : {};
  return {
    quotedText: textOrNull(quote.quotedText),
    anchorPrefix: textOrNull(quote.prefix),
    anchorSuffix: textOrNull(quote.suffix),
    anchorStartOffset: numberOrNull(quote.startOffset),
    propertyId: textOrNull(property.propertyId),
    propertyName: textOrNull(property.propertyName),
    propertyValue: textOrNull(property.propertyValue),
    blockId: textOrNull(block.blockId),
    blockType: textOrNull(block.blockType),
  };
}

export function documentCommentFieldName(
  row: Pick<ReviewCommentRow, "metadataJson">,
): string | null {
  return textOrNull(storedObject(row.metadataJson).fieldName);
}

export function documentCommentAttachments(
  row: Pick<ReviewCommentRow, "metadataJson">,
): CommentImage[] {
  const { attachments } = storedObject(row.metadataJson);
  return attachments === undefined
    ? []
    : readStoredCommentImages(JSON.stringify(attachments));
}

function storedMentions(
  row: ReviewCommentRow,
  metadata: Record<string, unknown>,
): CommentMention[] {
  if (metadata.mentions !== undefined)
    return readStoredCommentMentions(JSON.stringify(metadata.mentions));
  const people: unknown = row.mentionsJson ? JSON.parse(row.mentionsJson) : [];
  return readStoredCommentMentions(
    JSON.stringify(
      Array.isArray(people)
        ? people.map(
            (mention: { label?: unknown; email?: unknown } | null) => ({
              email: mention?.email,
              name: mention?.label,
            }),
          )
        : [],
    ),
  );
}

export function documentCommentFromReview(
  row: ReviewCommentRow,
): DocumentComment {
  const metadata = storedObject(row.metadataJson);
  return {
    id: row.id,
    documentId: row.resourceId,
    threadId: row.threadId,
    parentId: row.parentCommentId,
    content: row.body,
    ...documentCommentTarget(row),
    fieldId: row.surfaceId,
    fieldName: textOrNull(metadata.fieldName),
    mentions: storedMentions(row, metadata),
    attachments: documentCommentAttachments(row),
    authorEmail: row.authorEmail ?? "",
    authorName: row.authorName,
    submissionSource: textOrNull(metadata.submissionSource),
    submissionRunId: textOrNull(metadata.submissionRunId),
    submissionThreadId: textOrNull(metadata.submissionThreadId),
    actorKind: row.createdBy === "agent" ? "agent" : "human",
    authorModel: textOrNull(metadata.authorModel),
    authorEffort: textOrNull(metadata.authorEffort),
    authorClient: textOrNull(metadata.authorClient),
    resolved: row.status === "resolved",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    notionCommentId: textOrNull(metadata.notionCommentId),
    notionDiscussionId: textOrNull(metadata.notionDiscussionId),
  };
}

export async function readDocumentComments(
  documentId: string,
  pageOwner: string,
): Promise<DocumentComment[]> {
  // guard:allow-unscoped — the caller checked it may read this Page, which its comments follow.
  const rows = await getDb()
    .select()
    .from(reviewComments)
    .where(
      and(
        liveDocumentComments(pageOwner),
        eq(reviewComments.resourceId, documentId),
      ),
    )
    .orderBy(asc(reviewComments.createdAt), asc(reviewComments.id));
  return rows.map(documentCommentFromReview);
}
