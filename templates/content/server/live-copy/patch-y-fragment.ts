/// <reference lib="es2022.intl" />

import type { Node as PMNode } from "@tiptap/pm/model";
import {
  initProseMirrorDoc,
  prosemirrorToYXmlFragment,
  updateYFragment,
} from "@tiptap/y-tiptap";
import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
  type Diff,
} from "diff-match-patch";
import * as Y from "yjs";

import { LIVE_BODY_FIELD } from "../../shared/live-body.js";

// Two-pass granular Yjs patching for live-copy writes:
// 1. Pass 1 aligns existing and target children in order (exact matches by key,
//    changed same-kind blocks by monotonic text similarity, then leftover
//    same-kind blocks between anchors), patches text and format hunks one by
//    one in place, deletes unpaired live children, and inserts empty
//    placeholders at unpaired target positions.
// 2. Pass 2 runs `@tiptap/y-tiptap`'s `updateYFragment` with fresh metadata.
//    Children already have equal lengths in the right order, so Pass 2 only
//    fills empty placeholders, syncs element attributes, and updates any text
//    Pass 1 skipped (non-string embeds or oversized text nodes).

type Attrs = Record<string, unknown>;
type TextOp = { insert: string; attrs: Attrs };

const MAX_GRANULAR_TEXT_CHARS = 10_000;
const MAX_ALIGN_CELLS = 40_000;
// Each cell looks up every distinct word of its live block. Limit the
// product before scoring, even for a gap that fits in the alignment table.
const MAX_WORD_LOOKUPS = 250_000;
class UseStandardPlan extends Error {}

// One allowance for the entire write, including all suggestion steps.
// Charge before diffing so even an abandoned scratch edit stays bounded.
function editBudget() {
  return {
    characters: 32_000,
    tokenPairs: 1_100_000,
    wordLookups: MAX_WORD_LOOKUPS,
    cells: MAX_ALIGN_CELLS,
  };
}
export type EditBudget = ReturnType<typeof editBudget>;

let totalOversizedTextFallbacks = 0;

type PatchStats = { oversizedTextFallbacks: number };

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

function cellAt(arr: Float64Array | Uint8Array, index: number): number {
  const value = itemAt(arr, index);
  if (value === undefined) {
    throw new RangeError(`Alignment table index ${index} out of bounds`);
  }
  return value;
}

function cleanAttrs(raw: unknown): Attrs {
  const out: Attrs = {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Attrs)) {
    if (k !== "ychange" && v !== null && v !== undefined) out[k] = v;
  }
  return out;
}

