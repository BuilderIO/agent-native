import type { Node as PMNode } from "@tiptap/pm/model";
import { prosemirrorToYXmlFragment, updateYFragment } from "@tiptap/y-tiptap";
import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
  type Diff,
} from "diff-match-patch";
import * as Y from "yjs";

// Two-pass granular Yjs patching for live-copy writes:
// 1. Pass 1 aligns existing and target blocks in order (exact matches by key,
//    changed same-kind blocks by text similarity) and applies text and format
//    hunks one by one inside each aligned block without ever deleting or
//    inserting a block.
// 2. Pass 2 runs `@tiptap/y-tiptap`'s `updateYFragment` with fresh metadata.
//    Aligned blocks already match, so it only handles real additions,
//    removals, attribute updates, node-type changes, and any block Pass 1
//    skipped (such as non-string embeds or oversized text nodes).

type Attrs = Record<string, unknown>;
type TextOp = { insert: string; attrs: Attrs };

const MAX_GRANULAR_TEXT_CHARS = 20_000;
const MAX_ALIGN_GAP = 32;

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

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

/** Keeps UTF-16 surrogate pairs (e.g. emoji) whole across diff boundaries. */
function keepSurrogatePairsWhole(raw: readonly Diff[]): Diff[] {
  const diffs: Diff[] = raw.map(([op, text]) => [op, text]);
  for (let i = 0; i < diffs.length; i += 1) {
    const cur = diffs[i];
    if (!cur || cur[0] !== DIFF_EQUAL || cur[1].length === 0) continue;
    if (isHighSurrogate(cur[1].charCodeAt(cur[1].length - 1))) {
      const ch = cur[1].slice(-1);
      cur[1] = cur[1].slice(0, -1);
      diffs.splice(i + 1, 0, [DIFF_DELETE, ch], [DIFF_INSERT, ch]);
    }
    if (cur[1].length > 0 && isLowSurrogate(cur[1].charCodeAt(0))) {
      const ch = cur[1].slice(0, 1);
      cur[1] = cur[1].slice(1);
      diffs.splice(i, 0, [DIFF_DELETE, ch], [DIFF_INSERT, ch]);
      i += 2;
    }
  }
  return diffs.filter(([, text]) => text.length > 0);
}

function makeDmp(): DiffMatchPatch {
  const dmp = new DiffMatchPatch();
  // Deterministic: never vary output with machine load.
  dmp.Diff_Timeout = 0;
  return dmp;
}

function patchYText(liveText: Y.XmlText, targetText: Y.XmlText): void {
  const oldOps = parseDelta(liveText);
  const newOps = parseDelta(targetText);
  if (!oldOps || !newOps) return;
  if (stableJson(oldOps) === stableJson(newOps)) return;

  const oldStr = oldOps.map((o) => o.insert).join("");
  const newStr = newOps.map((o) => o.insert).join("");
  if (oldStr.length + newStr.length > MAX_GRANULAR_TEXT_CHARS) return;

  const diffs = keepSurrogatePairsWhole(makeDmp().diff_main(oldStr, newStr));
  let pos = 0;
  let oldOff = 0;
  let newOff = 0;
  let leftAttrs: Attrs = {};

  for (const [op, text] of diffs) {
    if (op === DIFF_DELETE) {
      liveText.delete(pos, text.length);
      oldOff += text.length;
      continue;
    }
    if (op === DIFF_INSERT) {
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
      continue;
    }
    const oldSlices = sliceOps(oldOps, oldOff, oldOff + text.length);
    const newSlices = sliceOps(newOps, newOff, newOff + text.length);
    let oi = 0;
    let ni = 0;
    let oRem = oldSlices[0]?.text.length ?? 0;
    let nRem = newSlices[0]?.text.length ?? 0;
    let subOff = 0;
    while (oi < oldSlices.length && ni < newSlices.length) {
      const oSlice = oldSlices[oi];
      const nSlice = newSlices[ni];
      if (!oSlice || !nSlice) break;
      const step = Math.min(oRem, nRem);
      const delta = attrDiff(oSlice.attrs, nSlice.attrs);
      if (delta) liveText.format(pos + subOff, step, delta);
      leftAttrs = nSlice.attrs;
      subOff += step;
      oRem -= step;
      nRem -= step;
      if (oRem === 0) oRem = oldSlices[++oi]?.text.length ?? 0;
      if (nRem === 0) nRem = newSlices[++ni]?.text.length ?? 0;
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

function textSimilarity(a: string, b: string): number {
  if (a === b) return a.length > 0 ? 1 : 0;
  if (!a || !b) return 0;
  const wordsA = a.trim().split(/\s+/).filter(Boolean);
  const wordsB = b.trim().split(/\s+/).filter(Boolean);
  const counts = new Map<string, number>();
  for (const w of wordsA) counts.set(w, (counts.get(w) ?? 0) + 1);
  let shared = 0;
  for (const w of wordsB) {
    const n = counts.get(w) ?? 0;
    if (n > 0) {
      shared += 1;
      counts.set(w, n - 1);
    }
  }
  if (shared > 0) return (2 * shared) / (wordsA.length + wordsB.length);
  let pre = 0;
  const lim = Math.min(a.length, b.length);
  while (pre < lim && a[pre] === b[pre]) pre += 1;
  let suf = 0;
  while (pre + suf < lim && a[a.length - 1 - suf] === b[b.length - 1 - suf]) {
    suf += 1;
  }
  return (2 * (pre + suf)) / (a.length + b.length);
}

/** Monotonic maximum-similarity alignment for a changed gap of same-kind nodes. */
function alignGap(
  liveGap: readonly unknown[],
  targetGap: readonly unknown[],
): Array<[unknown, unknown]> {
  const m = liveGap.length;
  const n = targetGap.length;
  if (m === 0 || n === 0) return [];
  if (m === 1 && n === 1) {
    return sameKind(liveGap[0], targetGap[0])
      ? [[liveGap[0], targetGap[0]]]
      : [];
  }
  if (m > MAX_ALIGN_GAP || n > MAX_ALIGN_GAP) {
    const pairs: Array<[unknown, unknown]> = [];
    for (let i = 0; i < Math.min(m, n); i += 1) {
      if (sameKind(liveGap[i], targetGap[i])) pairs.push([liveGap[i], targetGap[i]]);
    }
    return pairs;
  }
  const liveTexts = liveGap.map(plainText);
  const targetTexts = targetGap.map(plainText);
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );
  const choice: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );
  for (let i = m - 1; i >= 0; i -= 1) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    const cRow = choice[i];
    if (!row || !nextRow || !cRow) continue;
    for (let j = n - 1; j >= 0; j -= 1) {
      let best = nextRow[j] ?? 0;
      let pick = 1; // skip live[i]
      const skipTarget = row[j + 1] ?? 0;
      if (skipTarget > best) {
        best = skipTarget;
        pick = 2; // skip target[j]
      }
      if (sameKind(liveGap[i], targetGap[j])) {
        const sim = textSimilarity(liveTexts[i] ?? "", targetTexts[j] ?? "");
        if (sim > 0) {
          const take = sim + (nextRow[j + 1] ?? 0);
          // Strict `>` on skip keeps tie-breaking deterministic toward earlier matches.
          if (take >= best) {
            best = take;
            pick = 3; // pair (i, j)
          }
        }
      }
      row[j] = best;
      cRow[j] = pick;
    }
  }
  const pairs: Array<[unknown, unknown]> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    const pick = choice[i]?.[j] ?? 1;
    if (pick === 3) {
      pairs.push([liveGap[i], targetGap[j]]);
      i += 1;
      j += 1;
    } else if (pick === 2) {
      j += 1;
    } else {
      i += 1;
    }
  }
  return pairs;
}

