import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
} from "diff-match-patch";

import { docToNfm, nfmToDoc, parseNfmWithLosses, type PMNode } from "./nfm.js";

/** Base blocks `from`..`to` become `insert`, whose keys are `keys`. */
type BlockHunk = {
  from: number;
  to: number;
  insert: PMNode[];
  keys: string[];
};

// diff-match-patch compares strings, so each distinct block becomes one
// UTF-16 code unit; a body with more distinct blocks than that is not rebased.
const MAX_DISTINCT_BLOCKS = 0xffff;

function blockHunks(
  base: readonly string[],
  afterKeys: readonly string[],
  afterBlocks: readonly PMNode[],
  codes: Map<string, string>,
): BlockHunk[] | null {
  const encode = (keys: readonly string[]) => {
    let text = "";
    for (const key of keys) {
      let code = codes.get(key);
      if (code === undefined) {
        if (codes.size >= MAX_DISTINCT_BLOCKS) return null;
        code = String.fromCharCode(codes.size + 1);
        codes.set(key, code);
      }
      text += code;
    }
    return text;
  };
  const before = encode(base);
  const target = encode(afterKeys);
  if (before === null || target === null) return null;
  const hunks: BlockHunk[] = [];
  let from = 0;
  let to = 0;
  let pending: BlockHunk | null = null;
  for (const [kind, text] of new DiffMatchPatch().diff_main(
    before,
    target,
    false,
  )) {
    if (kind === DIFF_EQUAL) {
      if (pending) hunks.push(pending);
      pending = null;
      from += text.length;
      to += text.length;
      continue;
    }
    pending ??= { from, to: from, insert: [], keys: [] };
    if (kind === DIFF_DELETE) {
      pending.to += text.length;
      from += text.length;
    } else if (kind === DIFF_INSERT) {
      pending.insert.push(...afterBlocks.slice(to, to + text.length));
      pending.keys.push(...afterKeys.slice(to, to + text.length));
      to += text.length;
    }
  }
  if (pending) hunks.push(pending);
  return hunks;
}

/** Every position a hunk could slide to; an insertion stays one. */
type SlidRange = { from: number; to: number; insertion: boolean };

// A diff places a change at one of the positions it could slide to along
// blocks that read the same, and the writer may have made it at any of them,
// so the change spans all of them.
function slidRange(base: readonly string[], hunk: BlockHunk): SlidRange {
  const removed = hunk.to - hunk.from;
  const added = hunk.keys;
  let left = 0;
  while (hunk.from - left > 0) {
    const block = base[hunk.from - left - 1];
    const lastRemoved = removed ? base[hunk.to - 1 - left] : block;
    const lastAdded = !added.length
      ? block
      : left < added.length
        ? added[added.length - 1 - left]
        : base[hunk.from - 1 - (left - added.length)];
    if (lastRemoved !== lastAdded) break;
    left += 1;
  }
  let right = 0;
  while (hunk.to + right < base.length) {
    const block = base[hunk.to + right];
    const firstRemoved = removed ? base[hunk.from + right] : block;
    const firstAdded = !added.length
      ? block
      : right < added.length
        ? added[right]
        : base[hunk.to + (right - added.length)];
    if (firstRemoved !== firstAdded) break;
    right += 1;
  }
  return {
    from: hunk.from - left,
    to: hunk.to + right,
    insertion: hunk.from === hunk.to,
  };
}

function sameHunk(left: BlockHunk, right: BlockHunk): boolean {
  return (
    left.from === right.from &&
    left.to === right.to &&
    left.keys.length === right.keys.length &&
    left.keys.every((key, index) => key === right.keys[index])
  );
}

// An insertion is placed by the blocks on either side of it, so it conflicts
// with a change that touches either one, or with another insertion there.
function rangesOverlap(left: SlidRange, right: SlidRange): boolean {
  if (left.insertion || right.insertion) {
    return left.from <= right.to && right.from <= left.to;
  }
  return left.from < right.to && right.from < left.to;
}