function stableJson(value: unknown): string {
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const entries = Object.entries(value as Attrs)
    .filter(([k, v]) => k !== "ychange" && v !== null && v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
}

function parseDelta(ytext: Y.XmlText): TextOp[] | null {
  const ops: TextOp[] = [];
  for (const item of ytext.toDelta() as unknown[]) {
    if (
      typeof item !== "object" ||
      item === null ||
      typeof (item as { insert?: unknown }).insert !== "string"
    ) {
      return null;
    }
    ops.push({
      insert: (item as { insert: string }).insert,
      attrs: cleanAttrs((item as { attributes?: unknown }).attributes),
    });
  }
  return ops;
}

function sliceOps(
  ops: readonly TextOp[],
  from: number,
  to: number,
): Array<{ text: string; attrs: Attrs }> {
  const out: Array<{ text: string; attrs: Attrs }> = [];
  let off = 0;
  for (const op of ops) {
    const end = off + op.insert.length;
    if (end > from && off < to) {
      const s = Math.max(from, off);
      const e = Math.min(to, end);
      out.push({ text: op.insert.slice(s - off, e - off), attrs: op.attrs });
    }
    off = end;
    if (off >= to) break;
  }
  return out;
}

function attrDiff(fromAttrs: Attrs, toAttrs: Attrs): Attrs | null {
  const diff: Attrs = {};
  let changed = false;
  for (const [k, v] of Object.entries(toAttrs)) {
    if (stableJson(fromAttrs[k]) !== stableJson(v)) {
      diff[k] = v;
      changed = true;
    }
  }
  for (const k of Object.keys(fromAttrs)) {
    if (!(k in toAttrs)) {
      diff[k] = null;
      changed = true;
    }
  }
  return changed ? diff : null;
}

// Segment only graphemes, never locale-dependent dictionary words. Keep
// marks, variation selectors and joined emoji on their base character.
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
const unspaced =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const MAX_TEXT_TOKENS = 1024;

function textTokens(text: string): string[] {
  const tokens: string[] = [];
  let run = "";
  let space = false;
  for (const { segment } of graphemes.segment(text)) {
    const isSpace = /^\s/u.test(segment);
    const word = /^[\p{L}\p{N}]/u.test(segment) && !unspaced.test(segment);
    if (run && (isSpace !== space || !(isSpace || word))) {
      tokens.push(run);
      run = "";
    }
    if (word || isSpace) run += segment;
    else tokens.push(segment);
    space = isSpace;
    if (tokens.length > MAX_TEXT_TOKENS) throw new UseStandardPlan();
  }
  if (run) tokens.push(run);
  if (tokens.length > MAX_TEXT_TOKENS) throw new UseStandardPlan();
  return tokens;
}

// Diff one code unit per token. Expanding the edits before applying them
// keeps all Yjs offsets and mark boundaries in the original UTF-16 units.
function textDiff(before: string, after: string, budget: EditBudget): Diff[] {
  const codes = new Map<string, string>();
  const dictionary: string[] = [];
  function encode(text: string) {
    return textTokens(text)
      .map((token) => {
        let code = codes.get(token);
        if (code === undefined) {
          code = String.fromCharCode(dictionary.length);
          dictionary.push(token);
          codes.set(token, code);
        }
        return code;
      })
      .join("");
  }
  const left = encode(before);
  const right = encode(after);
  budget.tokenPairs -= left.length * right.length;
  if (budget.tokenPairs < 0) throw new UseStandardPlan();
  const changes = makeDmp().diff_main(left, right, false);
  // An isolated character with both neighbours rewritten may now be part
  // of a different word (回家 → 大家). Treat both replacements as one.
  for (let i = changes.length - 3; i >= 2; i--) {
    const equal = itemAt(changes, i);
    const oldLeft = itemAt(changes, i - 2);
    const newLeft = itemAt(changes, i - 1);
    const oldRight = itemAt(changes, i + 1);
    const newRight = itemAt(changes, i + 2);
    if (
      equal?.[0] !== DIFF_EQUAL ||
      equal[1].length !== 1 ||
      oldLeft?.[0] !== DIFF_DELETE ||
      newLeft?.[0] !== DIFF_INSERT ||
      oldRight?.[0] !== DIFF_DELETE ||
      newRight?.[0] !== DIFF_INSERT
    )
      continue;
    const token = itemAt(dictionary, equal[1].charCodeAt(0));
    if (token && unspaced.test(token)) {
      oldLeft[1] += equal[1] + oldRight[1];
      newLeft[1] += equal[1] + newRight[1];
      changes.splice(i, 3);
    }
  }
  return changes.map(([op, keys]) => {
    const text = Array.from(keys, (key) => {
      const token = itemAt(dictionary, key.charCodeAt(0));
      if (token === undefined) throw new RangeError("Missing text token");
      return token;
    }).join("");
    return [op, text];
  });
}

function makeDmp(): DiffMatchPatch {
  const dmp = new DiffMatchPatch();
  // Deterministic: never vary output with machine load.
  dmp.Diff_Timeout = 0;
  return dmp;
}

function patchYText(
  liveText: Y.XmlText,
  targetText: Y.XmlText,
  stats: PatchStats,
  budget: EditBudget,
): void {
  const oldOps = parseDelta(liveText);
  const newOps = parseDelta(targetText);
  if (!oldOps || !newOps) return;
  if (stableJson(oldOps) === stableJson(newOps)) return;

  const oldStr = oldOps.map((o) => o.insert).join("");
  const newStr = newOps.map((o) => o.insert).join("");
  budget.characters -= oldStr.length + newStr.length;
  if (budget.characters < 0) throw new UseStandardPlan();
  if (oldStr.length + newStr.length > MAX_GRANULAR_TEXT_CHARS) {
    stats.oversizedTextFallbacks += 1;
    return;
  }

  const diffs = textDiff(oldStr, newStr, budget);
  let pos = 0;
  let oldOff = 0;
  let newOff = 0;
  let leftAttrs: Attrs = {};

  const insertText = (text: string) => {
    for (const piece of sliceOps(newOps, newOff, newOff + text.length)) {
      const attrs: Attrs = {};
      for (const k of Object.keys(leftAttrs)) {
        if (!(k in piece.attrs)) attrs[k] = null;
      }
      Object.assign(attrs, piece.attrs);
      if (Object.keys(attrs).length > 0) {
        liveText.insert(pos, piece.text, attrs);
      } else {
        liveText.insert(pos, piece.text);
      }
      pos += piece.text.length;
      leftAttrs = piece.attrs;
    }
    newOff += text.length;
  };

  for (let di = 0; di < diffs.length; di += 1) {
    const entry = itemAt(diffs, di);
    if (entry === undefined) break;
    const [op, text] = entry;
    if (op === DIFF_DELETE) {
      const next = itemAt(diffs, di + 1);
      if (next !== undefined && next[0] === DIFF_INSERT) {
        // Insert before deleting the replaced range so concurrent typing right
        // after the replaced word stays after the replacement regardless of
        // Yjs clientID ordering.
        insertText(next[1]);
        liveText.delete(pos, text.length);
        oldOff += text.length;
        di += 1;
        continue;
      }
      liveText.delete(pos, text.length);
      oldOff += text.length;
      continue;
    }
    if (op === DIFF_INSERT) {
      insertText(text);
      continue;
    }
    const oldSlices = sliceOps(oldOps, oldOff, oldOff + text.length);
    const newSlices = sliceOps(newOps, newOff, newOff + text.length);
    let oi = 0;
    let ni = 0;
    let oRem = itemAt(oldSlices, 0)?.text.length ?? 0;
    let nRem = itemAt(newSlices, 0)?.text.length ?? 0;
    let subOff = 0;
    while (oi < oldSlices.length && ni < newSlices.length) {
      const oSlice = itemAt(oldSlices, oi);
      const nSlice = itemAt(newSlices, ni);
      if (oSlice === undefined || nSlice === undefined) break;
      const step = Math.min(oRem, nRem);
      const delta = attrDiff(oSlice.attrs, nSlice.attrs);
      if (delta) liveText.format(pos + subOff, step, delta);
      leftAttrs = nSlice.attrs;
      subOff += step;
      oRem -= step;
      nRem -= step;
      if (oRem === 0) {
        oi += 1;
        oRem = itemAt(oldSlices, oi)?.text.length ?? 0;
      }
      if (nRem === 0) {
        ni += 1;
        nRem = itemAt(newSlices, ni)?.text.length ?? 0;
      }
    }
    pos += text.length;
    oldOff += text.length;
    newOff += text.length;
  }
}

function childKey(node: unknown): string {
  if (node instanceof Y.XmlText) return `T:${stableJson(node.toDelta())}`;
  if (node instanceof Y.XmlElement) {
    return `E:${node.nodeName}:${stableJson(node.getAttributes())}:[${node.toArray().map(childKey).join(",")}]`;
  }
  return `O:${String(node)}`;
}

function plainText(node: unknown): string {
  if (node instanceof Y.XmlText) return node.toString();
  if (node instanceof Y.XmlElement) {
    return node.toArray().map(plainText).join(" ");
  }
  return "";
}

function sameKind(a: unknown, b: unknown): boolean {
  return (
    (a instanceof Y.XmlText && b instanceof Y.XmlText) ||
    (a instanceof Y.XmlElement &&
      b instanceof Y.XmlElement &&
      a.nodeName === b.nodeName)
  );
}

// A list that split between items is not a split of one text block.
// Follow wrappers such as a quote or list item down to the text.
function hasSingleText(node: unknown): boolean {
  while (node instanceof Y.XmlElement && node.length === 1) {
    node = node.get(0);
  }
  return node instanceof Y.XmlText;
}

function indexText(text: string) {
  const counts = new Map<string, number>();
  const words = unspaced.test(text)
    ? textTokens(text).filter((token) => token.trim())
    : text.trim().split(/\s+/).filter(Boolean);
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
  return { text, counts, words, length: words.length };
}

function textSimilarity(
  left: ReturnType<typeof indexText>,
  right: ReturnType<typeof indexText>,
): number {
  const a = left.text;
  const b = right.text;
  if (a === b) return a.length > 0 ? 1 : 0;
  if (!a || !b) return 0;
  let shared = 0;
  for (const [word, count] of left.counts) {
    shared += Math.min(count, right.counts.get(word) ?? 0);
  }
  if (shared > 0) return (2 * shared) / (left.length + right.length);
  let pre = 0;
  const lim = Math.min(a.length, b.length);
  while (pre < lim && a[pre] === b[pre]) pre += 1;
  let suf = 0;
  while (pre + suf < lim && a[a.length - 1 - suf] === b[b.length - 1 - suf]) {
    suf += 1;
  }
  return (2 * (pre + suf)) / (a.length + b.length);
}

/**
 * Monotonic maximum-similarity alignment for a changed gap, followed by
 * in-order pairing of leftover same-kind siblings between anchored pairs.
 * An over-budget gap abandons the entire scratch plan, including any
 * sibling edits already made, so the standard writer can start cleanly.
 */
function alignGapIndices(
  budget: EditBudget,
  liveKids: readonly unknown[],
  targetKids: readonly unknown[],
  lStart: number,
  lEnd: number,
  tStart: number,
  tEnd: number,
): Array<[number, number]> {
  const m = lEnd - lStart;
  const n = tEnd - tStart;
  if (m === 0 || n === 0) return [];
  budget.cells -= m * n;
  if (budget.cells < 0) throw new UseStandardPlan();

  const liveTexts = Array.from({ length: m }, (_, i) =>
    indexText(plainText(itemAt(liveKids, lStart + i))),
  );
  const lookups = liveTexts.reduce(
    (sum, block) => sum + block.counts.size * n,
    0,
  );
  budget.wordLookups -= lookups;
  if (budget.wordLookups < 0) throw new UseStandardPlan();
  const targetTexts = Array.from({ length: n }, (_, j) =>
    indexText(plainText(itemAt(targetKids, tStart + j))),
  );

  const dp = new Float64Array((m + 1) * (n + 1));
  const choice = new Uint8Array((m + 1) * (n + 1));
  const cols = n + 1;

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      const idx = i * cols + j;
      let best = cellAt(dp, (i + 1) * cols + j);
      let pick = 1; // skip live[i]
      const skipTarget = cellAt(dp, i * cols + (j + 1));
      if (skipTarget > best) {
        best = skipTarget;
        pick = 2; // skip target[j]
      }
      if (
        sameKind(itemAt(liveKids, lStart + i), itemAt(targetKids, tStart + j))
      ) {
        const lText = itemAt(liveTexts, i);
        const tText = itemAt(targetTexts, j);
        if (lText !== undefined && tText !== undefined) {
          const sim = textSimilarity(lText, tText);
          if (sim > 0) {
            const take = sim + cellAt(dp, (i + 1) * cols + (j + 1));
            if (take >= best) {
              best = take;
              pick = 3; // pair (i, j)
            }
          }
        }
      }
      dp[idx] = best;
      choice[idx] = pick;
    }
  }

  const anchors: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    const pick = cellAt(choice, i * cols + j);
    if (pick === 3) {
      anchors.push([lStart + i, tStart + j]);
      i += 1;
      j += 1;
    } else if (pick === 2) {
      j += 1;
    } else {
      i += 1;
    }
  }

  // Only consider fragments between neighbouring matches. Look up repeated
  // words from the previous match forward, never by their first occurrence.
  for (const [k, anchor] of anchors.entries()) {
    const [li, tj] = anchor;
    const source = itemAt(liveTexts, li - lStart);
    const node = itemAt(liveKids, li);
    if (!source || !(node instanceof Y.XmlElement) || !hasSingleText(node))
      continue;
    const start = (itemAt(anchors, k - 1)?.[1] ?? tStart - 1) + 1;
    const end = itemAt(anchors, k + 1)?.[1] ?? tEnd;
    if (start === tj) continue;

    let first = tj;
    let includesMatch = false;
    let cursor = 0;
    let sharedWords = 0;
    let ordered = true;
    for (let j = start; j < end; j++) {
      const part = itemAt(targetTexts, j - tStart);
      if (!part || !hasSingleText(itemAt(targetKids, j))) continue;
      const shared = part.words.filter((word) => source.counts.has(word));
      if (!shared.length || shared.length * 2 < part.length) continue;
      first = Math.min(first, j);
      if (j === tj) includesMatch = true;
      sharedWords += shared.length;
      for (const word of shared) {
        const at = source.words.indexOf(word, cursor);
        if (at < 0) {
          ordered = false;
          break;
        }
        cursor = at + 1;
      }
    }
    // Two replacements can share words without partitioning the old text.
    if (!includesMatch || first === tj || sharedWords > source.length) continue;
    if (!ordered || !sameKind(node, itemAt(targetKids, first)))
      throw new UseStandardPlan();
    anchor[1] = first;
  }

  // Pair leftover same-kind siblings between anchored pairs in order so a fully
  // rewritten block is edited in place rather than deleted and re-inserted.
  const pairs: Array<[number, number]> = [];
  let curL = lStart;
  let curT = tStart;
  const fillLeftover = (endL: number, endT: number) => {
    const count = Math.min(endL - curL, endT - curT);
    for (let k = 0; k < count; k += 1) {
      if (sameKind(itemAt(liveKids, curL + k), itemAt(targetKids, curT + k))) {
        pairs.push([curL + k, curT + k]);
      }
    }
  };
  for (const [ai, aj] of anchors) {
    fillLeftover(ai, aj);
    pairs.push([ai, aj]);
    curL = ai + 1;
    curT = aj + 1;
  }
  fillLeftover(lEnd, tEnd);
  return pairs;
}

