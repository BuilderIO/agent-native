import { getDbExec } from "@agent-native/core/db";
import { compareMirroredReviewComments } from "@agent-native/core/review";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  documentCommentCopy,
  DOCUMENT_COMMENTS_REVIEW_RESOURCE,
} from "./document-comment-mirror.js";
import { firstRow } from "./first-row.js";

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
