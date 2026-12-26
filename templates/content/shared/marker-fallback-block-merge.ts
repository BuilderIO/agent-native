import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
} from "diff-match-patch";

import { docToNfm, nfmToDoc, type PMNode } from "./nfm.js";

const MAX_LCS_DP_CELLS = 4_000_000;
const WORD_CHAR_RE = /[\p{L}\p{N}_]/u;
const HAS_WORD_CHAR_RE = /[\p{L}\p{N}]/u;

function atIndex<T>(list: readonly T[], index: number): T | undefined {
  return index >= 0 && index < list.length ? list[index] : undefined;
}

function blockKey(block: PMNode): string {
  return JSON.stringify(block);
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && WORD_CHAR_RE.test(ch);
}

function isWordBoundary(text: string, index: number): boolean {
  if (index <= 0 || index >= text.length) return true;
  return !isWordChar(text[index - 1]) || !isWordChar(text[index]);
}

/**
 * Combines two pure insertions made at the exact same offset. Only deduplicates
 * when the overlap is one or more WHOLE words on both sides (word boundary
 * before and after on both left and right); otherwise keeps both insertions
 * complete, inserting a space if two word characters would otherwise be glued.
 */
function combineSamePointInsertions(left: string, right: string): string {
  if (!left) return right;
  if (!right) return left;
  if (left === right) return left;

  // If right starts with left on a whole-word boundary (e.g. " wordA" + " wordA wordG"),
  // right already contains left intact.
  if (
    right.startsWith(left) &&
    HAS_WORD_CHAR_RE.test(left) &&
    isWordBoundary(right, left.length)
  ) {
    return right;
  }
  // If left ends with right on a whole-word boundary (e.g. " wordA2 wordA" + " wordA"),
  // left already contains right intact.
  if (
    left.endsWith(right) &&
    HAS_WORD_CHAR_RE.test(right) &&
    isWordBoundary(left, left.length - right.length)
  ) {
    return left;
  }

  let overlap = 0;
  const maxOverlap = Math.min(left.length, right.length);
  for (let len = maxOverlap; len > 0; len -= 1) {
    const sub = right.slice(0, len);
    if (!left.endsWith(sub)) continue;
    if (!HAS_WORD_CHAR_RE.test(sub)) continue;
    if (isWordBoundary(left, left.length - len) && isWordBoundary(right, len)) {
      overlap = len;
      break;
    }
  }
  if (overlap > 0) {
    return left + right.slice(overlap);
  }
  const needsSpace = isWordChar(left[left.length - 1]) && isWordChar(right[0]);
  return needsSpace ? `${left} ${right}` : left + right;
}

/**
 * Computes LCS matching indices from `baseKeys` into `otherKeys`.
 * Trims common prefix and suffix first in O(n) and returns `null` if the
 * remaining middle DP table exceeds `MAX_LCS_DP_CELLS` so callers fall back
 * to History preservation instead of allocating huge tables in a transaction.
 */