/** A range of a body's Markdown text. */
export type BodyTextRange = { start: number; end: number };

// The base blocks a range touches are the ones that change when its text
// becomes a word the body doesn't hold.
function touchedBlocks(
  base: string,
  baseKeys: readonly string[],
  ranges: readonly BodyTextRange[],
  codes: Map<string, string>,
): SlidRange[] | null {
  let word = "authoredrange";
  while (base.includes(word)) word += "x";
  let probe = base;
  for (const range of [...ranges].sort(
    (left, right) => right.start - left.start,
  ))
    probe = probe.slice(0, range.start) + word + probe.slice(range.end);
  const blocks = nfmToDoc(probe).content;
  const hunks = blockHunks(
    baseKeys,
    blocks.map((block) => JSON.stringify(block)),
    blocks,
    codes,
  );
  return (
    hunks?.map((hunk) => ({
      from: hunk.from,
      to: hunk.to,
      insertion: hunk.from === hunk.to,
    })) ?? null
  );
}

// The base block the line holding `offset` belongs to, read from how the
// text through that line parses. Null when that parse's blocks before its
// last differ from base's, as when the cut leaves open a container a later
// line closes.
function blockAtLine(
  base: string,
  baseKeys: readonly string[],
  offset: number,
): number | null {
  const lineEnd = base.indexOf("\n", offset);
  const blocks = nfmToDoc(
    lineEnd === -1 ? base : base.slice(0, lineEnd),
  ).content;
  const last = blocks.length - 1;
  if (last < 0 || last >= baseKeys.length) return null;
  for (let index = 0; index < last; index += 1)
    if (JSON.stringify(blocks[index]) !== baseKeys[index]) return null;
  return last;
}

// The base blocks the lines of each range belong to, where `touchedBlocks`
// may read more: a range that takes a closing code fence leaves its probe's
// code block open over every block after it. Null for an empty range, which
// marks a place between blocks, or for a block the probe didn't touch.
function coveredBlocks(
  base: string,
  baseKeys: readonly string[],
  ranges: readonly BodyTextRange[],
  touched: readonly SlidRange[],
): SlidRange[] | null {
  const covered: SlidRange[] = [];
  for (const range of ranges) {
    if (range.end === range.start) return null;
    const from = blockAtLine(base, baseKeys, range.start);
    const to = blockAtLine(base, baseKeys, range.end - 1);
    if (from === null || to === null || to < from) return null;
    for (let index = from; index <= to; index += 1)
      if (!touched.some((hunk) => hunk.from <= index && index < hunk.to))
        return null;
    covered.push({ from, to: to + 1, insertion: false });
  }
  return covered;
}

type BlockCounts = Map<string, { base: number; current: number }>;

function blockCounts(
  baseKeys: readonly string[],
  currentKeys: readonly string[],
): BlockCounts {
  const counts: BlockCounts = new Map();
  for (const key of baseKeys) {
    const count = counts.get(key) ?? { base: 0, current: 0 };
    counts.set(key, { ...count, base: count.base + 1 });
  }
  for (const key of currentKeys) {
    const count = counts.get(key);
    if (count) count.current += 1;
  }
  return counts;
}

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

function placedOnce(
  hunk: BlockHunk,
  baseKeys: readonly string[],
  counts: BlockCounts,
): boolean {
  const readsOnce = (index: number) => {
    const key = itemAt(baseKeys, index);
    if (key === undefined) return true;
    const count = counts.get(key);
    return count?.base === 1 && count.current <= 1;
  };
  for (let index = hunk.from; index < hunk.to; index += 1)
    if (!readsOnce(index)) return false;
  return (
    hunk.from !== hunk.to || (readsOnce(hunk.from - 1) && readsOnce(hunk.from))
  );
}

