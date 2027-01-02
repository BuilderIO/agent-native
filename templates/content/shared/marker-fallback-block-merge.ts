import { docToNfm, nfmToDoc, type PMNode } from "./nfm.js";

const MAX_MERGE_BLOCKS = 25_000;

function atIndex<T>(list: readonly T[], index: number): T | undefined {
  return index >= 0 && index < list.length ? list[index] : undefined;
}

function blockKey(block: PMNode): string {
  return JSON.stringify(block);
}

function isPlainParagraph(block: PMNode): boolean {
  if (block.type !== "paragraph" || block.attrs) return false;
  if (!block.content?.length) return true;
  return block.content.every(
    (node) => node.type === "text" && !node.marks && !node.attrs,
  );
}

function countKeys(keys: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of keys) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * Computes strictly monotonic O(N) block matches from `baseKeys` into
 * `sideKeys` by trimming common prefix/suffix and matching interior blocks
 * that are unique in both remaining slices. Returns `null` if any unique
 * interior block was moved out of order.
 */
function matchSideBlocks(
  baseKeys: readonly string[],
  sideKeys: readonly string[],
): number[] | null {
  const n = baseKeys.length;
  const m = sideKeys.length;
  const match = new Array<number>(n).fill(-1);

  let prefix = 0;
  while (prefix < n && prefix < m && baseKeys[prefix] === sideKeys[prefix]) {
    match[prefix] = prefix;
    prefix += 1;
  }

  let suffix = 0;
  while (
    prefix + suffix < n &&
    prefix + suffix < m &&
    baseKeys[n - 1 - suffix] === sideKeys[m - 1 - suffix]
  ) {
    match[n - 1 - suffix] = m - 1 - suffix;
    suffix += 1;
  }

  const baseEnd = n - suffix;
  const sideEnd = m - suffix;
  if (prefix >= baseEnd || prefix >= sideEnd) return match;

  const baseMidCount = new Map<string, number>();
  for (let i = prefix; i < baseEnd; i += 1) {
    const k = atIndex(baseKeys, i);
    if (k !== undefined) baseMidCount.set(k, (baseMidCount.get(k) ?? 0) + 1);
  }
  const sideMidIdx = new Map<string, number>();
  for (let j = prefix; j < sideEnd; j += 1) {
    const k = atIndex(sideKeys, j);
    if (k === undefined) continue;
    sideMidIdx.set(k, sideMidIdx.has(k) ? -2 : j);
  }

  let lastMatchedSide = prefix - 1;
  for (let i = prefix; i < baseEnd; i += 1) {
    const k = atIndex(baseKeys, i);
    if (k === undefined || baseMidCount.get(k) !== 1) continue;
    const j = sideMidIdx.get(k);
    if (j === undefined || j < 0) continue;
    // Out-of-order match means a block moved -> refuse to merge.
    if (j <= lastMatchedSide) return null;
    match[i] = j;
    lastMatchedSide = j;
  }
  return match;
}

