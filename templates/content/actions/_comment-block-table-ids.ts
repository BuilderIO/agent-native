import {
  blockIdentityIdOf,
  identityBlockIds,
  stampBlockIdentityIdsOnDoc,
} from "../shared/block-identity-ids.js";
import { COMMENT_TABLE_ID_BLOCK_TYPES } from "../shared/comment-block-anchor.js";
import { nfmToDoc, type PMNode } from "../shared/nfm.js";
import { readBlocksFieldIdentity } from "./_blocks-field-identity.js";
import { bodyBlocksPropertyIds } from "./_body-block-fields.js";

function mediaNodes(root: PMNode): PMNode[] {
  const found: PMNode[] = [];
  const walk = (node: PMNode) => {
    if (COMMENT_TABLE_ID_BLOCK_TYPES.has(node.type)) found.push(node);
    else node.content?.forEach(walk);
  };
  walk(root);
  return found;
}

/**
 * A page body parsed, with each image and audio clip carrying its id from the
 * body's block table, as the editor's blocks do, so a thread or an agent can
 * name one by that id. A page with no Blocks field, or whose table is behind
 * its body, carries none, and its images and audio go by their derived ids.
 */
export async function bodyDocWithCommentTableIds(
  documentId: string,
  markdown: string,
): Promise<PMNode> {
  const doc = nfmToDoc(markdown);
  if (mediaNodes(doc).length === 0) return doc;
  const [propertyId] = await bodyBlocksPropertyIds(documentId);
  if (!propertyId) return doc;
  const identity = await readBlocksFieldIdentity({
    documentId,
    propertyId,
    markdown,
  });
  if (identity.identityStatus === "stale") return doc;
  return stampBlockIdentityIdsOnDoc(
    doc,
    identityBlockIds(identity.blocks).idsByPath,
    COMMENT_TABLE_ID_BLOCK_TYPES,
  );
}

export interface CommentMediaBlock {
  /** The id add-comment's blockId takes to start a thread on the block. */
  blockId: string;
  blockType: "image" | "audio";
  /** The file, as the page's content writes it. */
  src: string;
  /** The image's alt text or the clip's title, when it has one. */
  label?: string;
}

/**
 * Each image and audio clip in a page body that has an id in the block table,
 * in order, so an agent can start a thread on one, or tell which one a thread
 * names.
 */
export async function commentMediaBlocks(
  documentId: string,
  markdown: string | null,
): Promise<CommentMediaBlock[]> {
  if (!markdown) return [];
  const doc = await bodyDocWithCommentTableIds(documentId, markdown);
  return mediaNodes(doc).flatMap((node) => {
    const blockId = blockIdentityIdOf(node);
    if (!blockId) return [];
    const text = (value: unknown) =>
      typeof value === "string" && value.trim() ? value : undefined;
    const label =
      text(node.type === "image" ? node.attrs?.alt : undefined) ??
      text(node.attrs?.title);
    return [
      {
        blockId,
        blockType: node.type === "audio" ? "audio" : "image",
        src: text(node.attrs?.src) ?? "",
        ...(label ? { label } : {}),
      },
    ];
  });
}