function sharedHunks(
  edit: readonly BlockHunk[],
  editRanges: readonly SlidRange[],
  others: readonly BlockHunk[],
): Set<BlockHunk> {
  const shared = new Set<BlockHunk>();
  edit.forEach((hunk, index) => {
    const same = others.find((other) => sameHunk(hunk, other));
    const range = itemAt(editRanges, index);
    if (same && range && range.from === hunk.from && range.to === hunk.to) {
      shared.add(hunk);
      shared.add(same);
    }
  });
  return shared;
}

function hunkBlocks(
  hunks: readonly BlockHunk[],
  baseKeys: readonly string[],
  counts: BlockCounts,
  skip?: ReadonlySet<BlockHunk>,
): Set<string> {
  const keys = new Set<string>();
  for (const hunk of hunks) {
    if (skip?.has(hunk)) continue;
    for (const key of baseKeys.slice(hunk.from, hunk.to)) keys.add(key);
    for (const key of hunk.keys) if (counts.has(key)) keys.add(key);
  }
  return keys;
}

const CONTAINER_BLOCK_TYPES = new Set([
  "notionToggle",
  "notionCallout",
  "blockquote",
  "notionColumns",
  "notionColumn",
]);

export type RebaseBodyOptions = {
  /**
   * Rebase non-overlapping child edits inside a single matching container
   * block (toggle, callout, blockquote, columns). Off by default; only
   * live-copy's `rebase-body` task opts in.
   */
  rebaseContainers?: boolean;
};

function isRebaseableContainer(node: PMNode | undefined): node is PMNode & {
  content: PMNode[];
} {
  return (
    node !== undefined &&
    CONTAINER_BLOCK_TYPES.has(node.type) &&
    Array.isArray(node.content) &&
    node.content.length > 0
  );
}

function sameContainerShell(a: PMNode, b: PMNode): boolean {
  return (
    a.type === b.type &&
    JSON.stringify(a.attrs ?? null) === JSON.stringify(b.attrs ?? null)
  );
}

function hunkTouchesBlockType(
  hunk: BlockHunk,
  baseBlocks: readonly PMNode[],
  blockType: string,
): boolean {
  for (let k = hunk.from; k < hunk.to; k += 1) {
    if (itemAt(baseBlocks, k)?.type === blockType) return true;
  }
  return hunk.insert.some((node) => node.type === blockType);
}

function isValidMergedContainer(
  baseBlock: PMNode,
  mergedKids: readonly PMNode[],
): boolean {
  if (mergedKids.length === 0) return false;
  if (baseBlock.type === "notionToggle") {
    const hadSummary =
      itemAt(baseBlock.content ?? [], 0)?.type === "notionToggleSummary";
    if (hadSummary) {
      if (itemAt(mergedKids, 0)?.type !== "notionToggleSummary") return false;
      if (mergedKids.length < 2) return false;
    }
  }
  if (baseBlock.type === "notionColumns") {
    if (mergedKids.length < 2) return false;
    if (!mergedKids.every((child) => child.type === "notionColumn")) {
      return false;
    }
  }
  return true;
}

const ALL_BLOCK_CONTAINER_TYPES = new Set([
  ...CONTAINER_BLOCK_TYPES,
  "bulletList",
  "orderedList",
  "taskList",
  "listItem",
  "taskItem",
  "table",
  "tableRow",
  "tableCell",
  "tableHeader",
  "notionSyncedBlock",
]);

function collectNodeAndDescendantKeys(node: PMNode, target: Set<string>): void {
  target.add(JSON.stringify(node));
  if (
    ALL_BLOCK_CONTAINER_TYPES.has(node.type) &&
    Array.isArray(node.content)
  ) {
    for (const child of node.content) {
      collectNodeAndDescendantKeys(child, target);
    }
  }
}