/**
 * Strictly bounded block-level 3-way merge for the marker-fallback path.
 * Merges ONLY when both sides changed clearly separate plain-paragraph blocks
 * and every touched block is unique across base, candidate, and current.
 * Any repeated touched block, moved block, same-block edit, deletion vs edit,
 * structured/formatted block (lists, tables, headings, marks), or document
 * exceeding the work limit returns `null` so the caller preserves safely.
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

  if (
    baseBlocks.length > MAX_MERGE_BLOCKS ||
    candBlocks.length > MAX_MERGE_BLOCKS ||
    currBlocks.length > MAX_MERGE_BLOCKS
  ) {
    return null;
  }

  const baseKeys = baseBlocks.map(blockKey);
  const candKeys = candBlocks.map(blockKey);
  const currKeys = currBlocks.map(blockKey);

  const baseCount = countKeys(baseKeys);
  const candCount = countKeys(candKeys);
  const currCount = countKeys(currKeys);

  const currMatch = matchSideBlocks(baseKeys, currKeys);
  const candMatch = matchSideBlocks(baseKeys, candKeys);
  if (!currMatch || !candMatch) return null;

  const isUniqueTouchedKey = (key: string): boolean =>
    (baseCount.get(key) ?? 0) <= 1 &&
    (candCount.get(key) ?? 0) <= 1 &&
    (currCount.get(key) ?? 0) <= 1;

  const validateFreshInsertions = (
    blocks: readonly PMNode[],
    keys: readonly string[],
    otherKeysCount: Map<string, number>,
  ): boolean => {
    for (let idx = 0; idx < blocks.length; idx += 1) {
      const blk = atIndex(blocks, idx);
      const key = atIndex(keys, idx);
      if (!blk || key === undefined) return false;
      if (!isPlainParagraph(blk)) return false;
      if (!isUniqueTouchedKey(key)) return false;
      if ((baseCount.get(key) ?? 0) !== 0) return false;
      if ((otherKeysCount.get(key) ?? 0) !== 0) return false;
    }
    return true;
  };

  const validateReplacedBase = (
    start: number,
    end: number,
    survivingSideCount: Map<string, number>,
    editingSideCount: Map<string, number>,
  ): boolean => {
    for (let idx = start; idx < end; idx += 1) {
      const blk = atIndex(baseBlocks, idx);
      const key = atIndex(baseKeys, idx);
      if (!blk || key === undefined) return false;
      if (!isPlainParagraph(blk)) return false;
      if (!isUniqueTouchedKey(key)) return false;
      if ((survivingSideCount.get(key) ?? 0) !== 1) return false;
      // If the editing side still contains this key elsewhere, it was moved.
      if ((editingSideCount.get(key) ?? 0) !== 0) return false;
    }
    return true;
  };

  const out: PMNode[] = [];
  const changedIndexes: number[] = [];

  let bi = 0;
  let ci = 0;
  let ki = 0;
  const n = baseBlocks.length;

  while (bi < n || ci < currBlocks.length || ki < candBlocks.length) {
    // 1. Both sides hold base[bi] at their current cursors -> untouched anchor.
    if (bi < n && currMatch[bi] === ci && candMatch[bi] === ki) {
      const b = atIndex(baseBlocks, bi);
      if (b) out.push(b);
      bi += 1;
      ci += 1;
      ki += 1;
      continue;
    }

    // 2. Pure gap insertion(s) before an anchor (or at document end).
    const currAtAnchor =
      bi < n ? (currMatch[bi] ?? -1) >= ci : ci <= currBlocks.length;
    const candAtAnchor =
      bi < n ? (candMatch[bi] ?? -1) >= ki : ki <= candBlocks.length;
    if (currAtAnchor && candAtAnchor) {
      const targetC =
        bi < n ? (currMatch[bi] ?? currBlocks.length) : currBlocks.length;
      const targetK =
        bi < n ? (candMatch[bi] ?? candBlocks.length) : candBlocks.length;
      if (targetC > ci || targetK > ki) {
        const cIns = currBlocks.slice(ci, targetC);
        const cInsKeys = currKeys.slice(ci, targetC);
        const kIns = candBlocks.slice(ki, targetK);
        const kInsKeys = candKeys.slice(ki, targetK);
        if (
          !validateFreshInsertions(kIns, kInsKeys, currCount) ||
          !validateFreshInsertions(cIns, cInsKeys, candCount)
        ) {
          return null;
        }
        const startOut = out.length;
        // Candidate insertions before current insertions so bodyHoldsChanges(base, merged, live) holds.
        for (const blk of kIns) out.push(blk);
        for (const blk of cIns) out.push(blk);
        for (let idx = startOut; idx < out.length; idx += 1) {
          changedIndexes.push(idx);
        }
        ci = targetC;
        ki = targetK;
        continue;
      }
    }

    if (bi >= n) return null;

    // 3. Only candidate touched base[bi..] (current holds base[bi] at ci).
    if (currMatch[bi] === ci && candMatch[bi] === -1) {
      let nb = bi + 1;
      while (nb < n && (candMatch[nb] ?? -1) < ki) {
        nb += 1;
      }
      const nk =
        nb < n ? (candMatch[nb] ?? candBlocks.length) : candBlocks.length;
      // Current must have left every base block in [bi..nb) completely untouched
      // with no interleaved edits/insertions.
      for (let x = bi; x < nb; x += 1) {
        if (currMatch[x] !== ci + (x - bi)) return null;
      }
      if (nb < n && currMatch[nb] !== -1 && currMatch[nb] !== ci + (nb - bi)) {
        return null;
      }
      const kRepl = candBlocks.slice(ki, nk);
      const kReplKeys = candKeys.slice(ki, nk);
      if (
        !validateReplacedBase(bi, nb, currCount, candCount) ||
        !validateFreshInsertions(kRepl, kReplKeys, currCount)
      ) {
        return null;
      }
      const startOut = out.length;
      for (const blk of kRepl) out.push(blk);
      for (let idx = startOut; idx < out.length; idx += 1) {
        changedIndexes.push(idx);
      }
      ci += nb - bi;
      bi = nb;
      ki = nk;
      continue;
    }

    // 4. Only current touched base[bi..] (candidate holds base[bi] at ki).
    if (candMatch[bi] === ki && currMatch[bi] === -1) {
      let nb = bi + 1;
      while (nb < n && (currMatch[nb] ?? -1) < ci) {
        nb += 1;
      }
      const nc =
        nb < n ? (currMatch[nb] ?? currBlocks.length) : currBlocks.length;
      // Candidate must have left every base block in [bi..nb) completely untouched.
      for (let x = bi; x < nb; x += 1) {
        if (candMatch[x] !== ki + (x - bi)) return null;
      }
      if (nb < n && candMatch[nb] !== -1 && candMatch[nb] !== ki + (nb - bi)) {
        return null;
      }
      const cRepl = currBlocks.slice(ci, nc);
      const cReplKeys = currKeys.slice(ci, nc);
      if (
        !validateReplacedBase(bi, nb, candCount, currCount) ||
        !validateFreshInsertions(cRepl, cReplKeys, candCount)
      ) {
        return null;
      }
      const startOut = out.length;
      for (const blk of cRepl) out.push(blk);
      for (let idx = startOut; idx < out.length; idx += 1) {
        changedIndexes.push(idx);
      }
      ki += nb - bi;
      bi = nb;
      ci = nc;
      continue;
    }

    // Both sides touched the same block, or one deleted what the other kept
    // editing -> null. Same-paragraph typing is merged by document-intent-merge.
    return null;
  }

  const mergedContent =
    out.length > 0 ? docToNfm({ type: "doc", content: out }) : "";
  return {
    content: mergedContent,
    changedBlockIndexes: changedIndexes.length > 0 ? changedIndexes : [0],
  };
}

/**
 * Block-level merge for a page whose live copy still shows `candidateContent`:
 * where `currentContent` deleted blocks and the candidate edited them, the
 * edited blocks stay and the deleted ones it left alone go. Null when both
 * changed the same block, or when a changed block isn't unique. With
 * `keepDeleted`, a block the candidate deleted and `currentContent` edited
 * stays away and `setAside` says so; otherwise the edited one comes back.
 */
