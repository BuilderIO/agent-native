import type { Node as PMNode } from "@tiptap/pm/model";
import { prosemirrorToYXmlFragment, updateYFragment } from "@tiptap/y-tiptap";
import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
} from "diff-match-patch";
import * as Y from "yjs";

// Granular Yjs patching for live-copy writes: applies each text diff hunk
// individually instead of `@tiptap/y-tiptap`'s single-span `simpleDiff`, so
// untouched text, marks, inline atoms, and concurrent peer edits between two
// changed places keep their original Yjs item identities. If a single block
// cannot be matched with certainty, fallback to `updateYFragment` is confined
// to that block only, never the whole page.

type Attrs = Record<string, unknown>;
type TextOp = { insert: string; attrs: Attrs };
type UpdateMeta = Parameters<typeof updateYFragment>[3];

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

function childKey(node: unknown): string {
  if (node instanceof Y.XmlText) return `T:${stableJson(node.toDelta())}`;
  if (node instanceof Y.XmlElement) {
    const attrs = stableJson(node.getAttributes());
    return `E:${node.nodeName}:${attrs}:[${node.toArray().map(childKey).join(",")}]`;
  }
  return `O:${String(node)}`;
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

function patchYText(liveText: Y.XmlText, targetText: Y.XmlText): boolean {
  const oldOps = parseDelta(liveText);
  const newOps = parseDelta(targetText);
  if (!oldOps || !newOps) return false;
  if (stableJson(oldOps) === stableJson(newOps)) return true;

  const oldStr = oldOps.map((o) => o.insert).join("");
  const newStr = newOps.map((o) => o.insert).join("");
  const diffs = new DiffMatchPatch().diff_main(oldStr, newStr);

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
  return true;
}

function syncAttrs(el: Y.XmlElement, target: Attrs): void {
  const cur = el.getAttributes();
  for (const [k, v] of Object.entries(target)) {
    if (k === "ychange") continue;
    if (v === null || v === undefined) {
      if (k in cur) el.removeAttribute(k);
    } else if (stableJson(cur[k]) !== stableJson(v)) {
      el.setAttribute(k, v as string);
    }
  }
  for (const k of Object.keys(cur)) {
    if (k !== "ychange" && target[k] === undefined) el.removeAttribute(k);
  }
}

function cloneYChild(node: unknown): Y.XmlElement | Y.XmlText {
  if (node instanceof Y.XmlText) {
    const copy = new Y.XmlText();
    copy.applyDelta(node.toDelta());
    return copy;
  }
  if (node instanceof Y.XmlElement) {
    const copy = new Y.XmlElement(node.nodeName);
    syncAttrs(copy, node.getAttributes());
    const kids = node.toArray().map(cloneYChild);
    if (kids.length > 0) copy.insert(0, kids);
    return copy;
  }
  throw new Error(`Unsupported Yjs XML child: ${String(node)}`);
}

function normalizedPMChildren(node: PMNode): Array<PMNode | null> {
  const out: Array<PMNode | null> = [];
  let inText = false;
  node.forEach((child) => {
    if (child.isText) {
      if (!inText) {
        out.push(null);
        inText = true;
      }
    } else {
      inText = false;
      out.push(child);
    }
  });
  return out;
}

function sameKind(a: unknown, b: unknown): boolean {
  return (
    (a instanceof Y.XmlText && b instanceof Y.XmlText) ||
    (a instanceof Y.XmlElement &&
      b instanceof Y.XmlElement &&
      a.nodeName === b.nodeName)
  );
}

function patchElement(
  doc: Y.Doc,
  liveEl: Y.XmlElement,
  targetEl: Y.XmlElement,
  pmNode: PMNode | null,
  meta: UpdateMeta,
): boolean {
  syncAttrs(liveEl, targetEl.getAttributes());
  const ok = patchChildren(doc, liveEl, targetEl, pmNode, meta);
  if (
    ok &&
    liveEl.toArray().map(childKey).join(",") ===
      targetEl.toArray().map(childKey).join(",")
  ) {
    return true;
  }
  if (pmNode) {
    updateYFragment(doc, liveEl, pmNode, meta);
    return true;
  }
  return false;
}

function patchChildren(
  doc: Y.Doc,
  liveParent: Y.XmlFragment | Y.XmlElement,
  targetParent: Y.XmlFragment | Y.XmlElement,
  pmParent: PMNode | null,
  meta: UpdateMeta,
): boolean {
  const liveKids = liveParent.toArray();
  const targetKids = targetParent.toArray();
  const rawPM = pmParent ? normalizedPMChildren(pmParent) : [];
  const pmKids =
    rawPM.length === targetKids.length ? rawPM : targetKids.map(() => null);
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
  const pmMid = pmKids.slice(prefix, pmKids.length - suffix);
  if (liveMid.length === 0 && targetMid.length === 0) return true;

  // Match identical unchanged middle children (e.g. an untouched paragraph or
  // inline mention between two changed spans) via key diff.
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

  const applyHunk = (
    at: number,
    del: readonly unknown[],
    ins: readonly unknown[],
    insPM: ReadonlyArray<PMNode | null>,
  ): boolean => {
    if (
      del.length === ins.length &&
      del.every((c, i) => sameKind(c, ins[i]))
    ) {
      for (let i = 0; i < del.length; i += 1) {
        const l = del[i];
        const t = ins[i];
        if (l instanceof Y.XmlText && t instanceof Y.XmlText) {
          if (!patchYText(l, t)) return false;
        } else if (l instanceof Y.XmlElement && t instanceof Y.XmlElement) {
          if (!patchElement(doc, l, t, insPM[i] ?? null, meta)) return false;
        }
      }
      return true;
    }
    if (del.length > 0) liveParent.delete(at, del.length);
    if (ins.length > 0) liveParent.insert(at, ins.map(cloneYChild));
    return true;
  };

  if (encLive === null || encTarget === null) {
    return applyHunk(prefix, liveMid, targetMid, pmMid);
  }

  let cursor = prefix;
  let oldOff = 0;
  let newOff = 0;
  let del: unknown[] = [];
  let ins: unknown[] = [];
  let insPM: Array<PMNode | null> = [];
  let hunkAt = prefix;

  const flush = (): boolean => {
    if (del.length === 0 && ins.length === 0) return true;
    const ok = applyHunk(hunkAt, del, ins, insPM);
    cursor = hunkAt + ins.length;
    del = [];
    ins = [];
    insPM = [];
    return ok;
  };

  for (const [op, chunk] of new DiffMatchPatch().diff_main(
    encLive,
    encTarget,
    false,
  )) {
    if (op === DIFF_EQUAL) {
      if (!flush()) return false;
      cursor += chunk.length;
      oldOff += chunk.length;
      newOff += chunk.length;
      continue;
    }
    if (del.length === 0 && ins.length === 0) hunkAt = cursor;
    if (op === DIFF_DELETE) {
      del.push(...liveMid.slice(oldOff, oldOff + chunk.length));
      oldOff += chunk.length;
    } else if (op === DIFF_INSERT) {
      ins.push(...targetMid.slice(newOff, newOff + chunk.length));
      insPM.push(...pmMid.slice(newOff, newOff + chunk.length));
      newOff += chunk.length;
    }
  }
  return flush();
}

/**
 * Updates `liveContainer` (a root `Y.XmlFragment` or a single `Y.XmlElement`)
 * to match `targetNode` while touching only minimal changed hunks. If a single
 * block cannot be matched with certainty, fallback to `updateYFragment` applies
 * only to that block, never to the whole page.
 */
export function patchYFragment(
  doc: Y.Doc,
  liveContainer: Y.XmlFragment | Y.XmlElement,
  targetNode: PMNode,
  meta: UpdateMeta = { mapping: new Map(), isOMark: new Map() },
): void {
  const scratch = new Y.Doc();
  try {
    const targetFragment = scratch.getXmlFragment("target");
    prosemirrorToYXmlFragment(targetNode, targetFragment);
    doc.transact(() => {
      if (liveContainer instanceof Y.XmlElement) {
        if (liveContainer.nodeName !== targetNode.type.name) {
          throw new Error(
            `Node name mismatch: expected ${liveContainer.nodeName}, got ${targetNode.type.name}`,
          );
        }
        syncAttrs(liveContainer, targetNode.attrs);
        const ok = patchChildren(
          doc,
          liveContainer,
          targetFragment,
          targetNode,
          meta,
        );
        if (
          !ok ||
          liveContainer.toArray().map(childKey).join(",") !==
            targetFragment.toArray().map(childKey).join(",")
        ) {
          updateYFragment(doc, liveContainer, targetNode, meta);
        }
        return;
      }
      if (!patchChildren(doc, liveContainer, targetFragment, targetNode, meta)) {
        updateYFragment(doc, liveContainer, targetNode, meta);
      }
    });
  } finally {
    scratch.destroy();
  }
}