function patchAlignedChildren(
  liveParent: Y.XmlFragment | Y.XmlElement,
  targetParent: Y.XmlFragment | Y.XmlElement,
  stats: PatchStats,
  budget: EditBudget,
): void {
  const liveKids = liveParent.toArray();
  const targetKids = targetParent.toArray();
  if (liveKids.length === 0) return;

  if (liveKids.length === 1 && targetKids.length === 0) {
    const only = itemAt(liveKids, 0);
    if (only instanceof Y.XmlText) {
      // Match y-prosemirror issue 108: empty the Y.XmlText in place rather than
      // deleting the node so concurrent typing into the emptied block survives.
      if (only.length > 0) only.delete(0, only.length);
      return;
    }
  }

  const liveKeys = liveKids.map(childKey);
  const targetKeys = targetKids.map(childKey);

  let prefix = 0;
  const minLen = Math.min(liveKeys.length, targetKeys.length);
  while (
    prefix < minLen &&
    itemAt(liveKeys, prefix) === itemAt(targetKeys, prefix)
  ) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    prefix + suffix < minLen &&
    itemAt(liveKeys, liveKeys.length - 1 - suffix) ===
      itemAt(targetKeys, targetKeys.length - 1 - suffix)
  ) {
    suffix += 1;
  }

  const lMidEnd = liveKids.length - suffix;
  const tMidEnd = targetKids.length - suffix;
  if (prefix === lMidEnd && prefix === tMidEnd) return;

  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < prefix; i += 1) pairs.push([i, i]);

  const codes = new Map<string, string>();
  const encode = (keys: readonly string[]) => {
    let out = "";
    for (const key of keys) {
      let code = codes.get(key);
      if (!code) {
        if (codes.size >= 0xffff) return null;
        code = String.fromCharCode(codes.size + 1);
        codes.set(key, code);
      }
      out += code;
    }
    return out;
  };
  const encLive = encode(liveKeys.slice(prefix, lMidEnd));
  const encTarget = encode(targetKeys.slice(prefix, tMidEnd));

  if (encLive === null || encTarget === null) {
    pairs.push(
      ...alignGapIndices(
        budget,
        liveKids,
        targetKids,
        prefix,
        lMidEnd,
        prefix,
        tMidEnd,
      ),
    );
  } else {
    let oldOff = prefix;
    let newOff = prefix;
    let gapLStart = prefix;
    let gapTStart = prefix;
    let inGap = false;
    for (const [op, chunk] of makeDmp().diff_main(encLive, encTarget, false)) {
      if (op === DIFF_EQUAL) {
        if (inGap) {
          pairs.push(
            ...alignGapIndices(
              budget,
              liveKids,
              targetKids,
              gapLStart,
              oldOff,
              gapTStart,
              newOff,
            ),
          );
          inGap = false;
        }
        for (let k = 0; k < chunk.length; k += 1) {
          pairs.push([oldOff + k, newOff + k]);
        }
        oldOff += chunk.length;
        newOff += chunk.length;
      } else {
        if (!inGap) {
          gapLStart = oldOff;
          gapTStart = newOff;
          inGap = true;
        }
        if (op === DIFF_DELETE) oldOff += chunk.length;
        else if (op === DIFF_INSERT) newOff += chunk.length;
      }
    }
    if (inGap) {
      pairs.push(
        ...alignGapIndices(
          budget,
          liveKids,
          targetKids,
          gapLStart,
          oldOff,
          gapTStart,
          newOff,
        ),
      );
    }
  }

  for (let k = 0; k < suffix; k += 1) {
    pairs.push([lMidEnd + k, tMidEnd + k]);
  }

  // Patch every changed partner in place before structural alignment.
  const keptLive = new Set<number>();
  const pairedTarget = new Set<number>();
  for (const [li, ti] of pairs) {
    keptLive.add(li);
    pairedTarget.add(ti);
    if (itemAt(liveKeys, li) === itemAt(targetKeys, ti)) continue;
    const lChild = itemAt(liveKids, li);
    const tChild = itemAt(targetKids, ti);
    if (lChild instanceof Y.XmlText && tChild instanceof Y.XmlText) {
      patchYText(lChild, tChild, stats, budget);
    } else if (
      lChild instanceof Y.XmlElement &&
      tChild instanceof Y.XmlElement
    ) {
      patchAlignedChildren(lChild, tChild, stats, budget);
    }
  }

  // Delete unpaired live children from end to start.
  for (let li = liveKids.length - 1; li >= 0; li -= 1) {
    if (!keptLive.has(li)) liveParent.delete(li, 1);
  }

  // Insert empty placeholders at unpaired target positions so Pass 2 sees
  // equal lengths in the exact right order and only fills new/skipped nodes.
  for (let ti = 0; ti < targetKids.length; ti += 1) {
    if (pairedTarget.has(ti)) continue;
    const tChild = itemAt(targetKids, ti);
    if (tChild instanceof Y.XmlText) {
      liveParent.insert(ti, [new Y.XmlText()]);
    } else if (tChild instanceof Y.XmlElement) {
      liveParent.insert(ti, [new Y.XmlElement(tChild.nodeName)]);
    }
  }
}