export function mergeKeepingEditedBlocks(args: {
  baseContent: string;
  candidateContent: string;
  currentContent: string;
  keepDeleted?: boolean;
}): {
  content: string;
  changedBlockIndexes: number[];
  setAside: boolean;
} | null {
  const read = (content: string) =>
    nfmToDoc(content).content.map((block) => ({ block, key: blockKey(block) }));
  let base: ReturnType<typeof read>;
  let candidate: ReturnType<typeof read>;
  let current: ReturnType<typeof read>;
  try {
    base = read(args.baseContent);
    candidate = read(args.candidateContent);
    current = read(args.currentContent);
  } catch {
    // coercion-ok: unparseable NFM returns null so caller preserves candidate in History
    return null;
  }
  const keysOf = (side: ReturnType<typeof read>) => side.map(({ key }) => key);
  const sides = [base, candidate, current];
  if (sides.some((side) => side.length > MAX_MERGE_BLOCKS)) return null;
  const candMatch = matchSideBlocks(keysOf(base), keysOf(candidate));
  const currMatch = matchSideBlocks(keysOf(base), keysOf(current));
  if (!candMatch || !currMatch) return null;
  const counts = sides.map((side) => countKeys(keysOf(side)));

  const out: PMNode[] = [];
  const changed: number[] = [];
  let setAside = false;
  let bi = 0;
  let ki = 0;
  let ci = 0;
  // Merges the stretch up to a block that all three still hold, or the end.
  const mergeStretch = (nb: number, nk: number, nc: number): boolean => {
    const were = base.slice(bi, nb);
    const edits = candidate.slice(ki, nk);
    const saved = current.slice(ci, nc);
    if (
      [...were, ...edits, ...saved].some(({ key }) =>
        counts.some((count) => (count.get(key) ?? 0) > 1),
      )
    )
      return false;
    const inBase = new Set(keysOf(were));
    const inEdits = new Set(keysOf(edits));
    const inSaved = new Set(keysOf(saved));
    const savedChange = saved.some(
      ({ key }) => !inBase.has(key) && !inEdits.has(key),
    );
    if (savedChange && edits.some(({ key }) => !inBase.has(key))) return false;
    // Both wrote the same new block, maybe in two places.
    if (
      args.keepDeleted &&
      edits.some(({ key }) => !inBase.has(key) && inSaved.has(key)) &&
      keysOf(edits).join() !== keysOf(saved).join()
    )
      return false;
    if (
      args.keepDeleted &&
      savedChange &&
      were.some(({ key }) => !inEdits.has(key) && !inSaved.has(key))
    ) {
      setAside = true;
      for (const { block } of edits) {
        changed.push(out.length);
        out.push(block);
      }
      return true;
    }
    const [kept, others] = savedChange ? [saved, inEdits] : [edits, inSaved];
    for (const { block, key } of kept) {
      if (inBase.has(key) && !others.has(key)) continue;
      changed.push(out.length);
      out.push(block);
    }
    return true;
  };
  for (const [index, { block }] of base.entries()) {
    const nk = atIndex(candMatch, index) ?? -1;
    const nc = atIndex(currMatch, index) ?? -1;
    if (nk < ki || nc < ci) continue;
    if (!mergeStretch(index, nk, nc)) return null;
    out.push(block);
    bi = index + 1;
    ki = nk + 1;
    ci = nc + 1;
  }
  if (!mergeStretch(base.length, candidate.length, current.length)) return null;
  return {
    content: out.length ? docToNfm({ type: "doc", content: out }) : "",
    changedBlockIndexes: changed.length ? changed : [0],
    setAside,
  };
}
