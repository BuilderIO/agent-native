import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
} from "diff-match-patch";

import {
  docToNfm,
  nfmToDoc,
  parseNfmWithLosses,
  serializeToggleTitle,
  type PMNode,
} from "./nfm.js";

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

function probeBody(base: string, ranges: readonly BodyTextRange[]): string {
  let word = "authoredrange";
  while (base.includes(word)) word += "x";
  let probe = base;
  for (const range of [...ranges].sort(
    (left, right) => right.start - left.start,
  ))
    probe = probe.slice(0, range.start) + word + probe.slice(range.end);
  return probe;
}

// The base blocks a range touches are the ones that change when its text
// becomes a word the body doesn't hold.
function touchedBlocks(
  base: string,
  baseKeys: readonly string[],
  ranges: readonly BodyTextRange[],
  codes: Map<string, string>,
): SlidRange[] | null {
  const blocks = nfmToDoc(probeBody(base, ranges)).content;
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

function itemAt<T>(items: readonly T[], index: number): T | undefined {
  return items[index];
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

export type RebaseBodyOptions = {
  /**
   * When true, two writers changing different paragraphs in place inside one
   * uniquely-titled top-level attribute-summary toggle may rebase instead of
   * conflicting. Off by default; only live-copy's `rebase-body` task opts in.
   */
  rebaseContainers?: boolean;
};

function inlinePlainText(node: PMNode): string {
  if (typeof node.text === "string") return node.text;
  if (!Array.isArray(node.content)) return "";
  return node.content.map(inlinePlainText).join("");
}

function uniqueTitle(blocks: readonly PMNode[], title: string): boolean {
  let found = false;
  const pending = [...blocks];
  for (const node of pending) {
    for (const child of node.content ?? []) pending.push(child);
    if (node.type !== "notionToggle") continue;
    const first = itemAt(node.content ?? [], 0);
    if (
      node.attrs?.summary !== title &&
      !(
        first?.type === "notionToggleSummary" &&
        (serializeToggleTitle(first) === title ||
          inlinePlainText(first) === title)
      )
    )
      continue;
    if (found) return false;
    found = true;
  }
  return found;
}

function changedKeys(hunk: BlockHunk, base: readonly string[]) {
  return [...base.slice(hunk.from, hunk.to), ...hunk.keys];
}

// Resolve at most one overlapping rewrite. Feeding the result back as a
// shared block keeps the normal page-level checks and insertion rules.
function reconcileToggle(
  pages: [PMNode[], PMNode[], PMNode[]],
  baseKeys: readonly string[],
  edit: BlockHunk[],
  others: BlockHunk[],
  probe: () => PMNode[] | undefined,
) {
  const left = edit.flatMap(eachRewrittenBlock);
  const right = others.flatMap(eachRewrittenBlock);
  const byIndex = new Map(right.map((h) => [h.from, h]));
  for (const a of left) {
    const b = byIndex.get(a.from);
    if (
      !b ||
      sameHunk(a, b) ||
      a.to !== a.from + 1 ||
      b.to !== a.to ||
      a.insert.length !== 1 ||
      b.insert.length !== 1
    )
      continue;
    const original = itemAt(pages[0], a.from);
    const title = original?.attrs?.summary;
    if (
      original?.type !== "notionToggle" ||
      typeof title !== "string" ||
      !title.trim()
    )
      continue;
    const matches = (node: PMNode | undefined) =>
      node?.type === original.type &&
      JSON.stringify(node.attrs) === JSON.stringify(original.attrs);
    const candidate = itemAt(a.insert, 0);
    const current = itemAt(b.insert, 0);
    if (!candidate || !current) return;
    if (
      !matches(candidate) ||
      !matches(current) ||
      !pages.every((page) => uniqueTitle(page, title))
    )
      return;
    const children = original.content ?? [];
    const keys = children.map((node) => JSON.stringify(node));
    const codes = new Map<string, string>();
    const changes = (nodes: PMNode[] = []) =>
      blockHunks(
        keys,
        nodes.map((node) => JSON.stringify(node)),
        nodes,
        codes,
      );
    const ours = changes(candidate.content);
    const theirs = changes(current.content);
    if (!ours?.length || !theirs?.length) return;
    const counts = blockCounts(
      keys,
      (current.content ?? []).map((node) => JSON.stringify(node)),
    );
    const all = [...ours, ...theirs];
    if (
      all.some(
        (h) =>
          h.to - h.from !== h.insert.length || !placedOnce(h, keys, counts),
      )
    )
      return;
    const touched = new Set(ours.flatMap((h) => changedKeys(h, keys)));
    if (
      theirs.some((h) => changedKeys(h, keys).some((key) => touched.has(key)))
    )
      return;
    const inside = new Set(all.flatMap((h) => changedKeys(h, keys)));
    const outside = [...left, ...right].filter((h) => h !== a && h !== b);
    if (
      outside.some((h) =>
        changedKeys(h, baseKeys).some((key) => inside.has(key)),
      )
    )
      return;
    if (
      left.some((h) => {
        const other = byIndex.get(h.from);
        return other && sameHunk(h, other);
      })
    )
      return;

    const marked = probe();
    if (marked) {
      const toggle = itemAt(marked, a.from);
      if (marked.length !== baseKeys.length || !matches(toggle)) return;
      const authored = changes(toggle?.content);
      if (
        !authored ||
        authored.some((h) =>
          theirs.some((t) =>
            rangesOverlap(slidRange(keys, h), slidRange(keys, t)),
          ),
        )
      )
        return;
    }
    const content = [...children];
    for (const h of all) content.splice(h.from, h.to - h.from, ...h.insert);
    const merged = { ...original, content };
    a.insert = b.insert = [merged];
    a.keys = b.keys = [JSON.stringify(merged)];
    return { left, right };
  }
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
 * When `options.rebaseContainers` is true, two writers replacing different
 * direct child blocks in place inside one uniquely-titled top-level
 * attribute-summary toggle merge just as two neighbouring paragraphs on a page
 * already do.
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
  let edit = blockHunks(
    baseKeys,
    candidateBlocks.map((block) => JSON.stringify(block)),
    candidateBlocks,
    codes,
  );
  let others = blockHunks(baseKeys, currentKeys, currentBlocks, codes);
  if (!edit || !others) return null;
  if (!edit.length) return current;
  const counts = blockCounts(baseKeys, currentKeys);
  if (!edit.every((hunk) => placedOnce(hunk, baseKeys, counts))) return null;
  if (options?.rebaseContainers) {
    const resolved = reconcileToggle(
      [baseBlocks, candidateBlocks, currentBlocks],
      baseKeys,
      edit,
      others,
      () =>
        authored.length
          ? nfmToDoc(probeBody(base, authored)).content
          : undefined,
    );
    if (resolved) {
      edit = resolved.left;
      others = resolved.right;
    }
  }
  const editRanges = edit.map((hunk) => slidRange(baseKeys, hunk));
  const otherRanges = others.map((hunk) => slidRange(baseKeys, hunk));
  const shared = sharedHunks(edit, editRanges, others);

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