/**
 * Updates `liveContainer` to match `targetNode` in two passes:
 * 1. Aligns matching children in order (exact by key, changed same-kind by
 *    monotonic text similarity, then leftover same-kind siblings), patches
 *    text/format hunks in place, removes unpaired live children, and inserts
 *    empty placeholders for newly added target children.
 * 2. Runs `updateYFragment` with fresh metadata to fill placeholders, sync
 *    element attributes, and handle any text skipped in Pass 1.
 */
export function patchScratchFragment(
  doc: Y.Doc,
  liveContainer: Y.XmlFragment | Y.XmlElement,
  targetNode: PMNode,
  budget = editBudget(),
): PatchStats {
  const stats: PatchStats = { oversizedTextFallbacks: 0 };
  const scratch = new Y.Doc();
  try {
    const targetFragment = scratch.getXmlFragment("target");
    prosemirrorToYXmlFragment(targetNode, targetFragment);
    doc.transact(() => {
      patchAlignedChildren(liveContainer, targetFragment, stats, budget);
      updateYFragment(doc, liveContainer, targetNode, {
        mapping: new Map(),
        isOMark: new Map(),
      });
    });
    if (stats.oversizedTextFallbacks > 0) {
      totalOversizedTextFallbacks += stats.oversizedTextFallbacks;
      console.info(
        `[content.live-body-writer] ${JSON.stringify({
          event: "patch_y_fragment_oversized_fallback",
          oversizedBlocks: stats.oversizedTextFallbacks,
          totalOversizedFallbacks: totalOversizedTextFallbacks,
          maxCombinedChars: MAX_GRANULAR_TEXT_CHARS,
        })}`,
      );
    }
    return stats;
  } finally {
    scratch.destroy();
  }
}

