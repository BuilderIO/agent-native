import { and, eq, inArray, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  BLOCK_ANCHOR,
  moveMirroredDocumentCommentBlocks,
} from "../server/lib/document-comment-mirror.js";
import {
  documentCommentTarget,
  liveDocumentComments,
  reviewComments,
} from "../server/lib/document-comments.js";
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

export async function bodyMediaCommentAnchors(
  db: ContentDb,
  documentIds: readonly string[],
): Promise<
  { id: string; documentId: string; blockId: string; blockType: string }[]
> {
  if (documentIds.length === 0) return [];
  // guard:allow-unscoped — reads anchors of threads on pages whose body or block table this write already changes.
  const rows = await db
    .select({
      id: reviewComments.id,
      documentId: reviewComments.resourceId,
      anchorKind: reviewComments.anchorKind,
      anchorJson: reviewComments.anchorJson,
    })
    .from(reviewComments)
    .where(
      and(
        liveDocumentComments(),
        inArray(reviewComments.resourceId, [...documentIds]),
        isNull(reviewComments.surfaceId),
        eq(reviewComments.anchorKind, BLOCK_ANCHOR),
      ),
    );
  return rows.flatMap((row) => {
    const { blockId, blockType } = documentCommentTarget(row);
    return blockId !== null &&
      blockType !== null &&
      COMMENT_TABLE_ID_BLOCK_TYPES.has(blockType)
      ? [{ id: row.id, documentId: row.documentId, blockId, blockType }]
      : [];
  });
}

async function moveBodyMediaComments(
  db: ContentDb,
  documentId: string,
  moves: ReadonlyMap<string, string>,
): Promise<void> {
  const moved = (await bodyMediaCommentAnchors(db, [documentId])).flatMap(
    (comment) => {
      const to = moves.get(comment.blockId);
      return to === undefined
        ? []
        : [{ ...comment, from: comment.blockId, blockId: to }];
    },
  );
  for (const comment of moved) {
    // guard:allow-unscoped — the same threads read above, by id.
    await db
      .update(schema.documentComments)
      .set({ blockId: comment.blockId })
      .where(
        and(
          eq(schema.documentComments.documentId, documentId),
          eq(schema.documentComments.id, comment.id),
          eq(schema.documentComments.blockId, comment.from),
        ),
      );
  }
  await moveMirroredDocumentCommentBlocks(documentId, moved);
}