function collectSideBlockChanges(
  baseBlocks: readonly PMNode[],
  afterBlocks: readonly PMNode[],
  removed: Set<string>,
  added: Set<string>,
): boolean {
  const baseKeys = baseBlocks.map((block) => JSON.stringify(block));
  const afterKeys = afterBlocks.map((block) => JSON.stringify(block));
  const codes = new Map<string, string>();
  const hunks = blockHunks(baseKeys, afterKeys, afterBlocks, codes);
  if (!hunks) return false;
  for (const hunk of hunks) {
    if (hunk.to - hunk.from === 1 && hunk.insert.length === 1) {
      const baseBlock = itemAt(baseBlocks, hunk.from);
      const afterBlock = itemAt(hunk.insert, 0);
      if (
        isRebaseableContainer(baseBlock) &&
        isRebaseableContainer(afterBlock) &&
        sameContainerShell(baseBlock, afterBlock)
      ) {
        if (
          !collectSideBlockChanges(
            baseBlock.content,
            afterBlock.content,
            removed,
            added,
          )
        ) {
          return false;
        }
        continue;
      }
    }
    for (let k = hunk.from; k < hunk.to; k += 1) {
      const node = itemAt(baseBlocks, k);
      if (node !== undefined) collectNodeAndDescendantKeys(node, removed);
    }
    for (const node of hunk.insert) {
      collectNodeAndDescendantKeys(node, added);
    }
  }
  return true;
}

function setsIntersect(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  for (const key of left) {
    if (right.has(key)) return true;
  }
  return false;
}

function hasCrossLevelMove(
  baseBlocks: readonly PMNode[],
  candidateBlocks: readonly PMNode[],
  currentBlocks: readonly PMNode[],
): boolean {
  const removedEdit = new Set<string>();
  const addedEdit = new Set<string>();
  const removedOther = new Set<string>();
  const addedOther = new Set<string>();
  if (
    !collectSideBlockChanges(
      baseBlocks,
      candidateBlocks,
      removedEdit,
      addedEdit,
    ) ||
    !collectSideBlockChanges(
      baseBlocks,
      currentBlocks,
      removedOther,
      addedOther,
    )
  ) {
    return true;
  }
  return (
    setsIntersect(removedEdit, addedEdit) ||
    setsIntersect(removedOther, addedOther) ||
    setsIntersect(removedEdit, addedOther) ||
    setsIntersect(removedOther, addedEdit)
  );
}

