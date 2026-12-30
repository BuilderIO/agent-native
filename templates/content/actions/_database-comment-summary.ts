import { accessFilter } from "@agent-native/core/sharing";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { PROPERTY_ANCHOR } from "../server/lib/document-comment-mirror.js";
import {
  documentCommentTarget,
  liveDocumentComments,
  openDocumentComments,
  reviewComments,
} from "../server/lib/document-comments.js";
import type { ContentDatabaseItemComments } from "../shared/api.js";

/**
 * Open Comment threads on each of these Pages, counting only Pages the
 * current viewer can read. A Page they can't open contributes nothing, so the
 * count never reveals its threads. Pages with no open threads are absent.
 */
export async function readOpenCommentSummaries(
  documentIds: readonly string[],
): Promise<Map<string, ContentDatabaseItemComments>> {
  const summaries = new Map<string, ContentDatabaseItemComments>();
  if (documentIds.length === 0) return summaries;
  const roots = await getDb()
    .select({
      documentId: reviewComments.resourceId,
      threadId: reviewComments.threadId,
      anchorKind: reviewComments.anchorKind,
      anchorJson: sql<
        string | null
      >`CASE WHEN ${reviewComments.anchorKind} = ${PROPERTY_ANCHOR} THEN ${reviewComments.anchorJson} END`,
    })
    .from(reviewComments)
    .innerJoin(
      schema.documents,
      eq(schema.documents.id, reviewComments.resourceId),
    )
    .where(
      and(
        liveDocumentComments(schema.documents.ownerEmail),
        inArray(reviewComments.resourceId, [...new Set(documentIds)]),
        isNull(reviewComments.parentCommentId),
        openDocumentComments(),
        isNull(schema.documents.trashedAt),
        accessFilter(
          schema.documents,
          schema.documentShares,
          undefined,
          "viewer",
          { includePublic: true },
        ),
      ),
    )
    .orderBy(asc(reviewComments.createdAt), asc(reviewComments.id));
  for (const root of roots) {
    const summary = summaries.get(root.documentId) ?? {
      open: 0,
      properties: {},
    };
    summary.open += 1;
    const { propertyId } = documentCommentTarget(root);
    if (propertyId) {
      const property = summary.properties[propertyId];
      summary.properties[propertyId] = {
        open: (property?.open ?? 0) + 1,
        latestThreadId: root.threadId,
      };
    }
    summaries.set(root.documentId, summary);
  }
  return summaries;
}
