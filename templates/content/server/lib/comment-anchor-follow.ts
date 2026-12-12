import { isDeepStrictEqual } from "node:util";

import type { DbExec } from "@agent-native/core/db";
import { and, asc, eq, inArray, isNull, notExists, sql } from "drizzle-orm";

import { ACTIVE_COMMENT_AI_STATUSES } from "../../shared/comment-ai.js";
import {
  commentAnchorText,
  commentQuoteFollower,
} from "../../shared/comment-reanchor.js";
import { schema } from "../db/index.js";
import {
  moveMirroredDocumentCommentQuotes,
  QUOTE_ANCHOR,
} from "./document-comment-mirror.js";
import {
  documentCommentQuote,
  readDocumentCommentRows,
  withDocumentComments,
} from "./document-comment-store.js";
import {
  documentCommentTarget,
  liveDocumentComments,
  reviewComments,
} from "./document-comments.js";

// Open tabs keep a comment's highlight on its text as edits land, but a tab
// that opens the page later resolves the stored anchor afresh. Where the
// quoted words appear more than once, context captured before the edits can
// resolve to another copy than the one open tabs show. Following the stored
// anchor with every body commit keeps the two on the same copy.

export type CommentAnchorFollowInput = {
  documentId: string;
  /** The page's Markdown before the commit. */
  before: string;
  /** The page's Markdown the commit writes. */
  after: string;
};

/**
 * Moves the stored anchors of the comments whose quotes one commit of a page
 * left intact. Run it in the commit's transaction while holding the page row.
 * A quote the commit cut into keeps its anchor, since only an accepted
 * suggestion re-anchors a quote. Threads with a Comment AI request in
 * progress are skipped, because the request has a digest of their anchors.
 * Returns the ids of the comments it moved.
 */
export async function followCommentAnchors(
  tx: DbExec,
  input: CommentAnchorFollowInput,
): Promise<string[]> {
  if (input.before === input.after) return [];
  const rows = await withDocumentComments(tx, (db) =>
    db
      .select({
        id: reviewComments.id,
        anchorKind: reviewComments.anchorKind,
        anchorJson: reviewComments.anchorJson,
      })
      .from(reviewComments)
      .where(
        and(
          liveDocumentComments(),
          eq(reviewComments.resourceId, input.documentId),
          isNull(reviewComments.surfaceId),
          eq(reviewComments.anchorKind, QUOTE_ANCHOR),
          notExists(
            db
              .select({ found: sql`1` })
              .from(schema.commentAiRequests)
              .where(
                and(
                  eq(
                    schema.commentAiRequests.documentId,
                    reviewComments.resourceId,
                  ),
                  eq(
                    schema.commentAiRequests.threadId,
                    reviewComments.threadId,
                  ),
                  inArray(schema.commentAiRequests.status, [
                    ...ACTIVE_COMMENT_AI_STATUSES,
                  ]),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(reviewComments.id)),
  );
  if (!rows.length) return [];

  const follow = commentQuoteFollower(
    commentAnchorText(input.before),
    commentAnchorText(input.after),
  );
  const moves = rows.flatMap((row) => {
    const from = documentCommentQuote(documentCommentTarget(row));
    const outcome = follow(from);
    return outcome.kind === "moved"
      ? [{ id: row.id, from, to: outcome.quote }]
      : [];
  });
  if (!moves.length) return [];

  return withDocumentComments(tx, async (db) => {
    const held = await readDocumentCommentRows(
      db,
      { documentId: input.documentId, ids: moves.map(({ id }) => id) },
      "wait",
    );
    const heldQuotes = new Map(
      held.map((row) => [row.id, documentCommentQuote(row)]),
    );
    const unchanged = moves.filter(({ id, from }) =>
      isDeepStrictEqual(heldQuotes.get(id), from),
    );
    if (!unchanged.length) return [];
    const moved = sql.join(
      unchanged.map(
        ({ id, to }) =>
          sql`(${id}, ${to.prefix}, ${to.suffix}, CAST(${to.startOffset} AS integer))`,
      ),
      sql`, `,
    );
    await db
      .update(schema.documentComments)
      .set({
        anchorPrefix: sql`moved.prefix`,
        anchorSuffix: sql`moved.suffix`,
        anchorStartOffset: sql`moved.start_offset`,
      })
      .from(sql`(VALUES ${moved}) AS moved(id, prefix, suffix, start_offset)`)
      .where(
        and(
          eq(schema.documentComments.documentId, input.documentId),
          sql`${schema.documentComments.id} = moved.id`,
        ),
      );
    await moveMirroredDocumentCommentQuotes(tx, input.documentId, unchanged);
    return unchanged.map(({ id }) => id);
  });
}