function rebaseContainerChildren(
  baseBlocks: readonly PMNode[],
  candidateBlocks: readonly PMNode[],
  currentBlocks: readonly PMNode[],
  probeBlocks?: readonly PMNode[],
): PMNode[] | null {
  const baseKeys = baseBlocks.map((block) => JSON.stringify(block));
  const currentKeys = currentBlocks.map((block) => JSON.stringify(block));
  const codes = new Map<string, string>();
  const edit = blockHunks(
    baseKeys,
    candidateBlocks.map((block) => JSON.stringify(block)),
    candidateBlocks,
    codes,
  );
  const others = blockHunks(baseKeys, currentKeys, currentBlocks, codes);
  if (!edit || !others) return null;
  if (!edit.length) return [...currentBlocks];
  const counts = blockCounts(baseKeys, currentKeys);
  if (!edit.every((hunk) => placedOnce(hunk, baseKeys, counts))) return null;
  const editRanges = edit.map((hunk) => slidRange(baseKeys, hunk));
  const otherRanges = others.map((hunk) => slidRange(baseKeys, hunk));
  const shared = sharedHunks(edit, editRanges, others);

  // Pair 1-to-1 overlapping edits on the same container block only when
  // neither side touches any other block of the same type at this level and
  // neither replacement copies an existing base block.
  const recursiveMerges = new Map<
    number,
    { editHunk: BlockHunk; otherHunk: BlockHunk; merged: PMNode }
  >();
  const resolvedEdit = new Set<BlockHunk>();
  const resolvedOther = new Set<BlockHunk>();
  for (let index = 0; index < edit.length; index += 1) {
    const eHunk = itemAt(edit, index);
    const eRange = itemAt(editRanges, index);
    if (eHunk === undefined || eRange === undefined || shared.has(eHunk)) {
      continue;
    }
    const overlappingOthers = others.filter((oHunk, oIdx) => {
      const oRange = itemAt(otherRanges, oIdx);
      return (
        oRange !== undefined &&
        !shared.has(oHunk) &&
        rangesOverlap(eRange, oRange)
      );
    });
    if (overlappingOthers.length !== 1) continue;
    const oHunk = itemAt(overlappingOthers, 0);
    if (
      oHunk === undefined ||
      eHunk.to - eHunk.from !== 1 ||
      eHunk.insert.length !== 1 ||
      oHunk.from !== eHunk.from ||
      oHunk.to !== eHunk.to ||
      oHunk.insert.length !== 1
    ) {
      continue;
    }
    const baseBlock = itemAt(baseBlocks, eHunk.from);
    const candBlock = itemAt(eHunk.insert, 0);
    const currBlock = itemAt(oHunk.insert, 0);
    if (
      !isRebaseableContainer(baseBlock) ||
      !isRebaseableContainer(candBlock) ||
      !isRebaseableContainer(currBlock) ||
      !sameContainerShell(baseBlock, candBlock) ||
      !sameContainerShell(baseBlock, currBlock)
    ) {
      continue;
    }
    const candKey = itemAt(eHunk.keys, 0);
    const currKey = itemAt(oHunk.keys, 0);
    if (
      (candKey !== undefined && counts.has(candKey)) ||
      (currKey !== undefined && counts.has(currKey))
    ) {
      continue;
    }
    const containerType = baseBlock.type;
    const otherSameTypeTouched =
      edit.some(
        (h) => h !== eHunk && hunkTouchesBlockType(h, baseBlocks, containerType),
      ) ||
      others.some(
        (h) => h !== oHunk && hunkTouchesBlockType(h, baseBlocks, containerType),
      );
    if (otherSameTypeTouched) continue;

    let probeBlock: PMNode[] | undefined;
    if (probeBlocks) {
      if (probeBlocks.length !== baseBlocks.length) return null;
      const probeNode = itemAt(probeBlocks, eHunk.from);
      if (
        probeNode === undefined ||
        !sameContainerShell(baseBlock, probeNode) ||
        !Array.isArray(probeNode.content)
      ) {
        return null;
      }
      probeBlock = probeNode.content;
    }
    const mergedKids = rebaseContainerChildren(
      baseBlock.content,
      candBlock.content,
      currBlock.content,
      probeBlock,
    );
    if (!mergedKids || !isValidMergedContainer(baseBlock, mergedKids)) {
      return null;
    }
    recursiveMerges.set(eHunk.from, {
      editHunk: eHunk,
      otherHunk: oHunk,
      merged: { ...baseBlock, content: mergedKids },
    });
    resolvedEdit.add(eHunk);
    resolvedOther.add(oHunk);
  }

  const editSkip = new Set([...shared, ...resolvedEdit]);
  const otherSkip = new Set([...shared, ...resolvedOther]);
  const editBlocks = hunkBlocks(edit, baseKeys, counts, resolvedEdit);
  const otherBlocks = hunkBlocks(others, baseKeys, counts, resolvedOther);
  for (const key of hunkBlocks(edit, baseKeys, counts, editSkip))
    if (otherBlocks.has(key)) return null;
  for (const key of hunkBlocks(others, baseKeys, counts, otherSkip))
    if (editBlocks.has(key)) return null;
  for (let index = 0; index < edit.length; index += 1) {
    const eHunk = itemAt(edit, index);
    const eRange = itemAt(editRanges, index);
    if (
      eHunk === undefined ||
      eRange === undefined ||
      resolvedEdit.has(eHunk)
    ) {
      continue;
    }
    for (let other = 0; other < others.length; other += 1) {
      const oHunk = itemAt(others, other);
      const oRange = itemAt(otherRanges, other);
      if (
        oHunk === undefined ||
        oRange === undefined ||
        resolvedOther.has(oHunk)
      ) {
        continue;
      }
      if (shared.has(eHunk) && sameHunk(eHunk, oHunk)) continue;
      if (rangesOverlap(eRange, oRange)) return null;
    }
  }
  if (probeBlocks) {
    const touched = blockHunks(
      baseKeys,
      probeBlocks.map((block) => JSON.stringify(block)),
      probeBlocks,
      codes,
    );
    if (!touched) return null;
    const touchedRanges = touched.map((hunk) => ({
      from: hunk.from,
      to: hunk.to,
      insertion: hunk.from === hunk.to,
    }));
    const othersTouch = others.some((other, index) => {
      const oRange = itemAt(otherRanges, index);
      if (
        oRange === undefined ||
        shared.has(other) ||
        resolvedOther.has(other)
      ) {
        return false;
      }
      return touchedRanges.some((range) => rangesOverlap(range, oRange));
    });
    if (othersTouch) return null;
  }

  const merged = [...baseBlocks];
  const toApply: BlockHunk[] = [
    ...edit.filter((h) => !resolvedEdit.has(h)),
    ...others.filter((h) => !shared.has(h) && !resolvedOther.has(h)),
    ...[...recursiveMerges.entries()].map(([pos, { merged: node }]) => ({
      from: pos,
      to: pos + 1,
      insert: [node],
      keys: [JSON.stringify(node)],
    })),
  ];
  for (const hunk of toApply.sort(
    (left, right) => right.from - left.from || right.to - left.to,
  )) {
    merged.splice(hunk.from, hunk.to - hunk.from, ...hunk.insert);
  }
  return merged;
}