function patchAlignedChildren(
  liveParent: Y.XmlFragment | Y.XmlElement,
  targetParent: Y.XmlFragment | Y.XmlElement,
): void {
  const liveKids = liveParent.toArray();
  const targetKids = targetParent.toArray();
  const liveKeys = liveKids.map(childKey);
  const targetKeys = targetKids.map(childKey);

  let prefix = 0;
  const minLen = Math.min(liveKeys.length, targetKeys.length);
  while (prefix < minLen && liveKeys[prefix] === targetKeys[prefix]) prefix += 1;
  let suffix = 0;
  while (
    prefix + suffix < minLen &&
    liveKeys[liveKeys.length - 1 - suffix] ===
      targetKeys[targetKeys.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const liveMid = liveKids.slice(prefix, liveKids.length - suffix);
  const targetMid = targetKids.slice(prefix, targetKids.length - suffix);
  if (liveMid.length === 0 || targetMid.length === 0) return;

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
  const encLive = encode(liveKeys.slice(prefix, liveKeys.length - suffix));
  const encTarget = encode(targetKeys.slice(prefix, targetKeys.length - suffix));

  const patchGap = (lGap: readonly unknown[], tGap: readonly unknown[]) => {
    for (const [lChild, tChild] of alignGap(lGap, tGap)) {
      if (lChild instanceof Y.XmlText && tChild instanceof Y.XmlText) {
        patchYText(lChild, tChild);
      } else if (
        lChild instanceof Y.XmlElement &&
        tChild instanceof Y.XmlElement
      ) {
        patchAlignedChildren(lChild, tChild);
      }
    }
  };

  if (encLive === null || encTarget === null) {
    patchGap(liveMid, targetMid);
    return;
  }

  let oldOff = 0;
  let newOff = 0;
  let lGap: unknown[] = [];
  let tGap: unknown[] = [];
  for (const [op, chunk] of makeDmp().diff_main(encLive, encTarget, false)) {
    if (op === DIFF_EQUAL) {
      patchGap(lGap, tGap);
      lGap = [];
      tGap = [];
      oldOff += chunk.length;
      newOff += chunk.length;
    } else if (op === DIFF_DELETE) {
      lGap.push(...liveMid.slice(oldOff, oldOff + chunk.length));
      oldOff += chunk.length;
    } else if (op === DIFF_INSERT) {
      tGap.push(...targetMid.slice(newOff, newOff + chunk.length));
      newOff += chunk.length;
    }
  }
  patchGap(lGap, tGap);
}

/**
 * Updates `liveContainer` to match `targetNode` in two passes:
 * 1. Aligns matching blocks in order (exact matches by key, changed same-kind
 *    blocks by text similarity) and patches text/format hunks in place without
 *    deleting or inserting blocks.
 * 2. Runs `updateYFragment` with fresh metadata to handle real block
 *    additions, removals, attribute updates, and any block Pass 1 skipped.
 */
export function patchYFragment(
  doc: Y.Doc,
  liveContainer: Y.XmlFragment | Y.XmlElement,
  targetNode: PMNode,
): void {
  const scratch = new Y.Doc();
  try {
    const targetFragment = scratch.getXmlFragment("target");
    prosemirrorToYXmlFragment(targetNode, targetFragment);
    doc.transact(() => {
      patchAlignedChildren(liveContainer, targetFragment);
      updateYFragment(doc, liveContainer, targetNode, {
        mapping: new Map(),
        isOMark: new Map(),
      });
    });
  } finally {
    scratch.destroy();
  }
}
