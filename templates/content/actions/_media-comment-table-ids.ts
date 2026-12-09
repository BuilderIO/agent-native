import { and, eq, inArray, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  identityBlockIds,
  stampBlockIdentityIdsOnDoc,
} from "../shared/block-identity-ids.js";
import type {
  BlocksFieldIdentity,
  StoredBlocksFieldIdentity,
} from "../shared/blocks-field-identity.js";
import {
  COMMENT_TABLE_ID_BLOCK_TYPES,
  derivedToTableCommentAnchorIds,
  tableToDerivedCommentAnchorIds,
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
 */
export async function moveMediaCommentsOntoTableIds(args: {
  db: ContentDb;
  documentId: string;
  propertyId: string;
  markdown: string;
  identity: Pick<StoredBlocksFieldIdentity, "blocks">;
}): Promise<void> {
  const live = args.identity.blocks.filter((block) => block.state === "live");
  const moves = derivedToTableCommentAnchorIds(
    stampBlockIdentityIdsOnDoc(
      nfmToDoc(args.markdown),
      identityBlockIds(live).idsByPath,
      COMMENT_TABLE_ID_BLOCK_TYPES,
    ),
  );
  if (moves.size === 0) return;
  const [bodyPropertyId] = await bodyBlocksPropertyIds(
    args.documentId,
    args.db,
  );
  if (bodyPropertyId !== args.propertyId) return;
  await moveBodyMediaComments(args.db, args.documentId, moves);
}

/**
 * Moves the threads on a page body's images and audio clips off the blocks'
 * table ids, back onto the ids derived from their files, before the body's
 * block table is deleted, as when the page leaves its collection or its space.
 * Nothing could find those blocks by a table id once the table is gone, while
 * a derived id still names the block it is on. `markdown` is the body as it
 * is, and `identity` the table about to be deleted.
 */
export async function moveMediaCommentsOffTableIds(args: {
  db: ContentDb;
  documentId: string;
  markdown: string;
  identity: Pick<BlocksFieldIdentity, "blocks">;
}): Promise<void> {
  const moves = tableToDerivedCommentAnchorIds(
    stampBlockIdentityIdsOnDoc(
      nfmToDoc(args.markdown),
      identityBlockIds(args.identity.blocks).idsByPath,
      COMMENT_TABLE_ID_BLOCK_TYPES,
    ),
  );
  if (moves.size === 0) return;
  await moveBodyMediaComments(args.db, args.documentId, moves);
}

/** Moves each body image or audio thread on a key of `moves` onto its value. */
async function moveBodyMediaComments(
  db: ContentDb,
  documentId: string,
  moves: ReadonlyMap<string, string>,
): Promise<void> {
  // guard:allow-unscoped — moves anchors of threads on a page whose body or block table this write already changes.
  const comments = await db
    .select({
      id: schema.documentComments.id,
      blockId: schema.documentComments.blockId,
    })
    .from(schema.documentComments)
    .where(
      and(
        eq(schema.documentComments.documentId, documentId),
        isNull(schema.documentComments.fieldId),
        inArray(schema.documentComments.blockType, [
          ...COMMENT_TABLE_ID_BLOCK_TYPES,
        ]),
        inArray(schema.documentComments.blockId, [...moves.keys()]),
      ),
    );
  for (const comment of comments) {
    const to = comment.blockId ? moves.get(comment.blockId) : undefined;
    if (!comment.blockId || !to) continue;
    // guard:allow-unscoped — the same thread rows read above, by id.
    await db
      .update(schema.documentComments)
      .set({ blockId: to })
      .where(
        and(
          eq(schema.documentComments.id, comment.id),
          eq(schema.documentComments.blockId, comment.blockId),
        ),
      );
  }
}