/**
 * Applies the blocks `candidate` changed from `base` to `current`, which
 * other writers moved on from `base`. Null unless that is unambiguous:
 * - each base block the edit removes, and each block beside an insertion,
 *   reads unlike every other block in `base` and `current`, or which one
 *   the edit meant would depend on how the diff aligned the bodies;
 * - no change another writer made overlaps the edit's changes, or borders
 *   its insertions, at any position either could slide to;
 * - no change another writer made touches a block the `authored` ranges of
 *   `base` touch, such as the text an edit's find replaced, though the diff
 *   may read some of those blocks as kept;
 * - no block of `base` either side removes or adds reads the same as one the
 *   other side removes or adds, since a move and a delete-and-retype read
 *   alike. A new block both add in different places is added twice.
 * A change both made at the same place is taken once, unless it could slide,
 * since they may have made it at different places.
 *
 * When `options.rebaseContainers` is true, non-overlapping edits inside a
 * single matching toggle, callout, blockquote, or columns container may rebase
 * recursively provided neither side touches another block of that same type at
 * the same level, no block is moved across levels, and no container ends empty.
 */
export function rebaseBodyEdit(
  base: string,
  candidate: string,
  current: string,
  authored: readonly BodyTextRange[] = [],
  options?: RebaseBodyOptions,
): string | null {
  const baseBlocks = nfmToDoc(base).content;
  const candidateBlocks = nfmToDoc(candidate).content;
  const currentBlocks = nfmToDoc(current).content;
  const baseKeys = baseBlocks.map((block) => JSON.stringify(block));
  const currentKeys = currentBlocks.map((block) => JSON.stringify(block));
  const codes = new Map<string, string>();
  const edit = blockHunks(
    baseKeys,
    candidateBlocks.map((block) => JSON.stringify(block)),
    candidateBlocks,
    codes,
  );
  const others = blockHunks(baseKeys, currentKeys, currentBlocks, codes);
  if (!edit || !others) return null;
  if (!edit.length) return current;
  const counts = blockCounts(baseKeys, currentKeys);
  if (!edit.every((hunk) => placedOnce(hunk, baseKeys, counts))) return null;
  const editRanges = edit.map((hunk) => slidRange(baseKeys, hunk));
  const otherRanges = others.map((hunk) => slidRange(baseKeys, hunk));
  const shared = sharedHunks(edit, editRanges, others);

  if (options?.rebaseContainers === true) {
    const hasContainerOverlap = edit.some((eHunk, index) => {
      const eRange = itemAt(editRanges, index);
      if (eRange === undefined || shared.has(eHunk)) return false;
      return others.some((oHunk, oIdx) => {
        const oRange = itemAt(otherRanges, oIdx);
        if (oRange === undefined || shared.has(oHunk)) return false;
        if (!rangesOverlap(eRange, oRange)) return false;
        if (
          eHunk.to - eHunk.from !== 1 ||
          eHunk.insert.length !== 1 ||
          oHunk.from !== eHunk.from ||
          oHunk.to !== eHunk.to ||
          oHunk.insert.length !== 1
        ) {
          return false;
        }
        const b = itemAt(baseBlocks, eHunk.from);
        const c = itemAt(eHunk.insert, 0);
        const u = itemAt(oHunk.insert, 0);
        return (
          isRebaseableContainer(b) &&
          isRebaseableContainer(c) &&
          isRebaseableContainer(u) &&
          sameContainerShell(b, c) &&
          sameContainerShell(b, u)
        );
      });
    });

    if (hasContainerOverlap) {
      if (hasCrossLevelMove(baseBlocks, candidateBlocks, currentBlocks)) {
        return null;
      }
      let probeBlocks: PMNode[] | undefined;
      if (authored.length) {
        let word = "authoredrange";
        while (base.includes(word)) word += "x";
        let probe = base;
        for (const range of [...authored].sort(
          (left, right) => right.start - left.start,
        )) {
          probe = probe.slice(0, range.start) + word + probe.slice(range.end);
        }
        probeBlocks = nfmToDoc(probe).content;
      }
      const merged = rebaseContainerChildren(
        baseBlocks,
        candidateBlocks,
        currentBlocks,
        probeBlocks,
      );
      if (!merged) return null;
      return docToNfm({
        type: "doc",
        content: merged.length ? merged : [{ type: "paragraph" }],
      });
    }
  }

  const editBlocks = hunkBlocks(edit, baseKeys, counts);
  const otherBlocks = hunkBlocks(others, baseKeys, counts);
  for (const key of hunkBlocks(edit, baseKeys, counts, shared))
    if (otherBlocks.has(key)) return null;
  for (const key of hunkBlocks(others, baseKeys, counts, shared))
    if (editBlocks.has(key)) return null;
  for (let index = 0; index < edit.length; index += 1) {
    for (let other = 0; other < others.length; other += 1) {
      if (shared.has(edit[index]) && sameHunk(edit[index], others[other]))
        continue;
      if (rangesOverlap(editRanges[index], otherRanges[other])) return null;
    }
  }
  if (authored.length) {
    const othersTouch = (ranges: readonly SlidRange[]) =>
      ranges.some((range) =>
        others.some(
          (other, index) =>
            !shared.has(other) && rangesOverlap(range, otherRanges[index]),
        ),
      );
    const touched = touchedBlocks(base, baseKeys, authored, codes);
    if (!touched) return null;
    if (othersTouch(touched)) {
      const covered = coveredBlocks(base, baseKeys, authored, touched);
      if (!covered || othersTouch(covered)) return null;
    }
  }
  const merged = [...baseBlocks];
  for (const hunk of [
    ...edit,
    ...others.filter((other) => !shared.has(other)),
  ].sort((left, right) => right.from - left.from || right.to - left.to)) {
    merged.splice(hunk.from, hunk.to - hunk.from, ...hunk.insert);
  }
  return docToNfm({
    type: "doc",
    content: merged.length ? merged : [{ type: "paragraph" }],
  });
}