function lcsMatchIndexes(
  baseKeys: readonly string[],
  otherKeys: readonly string[],
): number[] | null {
  const n = baseKeys.length;
  const m = otherKeys.length;
  const match = new Array<number>(n).fill(-1);

  let prefix = 0;
  while (prefix < n && prefix < m && baseKeys[prefix] === otherKeys[prefix]) {
    match[prefix] = prefix;
    prefix += 1;
  }

  let suffix = 0;
  while (
    prefix + suffix < n &&
    prefix + suffix < m &&
    baseKeys[n - 1 - suffix] === otherKeys[m - 1 - suffix]
  ) {
    match[n - 1 - suffix] = m - 1 - suffix;
    suffix += 1;
  }

  const remN = n - prefix - suffix;
  const remM = m - prefix - suffix;
  if (remN === 0 || remM === 0) return match;
  if (remN * remM > MAX_LCS_DP_CELLS) return null;

  const stride = remM + 1;
  const dp = new Int32Array((remN + 1) * stride);
  for (let i = remN - 1; i >= 0; i -= 1) {
    const bKey = baseKeys[prefix + i];
    const rowOff = i * stride;
    const nextRowOff = (i + 1) * stride;
    for (let j = remM - 1; j >= 0; j -= 1) {
      if (bKey === otherKeys[prefix + j]) {
        dp[rowOff + j] = (dp[nextRowOff + j + 1] ?? 0) + 1;
      } else {
        const down = dp[nextRowOff + j] ?? 0;
        const right = dp[rowOff + j + 1] ?? 0;
        dp[rowOff + j] = down >= right ? down : right;
      }
    }
  }

  let i = 0;
  let j = 0;
  while (i < remN && j < remM) {
    if (baseKeys[prefix + i] === otherKeys[prefix + j]) {
      match[prefix + i] = prefix + j;
      i += 1;
      j += 1;
    } else if (
      (dp[(i + 1) * stride + j] ?? 0) >= (dp[i * stride + (j + 1)] ?? 0)
    ) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return match;
}

type TextHunk = { from: number; to: number; insert: string };

function textHunks(before: string, after: string): TextHunk[] {
  const differ = new DiffMatchPatch();
  const diffs = differ.diff_main(before, after, true);
  differ.diff_cleanupSemantic(diffs);
  const hunks: TextHunk[] = [];
  let offset = 0;
  let pending: TextHunk | null = null;
  const flush = () => {
    if (pending && (pending.from !== pending.to || pending.insert.length > 0)) {
      hunks.push(pending);
    }
    pending = null;
  };
  for (const [kind, text] of diffs) {
    if (kind === DIFF_EQUAL) {
      flush();
      offset += text.length;
      continue;
    }
    if (!text) continue;
    pending ??= { from: offset, to: offset, insert: "" };
    if (kind === DIFF_DELETE) {
      pending.to += text.length;
      offset += text.length;
    } else if (kind === DIFF_INSERT) {
      pending.insert += text;
    }
  }
  flush();
  return hunks;
}

function hunksOverlap(left: TextHunk, right: TextHunk): boolean {
  if (left.from === left.to && right.from === right.to) {
    return left.from === right.from;
  }
  if (left.from === left.to) {
    return right.from < left.from && left.from < right.to;
  }
  if (right.from === right.to) {
    return left.from < right.from && right.from < left.to;
  }
  return left.from < right.to && right.from < left.to;
}

function plainParagraphText(block: PMNode): string | null {
  if (block.type !== "paragraph" || block.attrs) return null;
  if (!block.content?.length) return "";
  if (
    block.content.some(
      (node) => node.type !== "text" || node.marks || node.attrs,
    )
  ) {
    return null;
  }
  return block.content.map((node) => node.text ?? "").join("");
}

function makePlainParagraph(text: string): PMNode {
  return text.length > 0
    ? { type: "paragraph", content: [{ type: "text", text }] }
    : { type: "paragraph" };
}

/**
 * Merges two edits to the same plain paragraph. Non-overlapping edits combine
 * in place; pure insertions at the exact same position keep both with
 * candidate's text first so `bodyHoldsChanges(base, merged, candidate)` holds
 * and the live editor adopts the merged result immediately. Destructive
 * overlaps return null so the caller keeps both blocks.
 */
function mergeSamePlainParagraph(
  baseBlock: PMNode,
  candBlock: PMNode,
  currBlock: PMNode,
): PMNode | null {
  const baseText = plainParagraphText(baseBlock);
  const candText = plainParagraphText(candBlock);
  const currText = plainParagraphText(currBlock);
  if (baseText === null || candText === null || currText === null) return null;
  if (candText === currText) return currBlock;
  if (candText === baseText) return currBlock;
  if (currText === baseText) return candBlock;

  const currHunks = textHunks(baseText, currText);
  const candHunks = textHunks(baseText, candText);
  const applied = new Set<TextHunk>(currHunks);
  const placed: TextHunk[] = [];

  for (const hunk of candHunks) {
    const overlaps = currHunks.filter((other) => hunksOverlap(hunk, other));
    if (overlaps.length === 0) {
      placed.push(hunk);
      continue;
    }
    if (
      overlaps.every(
        (other) =>
          other.from === hunk.from &&
          other.to === hunk.to &&
          other.insert === hunk.insert,
      )
    ) {
      continue;
    }
    if (
      hunk.from === hunk.to &&
      overlaps.every(
        (other) => other.from === hunk.from && other.from === other.to,
      )
    ) {
      for (const other of overlaps) applied.delete(other);
      const currIns = overlaps.map((other) => other.insert).join("");
      placed.push({
        from: hunk.from,
        to: hunk.to,
        insert: combineSamePointInsertions(hunk.insert, currIns),
      });
      continue;
    }
    // Destructive overlap on the same span -> keep both blocks at the caller.
    return null;
  }

  let merged = baseText;
  for (const hunk of [...applied, ...placed].sort(
    (left, right) => right.from - left.from || right.to - left.to,
  )) {
    merged = `${merged.slice(0, hunk.from)}${hunk.insert}${merged.slice(hunk.to)}`;
  }
  return makePlainParagraph(merged);
}

function sameBlockList(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

/**
 * Appends every block from `first` untouched, then appends blocks from
 * `second` deduplicating ONLY across the two sides by count (so a block
 * appearing n times in `first` and m times in `second` appears max(n, m)
 * times total, never dropping intentional duplicates within one side).
 */
function appendBothSidesDedupAcross(
  out: PMNode[],
  first: readonly { block: PMNode; key: string }[],
  second: readonly { block: PMNode; key: string }[],
) {
  const firstCounts = new Map<string, number>();
  for (const item of first) {
    out.push(item.block);
    firstCounts.set(item.key, (firstCounts.get(item.key) ?? 0) + 1);
  }
  for (const item of second) {
    const shared = firstCounts.get(item.key) ?? 0;
    if (shared > 0) {
      firstCounts.set(item.key, shared - 1);
      continue;
    }
    out.push(item.block);
  }
}

/**
 * Block-level 3-way merge used ONLY on the marker-fallback path when
 * `mergeDocumentBodyIntents` cannot resolve structural divergence after a
 * snapshot adoption refusal:
 * - Non-overlapping block changes and additions combine in place.
 * - A block is removed only if the other side left it unchanged.
 * - Where both sides changed or added blocks in the same place, both are kept
 *   without duplicating blocks shared across the two sides (placing candidate's
 *   pure additions before current's so the live editor immediately adopts the
 *   merged page).
 */
export function mergeMarkerFallbackBlocks(args: {
  baseContent: string;
  candidateContent: string;
  currentContent: string;
}): { content: string; changedBlockIndexes: number[] } | null {
  let baseBlocks: PMNode[];
  let candBlocks: PMNode[];
  let currBlocks: PMNode[];
  try {
    baseBlocks = nfmToDoc(args.baseContent).content;
    candBlocks = nfmToDoc(args.candidateContent).content;
    currBlocks = nfmToDoc(args.currentContent).content;
  } catch {
    // coercion-ok: unparseable NFM returns null so caller preserves candidate in History
    return null;
  }

  const baseKeys = baseBlocks.map(blockKey);
  const candKeys = candBlocks.map(blockKey);
  const currKeys = currBlocks.map(blockKey);

  const currMatch = lcsMatchIndexes(baseKeys, currKeys);
  const candMatch = lcsMatchIndexes(baseKeys, candKeys);
  if (!currMatch || !candMatch) return null;

  const out: PMNode[] = [];
  const changedIndexes: number[] = [];

  let bi = 0;
  let ci = 0;
  let ki = 0;

  while (
    bi < baseBlocks.length ||
    ci < currBlocks.length ||
    ki < candBlocks.length
  ) {
    if (
      bi < baseBlocks.length &&
      currMatch[bi] === ci &&
      candMatch[bi] === ki
    ) {
      const b = atIndex(baseBlocks, bi);
      if (b) out.push(b);
      bi += 1;
      ci += 1;
      ki += 1;
      continue;
    }

    // Find the earliest sync point where both sides still hold base[nb] in order.
    let nb = bi;
    let nc = currBlocks.length;
    let nk = candBlocks.length;
    while (nb < baseBlocks.length) {
      const cm = currMatch[nb] ?? -1;
      const km = candMatch[nb] ?? -1;
      if (cm >= ci && km >= ki) {
        nc = cm;
        nk = km;
        break;
      }
      nb += 1;
    }

    const bKeys = baseKeys.slice(bi, nb);
    const cKeys = currKeys.slice(ci, nc);
    const kKeys = candKeys.slice(ki, nk);
    const cBlocks = currBlocks.slice(ci, nc);
    const kBlocks = candBlocks.slice(ki, nk);

    const startOut = out.length;

    if (sameBlockList(cKeys, bKeys)) {
      // Current left this region unchanged -> take candidate's edit/addition/deletion.
      for (const blk of kBlocks) out.push(blk);
    } else if (sameBlockList(kKeys, bKeys)) {
      // Candidate left this region unchanged -> take current's edit/addition/deletion.
      for (const blk of cBlocks) out.push(blk);
    } else if (sameBlockList(cKeys, kKeys)) {
      // Both sides produced the exact same blocks.
      for (const blk of cBlocks) out.push(blk);
    } else if (nb - bi === 1 && cBlocks.length === 1 && kBlocks.length === 1) {
      const baseSingle = atIndex(baseBlocks, bi);
      const currSingle = atIndex(cBlocks, 0);
      const candSingle = atIndex(kBlocks, 0);
      if (baseSingle && currSingle && candSingle) {
        const mergedSingle = mergeSamePlainParagraph(
          baseSingle,
          candSingle,
          currSingle,
        );
        if (mergedSingle) {
          out.push(mergedSingle);
        } else {
          out.push(currSingle);
          if (cKeys[0] !== kKeys[0]) out.push(candSingle);
        }
      }
    } else if (nb === bi) {
      // Pure addition in the same gap by both sides: place candidate's additions
      // before current's (deduped across sides by count) so bodyHoldsChanges(base, merged, live) is true.
      const kItems: Array<{ block: PMNode; key: string }> = [];
      for (let idx = 0; idx < kBlocks.length; idx += 1) {
        const blk = atIndex(kBlocks, idx);
        const key = atIndex(kKeys, idx);
        if (blk && key !== undefined) kItems.push({ block: blk, key });
      }
      const cItems: Array<{ block: PMNode; key: string }> = [];
      for (let idx = 0; idx < cBlocks.length; idx += 1) {
        const blk = atIndex(cBlocks, idx);
        const key = atIndex(cKeys, idx);
        if (blk && key !== undefined) cItems.push({ block: blk, key });
      }
      appendBothSidesDedupAcross(out, kItems, cItems);
    } else {
      // Conflict over a non-empty base span:
      // Drop blocks that one side left unchanged and the other side deleted,
      // and keep every changed/added block from both sides (deduped across sides by count).
      const unchangedCurrIdx = new Set<number>();
      const unchangedCandIdx = new Set<number>();
      for (let idx = bi; idx < nb; idx += 1) {
        const cm = currMatch[idx] ?? -1;
        const km = candMatch[idx] ?? -1;
        if (cm >= ci && cm < nc) unchangedCurrIdx.add(cm);
        if (km >= ki && km < nk) unchangedCandIdx.add(km);
      }
      const cItems: Array<{ block: PMNode; key: string }> = [];
      for (let idx = 0; idx < cBlocks.length; idx += 1) {
        if (unchangedCurrIdx.has(ci + idx)) continue;
        const blk = atIndex(cBlocks, idx);
        const key = atIndex(cKeys, idx);
        if (blk && key !== undefined) cItems.push({ block: blk, key });
      }
      const kItems: Array<{ block: PMNode; key: string }> = [];
      for (let idx = 0; idx < kBlocks.length; idx += 1) {
        if (unchangedCandIdx.has(ki + idx)) continue;
        const blk = atIndex(kBlocks, idx);
        const key = atIndex(kKeys, idx);
        if (blk && key !== undefined) kItems.push({ block: blk, key });
      }
      appendBothSidesDedupAcross(out, cItems, kItems);
    }

    for (let idx = startOut; idx < out.length; idx += 1) {
      changedIndexes.push(idx);
    }

    bi = nb;
    ci = nc;
    ki = nk;
  }

  const mergedContent =
    out.length > 0 ? docToNfm({ type: "doc", content: out }) : "";
  return {
    content: mergedContent,
    changedBlockIndexes: changedIndexes.length > 0 ? changedIndexes : [0],
  };
}
