import { and, eq, inArray, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  identityBlockIds,
  stampBlockIdentityIdsOnDoc,
} from "../shared/block-identity-ids.js";
import type { StoredBlocksFieldIdentity } from "../shared/blocks-field-identity.js";
import {
  COMMENT_TABLE_ID_BLOCK_TYPES,
  derivedToTableCommentAnchorIds,
} from "../shared/comment-block-anchor.js";
import { nfmToDoc } from "../shared/nfm.js";
import { bodyBlocksPropertyIds } from "./_body-block-fields.js";

type ContentDb = ReturnType<typeof getDb>;

/**
 * Moves the threads on a page body's images and audio clips from the ids
 * derived from their files onto the blocks' ids in the block table, as the body
 * is saved. `markdown` and `identity` are the body as it was before the save:
 * the page every tab drew those threads on, so each thread goes to the block it
 * showed on. The table id then stays with that block through this save and
 * later ones, when its file is replaced or a copy of it is added above, which
 * would have moved the derived id. Threads in other Blocks field tabs keep
 * their derived ids, since no editor reads those tabs' table ids.
 *
 * Returns how many comments moved.
 */
export async function moveMediaCommentsOntoTableIds(args: {
  db: ContentDb;
  documentId: string;
  propertyId: string;
  markdown: string;
  identity: Pick<StoredBlocksFieldIdentity, "blocks">;
}): Promise<number> {
  const live = args.identity.blocks.filter((block) => block.state === "live");
  const moves = derivedToTableCommentAnchorIds(
    stampBlockIdentityIdsOnDoc(
      nfmToDoc(args.markdown),
      identityBlockIds(live).idsByPath,
      COMMENT_TABLE_ID_BLOCK_TYPES,
    ),
  );
  if (moves.size === 0) return 0;
  const [bodyPropertyId] = await bodyBlocksPropertyIds(
    args.documentId,
    args.db,
  );
  if (bodyPropertyId !== args.propertyId) return 0;
  // guard:allow-unscoped — moves anchors of threads on a page whose body this save already writes.
  const comments = await args.db
    .select({
      id: schema.documentComments.id,
      blockId: schema.documentComments.blockId,
    })
    .from(schema.documentComments)
    .where(
      and(
        eq(schema.documentComments.documentId, args.documentId),
        isNull(schema.documentComments.fieldId),
        inArray(schema.documentComments.blockType, [
          ...COMMENT_TABLE_ID_BLOCK_TYPES,
        ]),
        inArray(schema.documentComments.blockId, [...moves.keys()]),
      ),
    );
  let moved = 0;
  for (const comment of comments) {
    const tableId = comment.blockId ? moves.get(comment.blockId) : undefined;
    if (!comment.blockId || !tableId) continue;
    // guard:allow-unscoped — the same thread rows read above, by id.
    const updated = await args.db
      .update(schema.documentComments)
      .set({ blockId: tableId })
      .where(
        and(
          eq(schema.documentComments.id, comment.id),
          eq(schema.documentComments.blockId, comment.blockId),
        ),
      )
      .returning({ id: schema.documentComments.id });
    moved += updated.length;
  }
  return moved;
}
