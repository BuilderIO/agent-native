import { BLOCK_IDENTITY_ATTR } from "./block-identity-ids";
import { docToNfm, nfmToDoc, type PMNode } from "./nfm";

/**
 * Blocks a comment can point at as a whole, rather than at text in them. A
 * video saves its id in the page. An image or audio clip goes by its id in
 * the page's block table when it has one, and always also by an id derived
 * from its file, which older threads name. The readers that keep or match
 * saved video ids (Notion matching, the one-video rule for older threads)
 * read only videos, so a new type needs its own rules there, not only a place
 * here.
 */
export const COMMENT_ANCHOR_BLOCK_TYPES = ["video", "image", "audio"] as const;
export type CommentAnchorBlockType =
  (typeof COMMENT_ANCHOR_BLOCK_TYPES)[number];

/** The blocks a thread names by their id in the page's block table. */
export const COMMENT_TABLE_ID_BLOCK_TYPES: ReadonlySet<string> =
  new Set<CommentAnchorBlockType>(["image", "audio"]);

export function isCommentAnchorBlockType(
  type: string,
): type is CommentAnchorBlockType {
  return (COMMENT_ANCHOR_BLOCK_TYPES as readonly string[]).includes(type);
}

function hash53(text: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * The id of a video saved without one: its source and how many videos with
 * that source come before it. Every reader computes the same id, so a comment
 * made in a read-only or suggesting tab still finds the video once an editing
 * tab writes the id down.
 */
export function derivedVideoBlockId(src: string, occurrence: number) {
  return derivedCommentAnchorBlockId("video", src, occurrence);
}

/**
 * The id a block saved without one goes by: its type, its source and how many
 * blocks of that type with that source come before it. Images and audio always
 * go by it, so replacing the file, or adding or removing a copy of it above,
 * moves the id, and a thread on it follows the id, not the block. That is why
 * a new thread on an image or audio clip names its table id instead, when it
 * has one (see `commentAnchorBlockNames`).
 */
export function derivedCommentAnchorBlockId(
  type: CommentAnchorBlockType,
  src: string,
  occurrence: number,
) {
  const hash = hash53(`${occurrence}:${src}`).toString(36);
  return `${type}-${hash.padStart(8, "0").slice(-8)}`;
}

/**
 * The id each anchorable block goes by, in document order: a video's saved
 * id, or for a video saved without one and for every image and audio clip,
 * its derived id. A saved id always wins: a video goes by none rather than
 * derive an id another video saved, as one added above a video that got its
 * derived id written down would. `holders` counts the blocks that go by an
 * id. An id more than one block goes by names none of them, since nothing says
 * which one a thread on it meant.
 *
 * An image or audio clip with an id in the page's block table (the
 * `identityId` the editor carries, or the server reads by the block's path)
 * also goes by that id, as `tableId`. That id stays with the block when its
 * file is replaced or a copy of the file is added above it, so a new thread
 * names it; the derived id stays the name of threads started before.
 */
export function commentAnchorBlockNames<
  Block extends {
    type: CommentAnchorBlockType;
    attrs?: Record<string, unknown> | null | undefined;
  },
>(blocks: readonly Block[]) {
  const savedId = ({ type, attrs }: Block) =>
    type === "video" && typeof attrs?.blockId === "string" ? attrs.blockId : "";
  const tableIdOf = ({ type, attrs }: Block) => {
    const id = type === "video" ? null : attrs?.[BLOCK_IDENTITY_ATTR];
    return typeof id === "string" && id ? id : null;
  };
  const savedIds = new Set(blocks.map(savedId));
  const sources = new Map<string, number>();
  const names = blocks.map((block) => {
    const src = typeof block.attrs?.src === "string" ? block.attrs.src : "";
    const source = `${block.type}:${src}`;
    const occurrence = sources.get(source) ?? 0;
    sources.set(source, occurrence + 1);
    const saved = savedId(block);
    if (saved) return { block, id: saved, saved: true, tableId: null };
    const derived = derivedCommentAnchorBlockId(block.type, src, occurrence);
    return {
      block,
      id: savedIds.has(derived) ? "" : derived,
      saved: false,
      tableId: tableIdOf(block),
    };
  });
  const holders = new Map<string, number>();
  for (const { id } of names) holders.set(id, (holders.get(id) ?? 0) + 1);
  return names.map((name) => ({ ...name, holders: holders.get(name.id) ?? 1 }));
}

type AnchorBlockNode = PMNode & { type: CommentAnchorBlockType };

function anchorBlocksIn(root: PMNode) {
  const blocks: AnchorBlockNode[] = [];
  const walk = (node: PMNode) => {
    if (isCommentAnchorBlockType(node.type))
      blocks.push(node as AnchorBlockNode);
    else node.content?.forEach(walk);
  };
  walk(root);
  return blocks;
}

type PlacedVideo = {
  node: PMNode;
  /** The id comments use for it, or null for one it shares with another. */
  id: string | null;
  before: string;
  after: string;
};

const textOf = (node: PMNode | undefined): string =>
  node?.text ?? node?.content?.map(textOf).join("") ?? "";

function videosIn(root: PMNode) {
  const blocks: {
    type: "video";
    attrs: PMNode["attrs"];
    node: PMNode;
    before: string;
    after: string;
  }[] = [];
  const walk = (node: PMNode) =>
    node.content?.forEach((child, index, siblings) => {
      if (!isCommentAnchorBlockType(child.type)) return walk(child);
      if (child.type !== "video") return;
      blocks.push({
        type: child.type,
        attrs: child.attrs,
        node: child,
        before: textOf(siblings[index - 1]),
        after: textOf(siblings[index + 1]),
      });
    });
  walk(root);
  return commentAnchorBlockNames(blocks).map(
    ({ block: { node, before, after }, id, holders }): PlacedVideo => ({
      node,
      id: id && holders === 1 ? id : null,
      before,
      after,
    }),
  );
}

const savedVideoId = (video: PMNode) =>
  typeof video.attrs?.blockId === "string" ? video.attrs.blockId : "";

/**
 * `incoming` with the video ids `local` goes by. A provider such as Notion has
 * nowhere to keep the ids, so its copy of a page comes back without them, and
 * taking it as is would strand every comment on those videos. A video takes
 * the id of the one it matches one to one by source, caption and the text
 * beside it, then by less of that; identical videos with identical text beside
 * them pair in order. Any other video gets a new id, since a guessed or
 * derived one can put another video's comments on it.
 */
export function keepVideoBlockIds(
  local: string | null | undefined,
  incoming: string,
): string {
  const doc = nfmToDoc(incoming);
  const theirs = videosIn(doc);
  const unsaved = theirs.filter(({ node }) => !savedVideoId(node));
  if (!unsaved.length) return incoming;
  const taken = new Set(theirs.map(({ node }) => savedVideoId(node)));
  const ours = videosIn(nfmToDoc(local)).flatMap((video) =>
    video.id && !taken.has(video.id) ? [{ ...video, id: video.id }] : [],
  );
  const matched = new Map<PlacedVideo, string>();
  const src = ({ node }: PlacedVideo) => String(node.attrs?.src ?? "");
  const captioned = (video: PlacedVideo) =>
    `${src(video)}\n${video.node.attrs?.title ?? ""}`;
  const placed = (video: PlacedVideo) =>
    `${captioned(video)}\n${video.before}\n${video.after}`;
  const unique = (a: number, b: number) => a === 1 && b === 1;
  const steps: [(video: PlacedVideo) => string, typeof unique][] = [
    [placed, unique],
    [(video) => `${captioned(video)}\n${video.before}`, unique],
    [(video) => `${captioned(video)}\n${video.after}`, unique],
    [captioned, unique],
    [src, unique],
    [placed, (a, b) => a === b],
  ];
  for (const [key, fits] of steps) {
    const groups = new Map<string, [typeof ours, PlacedVideo[]]>();
    const group = (video: PlacedVideo) => {
      const known = groups.get(key(video));
      if (known) return known;
      const added: [typeof ours, PlacedVideo[]] = [[], []];
      groups.set(key(video), added);
      return added;
    };
    const used = new Set(matched.values());
    for (const video of ours)
      if (!used.has(video.id)) group(video)[0].push(video);
    for (const video of unsaved)
      if (!matched.has(video)) group(video)[1].push(video);
    for (const [mine, other] of groups.values()) {
      if (!fits(mine.length, other.length)) continue;
      const owners = [...mine];
      for (const video of other) {
        const own = owners.shift();
        if (own) matched.set(video, own.id);
      }
    }
  }
  for (const video of unsaved)
    video.node.attrs = {
      ...video.node.attrs,
      blockId: matched.get(video) ?? `video-${crypto.randomUUID().slice(0, 8)}`,
    };
  return docToNfm(doc, { keepTrailingEmptyBlock: true });
}

/**
 * Each id anchorable blocks in a saved document go by, with the first block's
 * type, whether the page keeps the id (a video's saved id, or an image's or
 * audio clip's table id, when `root` carries those as `identityId`) or it is
 * derived, and whether more than one block goes by it.
 */
export function nfmCommentAnchorBlocks(root: PMNode) {
  const blocks = new Map<
    string,
    { blockType: CommentAnchorBlockType; saved: boolean; shared: boolean }
  >();
  const found = anchorBlocksIn(root);
  const claimedBy = new Map<string, unknown>();
  // An id two blocks claim, such as a video's saved id that is also an
  // image's table id, is shared, so it names neither.
  const claim = (
    key: string,
    block: unknown,
    entry: {
      blockType: CommentAnchorBlockType;
      saved: boolean;
      shared: boolean;
    },
  ) => {
    const held = blocks.get(key);
    if (!held) {
      blocks.set(key, entry);
      claimedBy.set(key, block);
    } else if (claimedBy.get(key) !== block) held.shared = true;
  };
  commentAnchorBlockNames(found).forEach(
    ({ block, id, saved, holders, tableId }) => {
      if (tableId)
        claim(tableId, block, {
          blockType: block.type,
          saved: true,
          shared: false,
        });
      if (id)
        claim(id, block, {
          blockType: block.type,
          saved,
          shared: holders > 1,
        });
    },
  );
  return blocks;
}

/**
 * Each image's and audio clip's table id, keyed by the id derived from its
 * file, for the ones that have both. A thread started on the derived id is on
 * that block, so it can move onto the table id, which outlasts the file.
 */
export function derivedToTableCommentAnchorIds(root: PMNode) {
  const moves = new Map<string, string>();
  commentAnchorBlockNames(anchorBlocksIn(root)).forEach(
    ({ id, saved, holders, tableId }) => {
      if (id && tableId && !saved && holders === 1) moves.set(id, tableId);
    },
  );
  return moves;
}

/**
 * The same pairs the other way: each image's or audio clip's table id, paired
 * with the id derived from its file, for the ones that have both. A thread on
 * the table id moves back onto the derived id when the table is deleted.
 */
export function tableToDerivedCommentAnchorIds(root: PMNode) {
  const moves = new Map<string, string>();
  derivedToTableCommentAnchorIds(root).forEach((tableId, derived) =>
    moves.set(tableId, derived),
  );
  return moves;
}

/**
 * The saved ids more blocks have in `after` than in `before`, where more than
 * one does, as when a `<video>` line is copied with its id.
 */
export function newlySharedCommentAnchorIds(before: string, after: string) {
  const holders = (nfm: string) =>
    new Map(
      commentAnchorBlockNames(anchorBlocksIn(nfmToDoc(nfm)))
        .filter(({ saved }) => saved)
        .map(({ id, holders }) => [id, holders]),
    );
  const had = holders(before);
  return [...holders(after)]
    .filter(([id, count]) => id && count > Math.max(1, had.get(id) ?? 0))
    .map(([id]) => id);
}