export type KeptBackBlocks = {
  changedTo: string;
  changedFrom: string;
};

function eachRewrittenBlock(hunk: BlockHunk): BlockHunk[] {
  const removed = hunk.to - hunk.from;
  if (removed < 2 || removed !== hunk.insert.length) return [hunk];
  return hunk.insert.map((block, index) => ({
    from: hunk.from + index,
    to: hunk.from + index + 1,
    insert: [block],
    keys: hunk.keys.slice(index, index + 1),
  }));
}

function blocksMarkdown(blocks: readonly PMNode[]): string {
  return blocks.length ? docToNfm({ type: "doc", content: [...blocks] }) : "";
}

export function revertBodyEdit(
  after: string,
  before: string,
  current: string,
): { content: string; keptBack: KeptBackBlocks[] } | null {
  if (current === after) return { content: before, keptBack: [] };
  if (current === before) return { content: current, keptBack: [] };
  const parsedAfter = parseNfmWithLosses(after);
  const parsedBefore = parseNfmWithLosses(before);
  const parsedCurrent = parseNfmWithLosses(current);
  if (
    parsedAfter.losses.length ||
    parsedBefore.losses.length ||
    parsedCurrent.losses.length
  ) {
    return null;
  }
  const baseBlocks = parsedAfter.doc.content;
  const beforeBlocks = parsedBefore.doc.content;
  const currentBlocks = parsedCurrent.doc.content;
  const baseKeys = baseBlocks.map((block) => JSON.stringify(block));
  const currentKeys = currentBlocks.map((block) => JSON.stringify(block));
  const codes = new Map<string, string>();
  const undo = blockHunks(
    baseKeys,
    beforeBlocks.map((block) => JSON.stringify(block)),
    beforeBlocks,
    codes,
  );
  const laterHunks = blockHunks(baseKeys, currentKeys, currentBlocks, codes);
  if (!undo || !laterHunks) {
    return {
      content: current,
      keptBack:
        before === after ? [] : [{ changedTo: after, changedFrom: before }],
    };
  }
  const edit = undo.flatMap(eachRewrittenBlock);
  const others = laterHunks.flatMap(eachRewrittenBlock);
  const counts = blockCounts(baseKeys, currentKeys);
  const editRanges = edit.map((hunk) => slidRange(baseKeys, hunk));
  const otherRanges = others.map((hunk) => slidRange(baseKeys, hunk));
  const shared = sharedHunks(edit, editRanges, others);
  const otherBlocks = hunkBlocks(others, baseKeys, counts);
  const taken: BlockHunk[] = [];
  const keptBack: KeptBackBlocks[] = [];
  for (const hunk of edit) {
    if (shared.has(hunk)) continue;
    const blocks = hunkBlocks([hunk], baseKeys, counts);
    const editRange = slidRange(baseKeys, hunk);
    const overlapped =
      !placedOnce(hunk, baseKeys, counts) ||
      [...blocks].some((key) => otherBlocks.has(key)) ||
      otherRanges.some((range) => rangesOverlap(editRange, range));
    if (!overlapped) {
      taken.push(hunk);
      continue;
    }
    keptBack.push({
      changedTo: blocksMarkdown(baseBlocks.slice(hunk.from, hunk.to)),
      changedFrom: blocksMarkdown(hunk.insert),
    });
  }
  if (!taken.length) return { content: current, keptBack };
  const merged = [...baseBlocks];
  for (const hunk of [...taken, ...others].sort(
    (left, right) => right.from - left.from || right.to - left.to,
  )) {
    merged.splice(hunk.from, hunk.to - hunk.from, ...hunk.insert);
  }
  return {
    content: docToNfm({
      type: "doc",
      content: merged.length ? merged : [{ type: "paragraph" }],
    }),
    keptBack,
  };
}