function textLeaves(doc: Y.Doc): Y.XmlText[] {
  const leaves: Y.XmlText[] = [];
  function visit(parent: Y.XmlFragment) {
    for (const child of parent.toArray()) {
      if (child instanceof Y.XmlText) leaves.push(child);
      else if (child instanceof Y.XmlElement) visit(child);
    }
  }
  visit(doc.getXmlFragment(LIVE_BODY_FIELD));
  return leaves;
}

export type LiveEditPlan = "granular" | "standard";

// A peer's unsent insertion targets a particular Y.XmlText. Recreating
// identical text under a new parent cannot recover that insertion. Compare
// identities on two copies of the same state, then publish just one update.
export function applyLiveEditPlan<T>(
  doc: Y.Doc,
  run: (
    scratch: Y.Doc,
    plan: LiveEditPlan,
    budget: EditBudget,
  ) => T | undefined,
  retryable: (stop: T) => boolean = () => true,
): { standard: boolean; stopped?: T } {
  const state = Y.encodeStateAsUpdate(doc);
  const granular = new Y.Doc();
  let standard: Y.Doc | undefined;
  try {
    Y.applyUpdate(granular, state);
    const original = textLeaves(granular);
    let stopped: T | undefined;
    let useStandard = false;
    try {
      stopped = run(granular, "granular", editBudget());
    } catch (error) {
      if (!(error instanceof UseStandardPlan)) throw error;
      useStandard = true;
    }
    if (stopped !== undefined && !retryable(stopped))
      return { standard: false, stopped };
    const remaining = new Set(textLeaves(granular));
    const needsStandard = useStandard || stopped !== undefined;
    let selected = granular;
    if (needsStandard || original.some((leaf) => !remaining.has(leaf))) {
      standard = new Y.Doc();
      Y.applyUpdate(standard, state);
      // Both traversals precede the edit, so positions identify the same leaves.
      const before = textLeaves(standard);
      const failure = run(standard, "standard", editBudget());
      if (failure !== undefined && needsStandard)
        return { standard: true, stopped: stopped ?? failure };
      const kept = new Set(textLeaves(standard));
      // A rejected scratch result must never displace a valid one.
      if (
        failure === undefined &&
        (needsStandard ||
          original.some((leaf, index) => {
            const counterpart = itemAt(before, index);
            return (
              !remaining.has(leaf) &&
              counterpart !== undefined &&
              kept.has(counterpart)
            );
          }))
      )
        selected = standard;
    }
    Y.applyUpdate(
      doc,
      Y.encodeStateAsUpdate(selected, Y.encodeStateVector(doc)),
    );
    return { standard: selected === standard };
  } finally {
    standard?.destroy();
    granular.destroy();
  }
}

export function patchYFragment(doc: Y.Doc, target: PMNode) {
  let stats: PatchStats = { oversizedTextFallbacks: 0 };
  const { standard } = applyLiveEditPlan(doc, (scratch, plan, budget) => {
    const fragment = scratch.getXmlFragment(LIVE_BODY_FIELD);
    if (plan === "standard") {
      const { meta } = initProseMirrorDoc(fragment, target.type.schema);
      updateYFragment(scratch, fragment, target, meta);
    } else {
      stats = patchScratchFragment(scratch, fragment, target, budget);
    }
    return undefined;
  });
  return { ...stats, standard };
}
