import {
  initProseMirrorDoc,
  updateYFragment,
  yXmlFragmentToProseMirrorRootNode,
} from "@tiptap/y-tiptap";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { commentAnchorTextOf } from "../../shared/comment-reanchor.js";
import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import { LIVE_BODY_FIELD, materializeLiveBody } from "../../shared/live-body.js";
import { nfmToDoc } from "../../shared/nfm.js";
import { APPLY_SUGGESTION_EDIT } from "./apply-suggestion-edit.js";
import { patchYFragment } from "./patch-y-fragment.js";
import { tasks } from "./tasks.js";

const schema = createContentEditorStructuralSchema();
const MAX_STATE_BYTES = 4 * 1024 * 1024;

type LiveCopySeedResult = {
  kind: "changed" | "unchanged" | "failed";
  state?: Uint8Array;
  text?: string;
  update?: Uint8Array;
  reason?: string;
};

function must<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to be defined`);
  }
  return value;
}

async function runTask(
  name: "liveCopy.seed" | "liveCopy.apply" | "liveCopy.edit",
  input: Record<string, unknown>,
): Promise<LiveCopySeedResult> {
  const fn = tasks[name] as (
    arg: Record<string, unknown>,
  ) => Promise<LiveCopySeedResult>;
  return fn({ field: LIVE_BODY_FIELD, maxStateBytes: MAX_STATE_BYTES, ...input });
}

function docMarkdown(doc: Y.Doc): string {
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
    const body = materializeLiveBody(copy);
    if (body.kind !== "body") throw new Error(`Live body is ${body.kind}`);
    return body.markdown;
  } finally {
    copy.destroy();
  }
}

function paragraphTexts(doc: Y.Doc): string[] {
  const root = yXmlFragmentToProseMirrorRootNode(
    doc.getXmlFragment(LIVE_BODY_FIELD),
    schema,
  );
  const out: string[] = [];
  root.forEach((child) => out.push(child.textContent));
  return out;
}

function paragraphText(doc: Y.Doc, blockIndex: number): string {
  return must(paragraphTexts(doc)[blockIndex], `paragraph[${blockIndex}]`);
}

function spliceParagraph(
  doc: Y.Doc,
  blockIndex: number,
  from: number,
  to: number,
  insert: string,
): Uint8Array {
  const sv = Y.encodeStateVector(doc);
  const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
  const el = frag.get(blockIndex);
  if (!(el instanceof Y.XmlElement)) {
    throw new Error(`Expected Y.XmlElement at block ${blockIndex}`);
  }
  const child = el.get(0);
  if (!(child instanceof Y.XmlText)) {
    throw new Error(`Expected Y.XmlText inside block ${blockIndex}`);
  }
  doc.transact(() => {
    if (to > from) child.delete(from, to - from);
    if (insert.length > 0) child.insert(from, insert);
  });
  return Y.encodeStateAsUpdate(doc, sv);
}

/**
 * Runs one concurrent structural scenario against BOTH `main` (`updateYFragment`)
 * and `patch` (`patchYFragment`): server starts at `initial`, a peer edits
 * `peerBlock` (unsent), server updates to `target`, then both Yjs updates merge.
 */
function comparePatchVsMain(args: {
  initial: string;
  target: string;
  peerEdit: (peer: Y.Doc) => Uint8Array;
}): { main: string[]; patch: string[]; mainMd: string; patchMd: string } {
  const runOne = (usePatch: boolean) => {
    const server = new Y.Doc();
    const frag = server.getXmlFragment(LIVE_BODY_FIELD);
    const initNode = schema.nodeFromJSON(nfmToDoc(args.initial));
    const { meta: initMeta } = initProseMirrorDoc(frag, schema);
    updateYFragment(server, frag, initNode, initMeta);

    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(server));

    const peerUpdate = args.peerEdit(peer);

    const sv = Y.encodeStateVector(server);
    const targetNode = schema.nodeFromJSON(nfmToDoc(args.target));
    if (usePatch) {
      patchYFragment(server, frag, targetNode);
    } else {
      const { meta } = initProseMirrorDoc(frag, schema);
      updateYFragment(server, frag, targetNode, meta);
    }
    const serverUpdate = Y.encodeStateAsUpdate(server, sv);

    Y.applyUpdate(server, peerUpdate);
    Y.applyUpdate(peer, serverUpdate);
    const md = docMarkdown(server);
    expect(docMarkdown(peer)).toBe(md);
    const paras = paragraphTexts(server);
    server.destroy();
    peer.destroy();
    return { paras, md };
  };
  const m = runOne(false);
  const p = runOne(true);
  return { main: m.paras, patch: p.paras, mainMd: m.md, patchMd: p.md };
}

function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type GeneratedSuiteStats = {
  runs: number;
  failures: number;
  firstFailure?: Record<string, unknown>;
  agentApplied: number;
  agentRefused: number;
  structuralApplied: number;
  restoresApplied: number;
  appendsApplied: number;
  flagOffSwitches: number;
  tabsClosed: number;
};

/**
 * Generated multi-tab live-copy simulation using the real `tasks` handlers and
 * real `Y.Doc`s: 2 and 3 tabs, delayed/out-of-order/repeated updates, agent
 * edits from fresh and stale bases in 1 and 2 places, structural agent edits
 * (edit+add-after, edit+remove-next, split, add-before+edit) with concurrent
 * typing/deleting in the changed block, History restore (`replace-body`),
 * `append-body`, a tab closing mid-run, and the live-copy flag turning off.
 */
export async function runGeneratedLiveCopyChains(
  count: number,
  seedOffset = 1,
): Promise<GeneratedSuiteStats> {
  const P0 = "aone atwo bone btwo cone ctwo done dtwo";
  const P1 = "eone etwo fone ftwo gone gtwo";
  const P2 = "hone htwo ione itwo";
  const seed = await runTask("liveCopy.seed", {
    state: null,
    source: `${P0}\n\n${P1}\n\n${P2}`,
  });
  if (seed.kind !== "changed") {
    throw new Error(`Seed failed: ${JSON.stringify(seed)}`);
  }
  const initialState = must(seed.state, "seed.state");
  const initialText = must(seed.text, "seed.text");

  const stats: GeneratedSuiteStats = {
    runs: 0,
    failures: 0,
    agentApplied: 0,
    agentRefused: 0,
    structuralApplied: 0,
    restoresApplied: 0,
    appendsApplied: 0,
    flagOffSwitches: 0,
    tabsClosed: 0,
  };

  for (let n = 0; n < count; n += 1) {
    const r = makeRng(seedOffset * 1_000_000 + n);
    const tabCount = r() < 0.5 ? 2 : 3;
    const docs = Array.from({ length: tabCount }, () => {
      const d = new Y.Doc();
      Y.applyUpdate(d, initialState);
      return d;
    });
    const closed = Array.from({ length: tabCount }, () => false);
    let state = initialState;
    let sql = initialText;
    let liveCopyEnabled = true;
    const history: string[] = [initialText];
    const out: Uint8Array[][] = Array.from({ length: tabCount }, () => []);
    const inn: Uint8Array[][] = Array.from({ length: tabCount }, () => []);
    const own: string[][] =
      tabCount === 2
        ? [
            ["aone", "btwo", "cone", "eone", "ftwo"],
            ["atwo", "bone", "dtwo", "etwo", "gone"],
          ]
        : [
            ["aone", "btwo", "eone"],
            ["atwo", "bone", "etwo"],
            ["cone", "dtwo", "ftwo", "gone"],
          ];
    const present = new Map<string, boolean>();
    for (const w of own.flat()) present.set(w, true);
    const typedExtra: string[] = [];
    const agentWant: string[] = [];
    const appendWant: string[] = [];
    let agentN = 0;
    let structuralDone = false;
    let didSplit = false;
    let restoredSnapshot: string | null = null;
    type PendingRetype = {
      w: string;
      b: number;
      i: number;
      rel: Y.RelativePosition;
    };
    const pend: Array<PendingRetype | null> = Array.from(
      { length: tabCount },
      () => null,
    );

    const getYText = (t: number, b: number): Y.XmlText | null => {
      const frag = docs[t]?.getXmlFragment(LIVE_BODY_FIELD);
      if (!frag || b >= frag.length) return null;
      const el = frag.get(b);
      if (!(el instanceof Y.XmlElement)) return null;
      const first = el.get(0);
      return first instanceof Y.XmlText ? first : null;
    };

    const findBlockWith = (doc: Y.Doc, token: string): number => {
      const paras = paragraphTexts(doc);
      return paras.findIndex((p) => p.includes(token));
    };

    const act = (t: number) => {
      if (closed[t]) return;
      const doc = docs[t];
      if (!doc) return;
      const p = pend[t];
      if (p) {
        const abs = Y.createAbsolutePositionFromRelativePosition(p.rel, doc);
        const yt = getYText(t, p.b);
        if (!abs || !yt) {
          pend[t] = null;
          return;
        }
        const ch = p.w[p.i] ?? "";
        const update = spliceParagraph(doc, p.b, abs.index, abs.index, ch);
        out[t]?.push(update);
        p.rel = Y.createRelativePositionFromTypeIndex(yt, abs.index + 1, -1);
        p.i += 1;
        if (p.i === p.w.length) {
          present.set(p.w, true);
          pend[t] = null;
        }
        return;
      }
      // Occasionally append a fresh unique user token at the end of a paragraph
      // (including paragraphs that structural agent edits also touch).
      if (r() < 0.15 && typedExtra.length < 2) {
        const paras = paragraphTexts(doc);
        const targetIdx = Math.min(paras.length - 1, r() < 0.5 ? 0 : 1);
        const line = paras[targetIdx];
        if (line !== undefined && getYText(t, targetIdx)) {
          const tok = `USR${n}_${t}_${typedExtra.length}`;
          const update = spliceParagraph(
            doc,
            targetIdx,
            line.length,
            line.length,
            ` ${tok}`,
          );
          out[t]?.push(update);
          typedExtra.push(tok);
          return;
        }
      }
      const words = own[t];
      if (!words || words.length === 0) return;
      const w = words[Math.floor(r() * words.length)];
      if (!w) return;
      const b = findBlockWith(doc, w);
      if (b < 0) return;
      const s = paragraphText(doc, b);
      const at = s.indexOf(w);
      if (present.get(w) && at >= 0) {
        const update = spliceParagraph(doc, b, at, at + w.length, "");
        out[t]?.push(update);
        present.set(w, false);
        const yt = getYText(t, b);
        if (yt && r() < 0.75) {
          pend[t] = {
            w,
            b,
            i: 0,
            rel: Y.createRelativePositionFromTypeIndex(yt, at, -1),
          };
        }
      }
    };

    const flush = async (t: number) => {
      if (closed[t]) return;
      const queue = out[t];
      if (!queue || queue.length === 0) return;
      const batch = queue.splice(0);
      const merged = Y.mergeUpdates(batch);
      if (liveCopyEnabled) {
        const applied = await runTask("liveCopy.apply", {
          state,
          update: merged,
        });
        if (applied.kind === "failed") {
          throw new Error(`apply failed: ${JSON.stringify(applied)}`);
        }
        if (applied.kind === "changed" && applied.state && applied.text) {
          state = applied.state;
          sql = applied.text;
          history.push(sql);
        }
      } else {
        const tabDoc = docs[t];
        if (tabDoc) sql = docMarkdown(tabDoc);
      }
      for (let peer = 0; peer < tabCount; peer += 1) {
        if (peer === t || closed[peer]) continue;
        inn[peer]?.push(merged);
        if (r() < 0.25) inn[peer]?.push(merged);
      }
    };

    const recv = (t: number) => {
      if (closed[t]) return;
      const queue = inn[t];
      if (!queue || queue.length === 0) return;
      const pick = r() < 0.2 ? Math.floor(r() * queue.length) : 0;
      const [update] = queue.splice(pick, 1);
      const tabDoc = docs[t];
      if (update && tabDoc) Y.applyUpdate(tabDoc, update);
    };

    const agentEdit = async () => {
      if (!liveCopyEnabled || agentN >= 2) return;
      const stale = r() < 0.5;
      const base = stale
        ? (history[Math.max(0, history.length - 1 - Math.floor(r() * 3))] ?? sql)
        : sql;
      agentN += 1;
      const m = `AGENT${agentN}`;
      const twoPlaces = r() < 0.65;
      let cand = base;
      const ranges: Array<{ start: number; end: number }> = [];
      const rep = (find: string, to: string): boolean => {
        const i = base.indexOf(find);
        if (i < 0) return false;
        cand = cand.replace(find, to);
        ranges.push({ start: i, end: i + find.length });
        return true;
      };
      const firstFind = agentN === 1 ? "ctwo" : "fone";
      const secondFind = agentN === 1 ? "done" : "gtwo";
      const want: string[] = [];
      if (!rep(firstFind, `${m}x`)) return;
      want.push(`${m}x`);
      if (twoPlaces) {
        if (!rep(secondFind, `${m}y`)) return;
        want.push(`${m}y`);
      }
      const res = await runTask("liveCopy.edit", {
        state,
        edit: "rebase-body",
        input: { base, candidate: cand, authored: ranges },
      });
      if (res.kind === "failed") {
        stats.agentRefused += 1;
        return;
      }
      if (res.kind === "changed" && res.state && res.text && res.update) {
        state = res.state;
        sql = res.text;
        history.push(sql);
        agentWant.push(...want);
        stats.agentApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!closed[t]) inn[t]?.push(res.update);
        }
      }
    };

    // Structural agent edits (edit+add-after, edit+remove-next, add-before+edit)
    // while tabs may have unsent typing/deletions inside the changed block.
    const structuralEdit = async () => {
      if (!liveCopyEnabled || structuralDone) return;
      const blocks = sql.split("\n\n");
      if (blocks.length < 3) return;
      const p1 = blocks[1];
      if (!p1 || !p1.includes("fone")) return;
      structuralDone = true;
      const kind = n % 4;
      if (kind === 3) didSplit = true;
      const tag = `STR${n}`;
      const editedP1 = p1.replace("fone", tag);
      const splitAt = editedP1.indexOf(tag);
      const nextBlocks =
        kind === 0
          ? [blocks[0], editedP1, `Added after ${tag}`, ...blocks.slice(2)]
          : kind === 1
            ? [blocks[0], editedP1, ...blocks.slice(3)]
            : kind === 2
              ? [blocks[0], `Added before ${tag}`, editedP1, ...blocks.slice(2)]
              : [
                  blocks[0],
                  editedP1.slice(0, splitAt + tag.length).trim(),
                  editedP1.slice(splitAt + tag.length).trim() || `Split tail ${tag}`,
                  ...blocks.slice(2),
                ];
      const candidate = nextBlocks.join("\n\n");
      const res = await runTask("liveCopy.edit", {
        state,
        edit: "replace-body",
        input: { content: candidate, expected: sql },
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        state = res.state;
        sql = res.text;
        history.push(sql);
        agentWant.push(tag);
        stats.structuralApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!closed[t]) inn[t]?.push(res.update);
        }
      }
    };

    const doAppend = async () => {
      if (!liveCopyEnabled || appendWant.length >= 1) return;
      const marker = `APP${n}`;
      const res = await runTask("liveCopy.edit", {
        state,
        edit: "append-body",
        input: { blocks: `Appended ${marker}.` },
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        state = res.state;
        sql = res.text;
        history.push(sql);
        appendWant.push(marker);
        stats.appendsApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!closed[t]) inn[t]?.push(res.update);
        }
      }
    };

    const doRestore = async () => {
      if (!liveCopyEnabled || history.length < 2 || restoredSnapshot !== null) {
        return;
      }
      const target = history[0];
      if (target === undefined) return;
      const res = await runTask("liveCopy.edit", {
        state,
        edit: "replace-body",
        input: { content: target, expected: sql },
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        state = res.state;
        sql = res.text;
        history.push(sql);
        restoredSnapshot = target;
        stats.restoresApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!closed[t]) inn[t]?.push(res.update);
        }
      }
    };

    const shouldCloseLastTab = tabCount === 3 && n % 11 === 0;
    const shouldFlipFlagOff = n % 17 === 0;

    for (let step = 0; step < 50; step += 1) {
      if (shouldCloseLastTab && step === 25 && !closed[tabCount - 1]) {
        await flush(tabCount - 1);
        closed[tabCount - 1] = true;
        pend[tabCount - 1] = null;
        stats.tabsClosed += 1;
      }
      if (shouldFlipFlagOff && step === 32 && liveCopyEnabled) {
        liveCopyEnabled = false;
        stats.flagOffSwitches += 1;
      }
      const x = r();
      const t = Math.floor(r() * tabCount);
      if (x < 0.45) act(t);
      else if (x < 0.65) await flush(t);
      else if (x < 0.85) recv(t);
      else if (x < 0.92) await agentEdit();
      else if (x < 0.96) await structuralEdit();
      else if (x < 0.985) await doAppend();
      else if (!shouldFlipFlagOff && step === 40 && r() < 0.2) await doRestore();
    }

    for (let t = 0; t < tabCount; t += 1) {
      if (closed[t]) continue;
      while (pend[t]) act(t);
    }
    for (let round = 0; round < 3; round += 1) {
      for (let t = 0; t < tabCount; t += 1) {
        if (closed[t]) continue;
        await flush(t);
        while ((inn[t]?.length ?? 0) > 0) recv(t);
      }
    }
    for (let t = 0; t < tabCount; t += 1) {
      if (closed[t]) continue;
      while ((inn[t]?.length ?? 0) > 0) recv(t);
    }

    stats.runs += 1;
    const openIndices = docs.map((_, i) => i).filter((i) => !closed[i]);
    const openTexts = openIndices.map((i) =>
      docMarkdown(must(docs[i], `docs[${i}]`)),
    );
    const refText = openTexts[0] ?? sql;
    const tabsDiffer = openTexts.some((t) => t !== refText);
    const savedDiffers = liveCopyEnabled && refText !== sql;

    const fail = (reason: string) => {
      stats.failures += 1;
      stats.firstFailure ??= {
        seed: seedOffset * 1_000_000 + n,
        reason,
        liveCopyEnabled,
        restored: restoredSnapshot !== null,
        sql,
        openTexts,
      };
    };

    if (tabsDiffer) {
      fail("open_tabs_differ");
    } else if (savedDiffers) {
      fail("saved_ne_live_tabs");
    } else if (restoredSnapshot === null && liveCopyEnabled) {
      const cnt = (w: string) => sql.split(w).length - 1;
      for (const [w, expectedPresent] of present) {
        const c = cnt(w);
        if (c > 1) {
          fail(`word_doubled:${w}`);
          break;
        }
        if (!shouldCloseLastTab && !didSplit) {
          if (expectedPresent && c === 0) {
            fail(`word_lost_or_garbled:${w}`);
            break;
          }
          if (!expectedPresent && c > 0) {
            fail(`deleted_word_returned:${w}`);
            break;
          }
        }
      }
      for (const tok of typedExtra) {
        if (!shouldCloseLastTab && cnt(tok) !== 1) {
          fail(`typed_extra_count_${cnt(tok)}:${tok}`);
          break;
        }
      }
      for (const w of [...agentWant, ...appendWant]) {
        const c = cnt(w);
        if (c !== 1) {
          fail(`server_edit_count_${c}:${w}`);
          break;
        }
      }
    }

    for (const d of docs) d.destroy();
  }

  return stats;
}

export type ComparativeStats = {
  runs: number;
  wrongWithoutTyping: number;
  mainLost: number;
  patchLost: number;
  mainWrongBlock: number;
  patchWrongBlock: number;
  lostAlthoughMainKeepsIt: number;
  samples: Array<Record<string, unknown>>;
};

function leafTextNodes(doc: Y.Doc): Y.XmlText[] {
  const out: Y.XmlText[] = [];
  const walk = (node: unknown) => {
    if (node instanceof Y.XmlText) {
      out.push(node);
      return;
    }
    if (node instanceof Y.XmlElement || node instanceof Y.XmlFragment) {
      for (const child of node.toArray()) walk(child);
    }
  };
  walk(doc.getXmlFragment(LIVE_BODY_FIELD));
  return out;
}

/**
 * Runs identical random structural scenarios (paragraphs, headings, bullet lists,
 * and tables; 2-6 top-level blocks; 1-4 agent changes including adds, removes,
 * 1- and 2-word edits, full rewrites, and splits; one concurrent person typing
 * " PERSON") against BOTH `main` (`updateYFragment`) and `patchYFragment`.
 */
export function runComparativePatchVsMain(
  count: number,
  seedOffset = 1,
): ComparativeStats {
  const stats: ComparativeStats = {
    runs: 0,
    wrongWithoutTyping: 0,
    mainLost: 0,
    patchLost: 0,
    mainWrongBlock: 0,
    patchWrongBlock: 0,
    lostAlthoughMainKeepsIt: 0,
    samples: [],
  };

  const makeBlock = (
    r: () => number,
    id: number,
  ): { kind: "p" | "h" | "ul" | "tbl"; md: string; tag: string } => {
    const tag = `BLK${id}`;
    const pick = r();
    if (pick < 0.55) {
      return {
        kind: "p",
        tag,
        md: `${tag} alpha${id} beta${id} gamma${id} delta${id}`,
      };
    }
    if (pick < 0.72) {
      return {
        kind: "h",
        tag,
        md: `## ${tag} heading${id} topic${id}`,
      };
    }
    if (pick < 0.88) {
      return {
        kind: "ul",
        tag,
        md: `- ${tag} itemA${id} keepA${id}\n- ${tag} itemB${id} keepB${id}`,
      };
    }
    return {
      kind: "tbl",
      tag,
      md: `| Key | Val |\n| --- | --- |\n| ${tag} r1 | cellA${id} mid${id} cellB${id} |\n| ${tag} r2 | rowB${id} end${id} |`,
    };
  };

  for (let n = 0; n < count; n += 1) {
    const r = makeRng(seedOffset * 1_000_000 + n);
    const initialCount = 2 + Math.floor(r() * 5);
    const blocks = Array.from({ length: initialCount }, (_, i) =>
      makeBlock(r, i),
    );
    const initialMd = blocks.map((b) => b.md).join("\n\n");

    // Pick one surviving or edited leaf text node where the person types " PERSON".
    const personBlockIdx = Math.floor(r() * blocks.length);
    const personBlock = must(blocks[personBlockIdx], "personBlock");

    const next = blocks.map((b) => ({ ...b }));
    const ops = 1 + Math.floor(r() * 4);
    let nextId = initialCount;
    for (let op = 0; op < ops; op += 1) {
      const x = r();
      if (x < 0.45 && next.length > 0) {
        // Edit 1 or 2 words inside a block.
        const idx = Math.floor(r() * next.length);
        const blk = next[idx];
        if (!blk) continue;
        if (blk.kind === "p") {
          blk.md = blk.md.replace(/alpha\d+/, `ED1_${op}`);
          if (r() < 0.5) blk.md = blk.md.replace(/delta\d+/, `ED2_${op}`);
        } else if (blk.kind === "h") {
          blk.md = blk.md.replace(/heading\d+/, `HD_${op}`);
        } else if (blk.kind === "ul") {
          blk.md = blk.md.replace(/itemA\d+/, `LI_${op}`);
          if (r() < 0.4) blk.md = `${blk.md}\n- ${blk.tag} addedItem${op}`;
        } else {
          blk.md = blk.md.replace(/cellA\d+/, `CA_${op}`);
          if (r() < 0.5) blk.md = blk.md.replace(/cellB\d+/, `CB_${op}`);
        }
      } else if (x < 0.68 && next.length < 7) {
        // Insert a new block at any position (before, middle, or after).
        const at = Math.floor(r() * (next.length + 1));
        next.splice(at, 0, makeBlock(r, nextId++));
      } else if (x < 0.88 && next.length > 1) {
        // Remove a block (only remove another block so we can score personBlock cleanly,
        // or occasionally remove personBlock only when checking no-typing equivalence).
        const candidates = next
          .map((_, i) => i)
          .filter((i) => next[i]?.tag !== personBlock.tag);
        if (candidates.length > 0) {
          const rm = candidates[Math.floor(r() * candidates.length)];
          if (rm !== undefined) next.splice(rm, 1);
        }
      } else {
        // Full rewrite of a paragraph (0 shared words) or split.
        const idx = Math.floor(r() * next.length);
        const blk = next[idx];
        if (blk && blk.kind === "p") {
          if (r() < 0.5) {
            blk.md = `Freshly rewritten z${op} q${op}`;
          } else {
            const parts = blk.md.split(" ");
            const mid = Math.max(1, Math.floor(parts.length / 2));
            next.splice(
              idx,
              1,
              { kind: "p", tag: blk.tag, md: parts.slice(0, mid).join(" ") },
              { kind: "p", tag: `${blk.tag}_split`, md: parts.slice(mid).join(" ") },
            );
          }
        }
      }
    }
    const targetMd = next.map((b) => b.md).join("\n\n");

    const runScenario = (usePatch: boolean, withPerson: boolean) => {
      const server = new Y.Doc();
      const frag = server.getXmlFragment(LIVE_BODY_FIELD);
      const initNode = schema.nodeFromJSON(nfmToDoc(initialMd));
      const { meta } = initProseMirrorDoc(frag, schema);
      updateYFragment(server, frag, initNode, meta);

      const peer = new Y.Doc();
      Y.applyUpdate(peer, Y.encodeStateAsUpdate(server));

      let peerUpdate: Uint8Array | null = null;
      if (withPerson) {
        const leaves = leafTextNodes(peer);
        const matchLeaf = leaves.find((lt) =>
          lt.toString().includes(personBlock.tag),
        );
        if (matchLeaf) {
          const svPeer = Y.encodeStateVector(peer);
          peer.transact(() => {
            matchLeaf.insert(matchLeaf.length, " PERSON");
          });
          peerUpdate = Y.encodeStateAsUpdate(peer, svPeer);
        }
      }

      const sv = Y.encodeStateVector(server);
      const targetNode = schema.nodeFromJSON(nfmToDoc(targetMd));
      if (usePatch) {
        patchYFragment(server, frag, targetNode);
      } else {
        const { meta: m2 } = initProseMirrorDoc(frag, schema);
        updateYFragment(server, frag, targetNode, m2);
      }
      const serverUpdate = Y.encodeStateAsUpdate(server, sv);

      if (peerUpdate) {
        Y.applyUpdate(server, peerUpdate);
        Y.applyUpdate(peer, serverUpdate);
      }
      const md = docMarkdown(server);
      const leavesAfter = leafTextNodes(server).map((lt) => lt.toString());
      server.destroy();
      peer.destroy();
      return { md, leavesAfter };
    };

    stats.runs += 1;
    const noTypeMain = runScenario(false, false);
    const noTypePatch = runScenario(true, false);
    if (noTypeMain.md !== noTypePatch.md) {
      stats.wrongWithoutTyping += 1;
      if (stats.samples.length < 5) {
        stats.samples.push({
          type: "wrongWithoutTyping",
          seed: seedOffset * 1_000_000 + n,
          initialMd,
          targetMd,
          noTypeMain: noTypeMain.md,
          noTypePatch: noTypePatch.md,
        });
      }
    }

    const mRes = runScenario(false, true);
    const pRes = runScenario(true, true);
    const mainHas = mRes.md.includes("PERSON");
    const patchHas = pRes.md.includes("PERSON");
    if (!mainHas) stats.mainLost += 1;
    if (!patchHas) stats.patchLost += 1;

    const personBlockStillTagged = targetMd.includes(personBlock.tag);
    if (personBlockStillTagged) {
      const mainRight = mRes.leavesAfter.some(
        (t) => t.includes("PERSON") && t.includes(personBlock.tag),
      );
      const patchRight = pRes.leavesAfter.some(
        (t) => t.includes("PERSON") && t.includes(personBlock.tag),
      );
      if (mainHas && !mainRight) stats.mainWrongBlock += 1;
      if (patchHas && !patchRight) stats.patchWrongBlock += 1;
    }

    if (mainHas && !patchHas) {
      stats.lostAlthoughMainKeepsIt += 1;
      if (stats.samples.length < 5) {
        stats.samples.push({
          type: "lostAlthoughMainKeepsIt",
          seed: seedOffset * 1_000_000 + n,
          personTag: personBlock.tag,
          initialMd,
          targetMd,
          mainMd: mRes.md,
          patchMd: pRes.md,
        });
      }
    }
  }

  return stats;
}

describe("patchYFragment and live-copy granular edits", () => {
  it("keeps concurrent typing in the changed block across all five structural agent edits (never worse than main, and fixes add-before+edit)", () => {
    const typeAtEndOfBlock1 = (peer: Y.Doc) => {
      const p1 = paragraphText(peer, 1);
      return spliceParagraph(peer, 1, p1.length, p1.length, " PERSON");
    };

    // 1. Edits paragraph 2 and adds one after it.
    const r1 = comparePatchVsMain({
      initial: "First paragraph.\n\nSecond paragraph old text.\n\nThird paragraph.",
      target:
        "First paragraph.\n\nSecond paragraph new text.\n\nBrand new fourth paragraph.\n\nThird paragraph.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r1.main[1]).toContain("PERSON");
    expect(r1.patch[1]).toBe("Second paragraph new text. PERSON");

    // 2. Edits paragraph 2 and removes the next one.
    const r2 = comparePatchVsMain({
      initial: "First paragraph.\n\nSecond paragraph old text.\n\nThird paragraph to remove.",
      target: "First paragraph.\n\nSecond paragraph new text.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r2.main[1]).toContain("PERSON");
    expect(r2.patch[1]).toBe("Second paragraph new text. PERSON");

    // 3. Splits a paragraph in two.
    const r3 = comparePatchVsMain({
      initial: "First paragraph.\n\nAlpha beta gamma delta.",
      target: "First paragraph.\n\nAlpha beta.\n\nGamma delta.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r3.mainMd).toContain("PERSON");
    expect(r3.patchMd).toContain("PERSON");

    // 4. Edits two paragraphs and adds one.
    const r4 = comparePatchVsMain({
      initial: "First old line.\n\nSecond old line.",
      target: "First new line.\n\nSecond new line.\n\nThird added line.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r4.main[1]).toContain("PERSON");
    expect(r4.patch[1]).toBe("Second new line. PERSON");

    // 5. Adds one before paragraph 2 and edits paragraph 2:
    // main drops PERSON into the newly added paragraph; patch keeps PERSON in
    // the edited paragraph 2 where the person actually typed it!
    const r5 = comparePatchVsMain({
      initial: "First paragraph.\n\nSecond paragraph old text.",
      target:
        "First paragraph.\n\nInserted before paragraph.\n\nSecond paragraph new text.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r5.main[1]).toContain("PERSON"); // main's wrong-paragraph bug
    expect(r5.patch[1]).toBe("Inserted before paragraph.");
    expect(r5.patch[2]).toBe("Second paragraph new text. PERSON");

    // 6. Removes blocks on BOTH sides of a kept block ([A, B, C] -> [B]):
    const r6 = comparePatchVsMain({
      initial: "Block A.\n\nBlock B text.\n\nBlock C.",
      target: "Block B text.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r6.patch).toEqual(["Block B text. PERSON"]);

    // 7. Adds blocks on BOTH sides of an edited block ([A, B, C] -> [New1, B', New2]):
    const r7 = comparePatchVsMain({
      initial: "Block A.\n\nBlock B old text.\n\nBlock C.",
      target: "New before.\n\nBlock B new text.\n\nNew after.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r7.patch).toEqual([
      "New before.",
      "Block B new text. PERSON",
      "New after.",
    ]);

    // 8. Fully rewritten paragraph between anchors ([A, "cat", C] -> [A, "dog", C]):
    const r8 = comparePatchVsMain({
      initial: "Alpha.\n\ncat\n\nGamma.",
      target: "Alpha.\n\ndog\n\nGamma.",
      peerEdit: typeAtEndOfBlock1,
    });
    expect(r8.patch[1]).toBe("dog PERSON");
  });

  it("keeps concurrent typing in the right block across headings, bullet lists, and tables", () => {
    const res = comparePatchVsMain({
      initial: [
        "## Old Heading",
        "",
        "- First item alpha",
        "- Second item beta",
        "",
        "| Name | Status |",
        "| --- | --- |",
        "| Row1 | oldA keep oldB |",
        "| Row2 | steady |",
      ].join("\n"),
      target: [
        "Inserted intro.",
        "",
        "## New Heading",
        "",
        "- Added bullet first",
        "- First item alpha",
        "- Second item gamma",
        "",
        "| Name | Status |",
        "| --- | --- |",
        "| Row1 | newA keep newB |",
        "| Row2 | steady |",
      ].join("\n"),
      peerEdit: (peer) => {
        const leaves = leafTextNodes(peer);
        const cellLeaf = must(
          leaves.find((lt) => lt.toString().includes("oldA keep oldB")),
          "cellLeaf",
        );
        const sv = Y.encodeStateVector(peer);
        const at = cellLeaf.toString().indexOf("keep");
        peer.transact(() => {
          cellLeaf.delete(at, 4);
          cellLeaf.insert(at, "LIVE");
        });
        return Y.encodeStateAsUpdate(peer, sv);
      },
    });
    expect(res.patchMd).toContain("newA LIVE newB");
    expect(res.patchMd).not.toContain("oldA");
    expect(res.patchMd).not.toContain("oldB");
  });

  it("keeps a concurrent word deletion in the changed block across structural agent edits (never worse than main)", () => {
    const deleteKeepWord = (peer: Y.Doc) => {
      const p1 = paragraphText(peer, 1);
      const at = p1.indexOf("removeMe ");
      return spliceParagraph(peer, 1, at, at + "removeMe ".length, "");
    };

    const cases = [
      {
        name: "edit + add after",
        initial: "Intro.\n\nstart oldA removeMe oldB end.\n\nTail.",
        target: "Intro.\n\nstart newA removeMe newB end.\n\nInserted after.\n\nTail.",
      },
      {
        name: "edit + remove next",
        initial: "Intro.\n\nstart oldA removeMe oldB end.\n\nRemoved next.",
        target: "Intro.\n\nstart newA removeMe newB end.",
      },
      {
        name: "add before + edit",
        initial: "Intro.\n\nstart oldA removeMe oldB end.",
        target: "Intro.\n\nInserted before.\n\nstart newA removeMe newB end.",
      },
    ];

    for (const c of cases) {
      const res = comparePatchVsMain({
        initial: c.initial,
        target: c.target,
        peerEdit: deleteKeepWord,
      });
      expect(res.patchMd, `${c.name}: deleted word returned`).not.toContain(
        "removeMe",
      );
      expect(res.patchMd, `${c.name}: newA missing`).toContain("newA");
      expect(res.patchMd, `${c.name}: newB missing`).toContain("newB");
    }
  });

  it("rebase-body applies two edits in one paragraph without disturbing concurrent retype between them", async () => {
    const source = "aone ctwo btwo done dtwo";
    const seed = await runTask("liveCopy.seed", { state: null, source });
    expect(seed.kind).toBe("changed");

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const delAt = source.indexOf("btwo");
    const uDel = spliceParagraph(tab, 0, delAt, delAt + 4, "");
    const uRetype = spliceParagraph(tab, 0, delAt, delAt, "btwo");

    const candidate = source
      .replace("ctwo", "AGENTx")
      .replace("done", "AGENTy");
    const agent = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "rebase-body",
      input: {
        base: source,
        candidate,
        authored: [
          { start: source.indexOf("ctwo"), end: source.indexOf("ctwo") + 4 },
          { start: source.indexOf("done"), end: source.indexOf("done") + 4 },
        ],
      },
    });
    expect(agent.kind).toBe("changed");

    const mergedServer = await runTask("liveCopy.apply", {
      state: must(agent.state, "agent.state"),
      update: Y.mergeUpdates([uDel, uRetype]),
    });
    expect(mergedServer.kind).not.toBe("failed");
    Y.applyUpdate(tab, must(agent.update, "agent.update"));

    const expected = "aone AGENTx btwo AGENTy dtwo";
    expect(docMarkdown(tab)).toBe(expected);
    expect(mergedServer.text ?? agent.text).toBe(expected);
    tab.destroy();
  });

  it("replace-body (History restore) patches two changed places in a paragraph while keeping concurrent text between them", async () => {
    const current = "start oldA middle oldB end";
    const restored = "start newA middle newB end";
    const seed = await runTask("liveCopy.seed", { state: null, source: current });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const midAt = current.indexOf("middle");
    const uTab = spliceParagraph(tab, 0, midAt, midAt + 6, "edited");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "replace-body",
      input: { content: restored, expected: current },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    const expected = "start newA edited newB end";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("append-body leaves earlier paragraphs untouched so concurrent edits there merge cleanly", async () => {
    const source = "First alpha beta.\n\nSecond paragraph.";
    const seed = await runTask("liveCopy.seed", { state: null, source });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const uTab = spliceParagraph(tab, 0, 6, 11, "gamma");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: "append-body",
      input: { blocks: "Third appended." },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    const expected = "First gamma beta.\n\nSecond paragraph.\n\nThird appended.";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("applySuggestionEdit patches two changed places in a paragraph while keeping concurrent edits between them", async () => {
    const source = "alpha first mid second omega";
    const after = "alpha ONE mid TWO omega";
    const seed = await runTask("liveCopy.seed", { state: null, source });

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    const midAt = source.indexOf("mid");
    const uTab = spliceParagraph(tab, 0, midAt, midAt + 3, "LIVE");

    const res = await runTask("liveCopy.edit", {
      state: seedState,
      edit: APPLY_SUGGESTION_EDIT,
      input: {
        steps: [
          {
            operation: {
              before: { markdown: source },
              after: { markdown: after },
            },
            acceptedSiblingRanges: [],
          },
        ],
      },
    });
    expect(res.kind).toBe("changed");

    const applied = await runTask("liveCopy.apply", {
      state: must(res.state, "res.state"),
      update: uTab,
    });
    Y.applyUpdate(tab, must(res.update, "res.update"));

    const expected = "alpha ONE LIVE TWO omega";
    expect(docMarkdown(tab)).toBe(expected);
    expect(applied.text).toBe(expected);
    tab.destroy();
  });

  it("swapping a similar emoji (shared surrogate) keeps surrogate pairs whole alone and with another change", () => {
    // Alone: 😀 (\uD83D\uDE00) -> 😄 (\uD83D\uDE04)
    const alone = comparePatchVsMain({
      initial: "Status 😀 ready",
      target: "Status 😄 ready",
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        return spliceParagraph(peer, 0, p.length, p.length, " now");
      },
    });
    expect(alone.patch[0]).toBe("Status 😄 ready now");
    expect(hasLoneSurrogate(alone.patchMd)).toBe(false);

    // With another change in the same paragraph and concurrent typing between them.
    const combo = comparePatchVsMain({
      initial: "Status 😀 middle tailOld",
      target: "Status 😄 middle tailNew",
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        const at = p.indexOf("middle");
        return spliceParagraph(peer, 0, at, at + 6, "LIVE");
      },
    });
    expect(combo.patch[0]).toBe("Status 😄 LIVE tailNew");
    expect(hasLoneSurrogate(combo.patchMd)).toBe(false);
  });

  it("patches a long paragraph deterministically across two distant edits with concurrent typing between them", () => {
    const filler = Array.from({ length: 400 }, (_, i) => `word${i}`).join(" ");
    const initial = `startOld ${filler} middleKeep ${filler} endOld`;
    const target = `startNew ${filler} middleKeep ${filler} endNew`;
    expect(initial.length).toBeGreaterThan(5000);

    const res = comparePatchVsMain({
      initial,
      target,
      peerEdit: (peer) => {
        const p = paragraphText(peer, 0);
        const at = p.indexOf("middleKeep");
        return spliceParagraph(peer, 0, at, at + "middleKeep".length, "CONCURRENT");
      },
    });
    expect(res.patch[0]).toContain("startNew");
    expect(res.patch[0]).toContain("CONCURRENT");
    expect(res.patch[0]).toContain("endNew");
    expect(res.patch[0]).not.toContain("middleKeep");
  });

  it("preserves formatting, links, code marks, comments anchor text, mentions, and table cells", async () => {
    const source = [
      "Intro **bold** and *italic* and `code` and [Builder](https://builder.io) tail",
      "",
      "| Name | Status |",
      "| --- | --- |",
      "| Alpha | one keep two |",
    ].join("\n");
    const seed = await runTask("liveCopy.seed", { state: null, source });
    expect(seed.kind).toBe("changed");

    const candidate = source
      .replace("Intro", "Opening")
      .replace("tail", "ending")
      .replace("one keep two", "1 keep 2");
    const res = await runTask("liveCopy.edit", {
      state: must(seed.state, "seed.state"),
      edit: "rebase-body",
      input: { base: source, candidate },
    });
    expect(res.kind).toBe("changed");
    expect(res.text).toBe(candidate);

    const doc = new Y.Doc();
    Y.applyUpdate(doc, must(res.state, "res.state"));
    const anchor = commentAnchorTextOf(
      yXmlFragmentToProseMirrorRootNode(
        doc.getXmlFragment(LIVE_BODY_FIELD),
        schema,
      ).toJSON(),
    );
    expect(anchor).toContain("bold and italic and code and Builder");
    expect(anchor).toContain("1 keep 2");

    // Inline mention atom (`contentReference`) keeps its exact Y.XmlElement
    // identity when text changes on both sides of it.
    const mentionDoc = new Y.Doc();
    const frag = mentionDoc.getXmlFragment(LIVE_BODY_FIELD);
    const mentionBefore = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "left1 keepL " },
            {
              type: "contentReference",
              attrs: {
                kind: "page",
                documentId: "doc-1",
                label: "Spec",
                href: "/page/doc-1",
              },
            },
            { type: "text", text: " keepR right1" },
          ],
        },
      ],
    });
    const { meta } = initProseMirrorDoc(frag, schema);
    updateYFragment(mentionDoc, frag, mentionBefore, meta);
    const paraBefore = frag.get(0) as Y.XmlElement;
    const mentionElBefore = paraBefore.get(1);

    const mentionAfter = schema.nodeFromJSON({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "LEFT2 keepL " },
            {
              type: "contentReference",
              attrs: {
                kind: "page",
                documentId: "doc-1",
                label: "Spec",
                href: "/page/doc-1",
              },
            },
            { type: "text", text: " keepR RIGHT2" },
          ],
        },
      ],
    });
    patchYFragment(mentionDoc, frag, mentionAfter);
    const paraAfter = frag.get(0) as Y.XmlElement;
    expect(paraAfter.get(1)).toBe(mentionElBefore);
    expect(
      yXmlFragmentToProseMirrorRootNode(frag, schema).child(0).textContent,
    ).toBe("LEFT2 keepL  keepR RIGHT2");

    doc.destroy();
    mentionDoc.destroy();
  });

  it("falls back via updateYFragment for an unmatchable block only, leaving sibling blocks patched granularly and untouched", () => {
    const doc = new Y.Doc();
    const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
    const initial = schema.nodeFromJSON(
      nfmToDoc(
        "aone ctwo btwo done dtwo\n\nUntouched middle block\n\nFallback block text",
      ),
    );
    patchYFragment(doc, frag, initial);

    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));

    const btwoAt = "aone ctwo ".length;
    const uPeer = Y.mergeUpdates([
      spliceParagraph(peer, 0, btwoAt, btwoAt + 4, ""),
      spliceParagraph(peer, 0, btwoAt, btwoAt, "btwo"),
    ]);

    const block1Before = frag.get(1);
    const block2 = frag.get(2) as Y.XmlElement;
    const block2Text = block2.get(0) as Y.XmlText;
    doc.transact(() => {
      block2Text.insertEmbed(0, { customEmbed: "unmatchable" });
    });

    const sv = Y.encodeStateVector(doc);
    const target = schema.nodeFromJSON(
      nfmToDoc(
        "aone AGENTx btwo AGENTy dtwo\n\nUntouched middle block\n\nFallback block updated",
      ),
    );
    patchYFragment(doc, frag, target);
    const serverUpdate = Y.encodeStateAsUpdate(doc, sv);

    expect(frag.get(1)).toBe(block1Before);
    expect(paragraphText(doc, 2)).toBe("Fallback block updated");

    Y.applyUpdate(doc, uPeer);
    Y.applyUpdate(peer, serverUpdate);
    expect(paragraphText(doc, 0)).toBe("aone AGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 0)).toBe("aone AGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 1)).toBe("Untouched middle block");
    expect(paragraphText(peer, 2)).toBe("Fallback block updated");

    doc.destroy();
    peer.destroy();
  });

  it("passes 150 generated multi-tab, delayed/repeated, stale-base, structural, restore, close, and flag-off chains", async () => {
    const stats = await runGeneratedLiveCopyChains(150, 1);
    expect(stats.failures, JSON.stringify(stats.firstFailure)).toBe(0);
    expect(stats.runs).toBe(150);
    expect(stats.agentApplied).toBeGreaterThan(0);
    expect(stats.structuralApplied).toBeGreaterThan(0);
    expect(stats.appendsApplied).toBeGreaterThan(0);
    expect(stats.flagOffSwitches).toBeGreaterThan(0);
    expect(stats.tabsClosed).toBeGreaterThan(0);
  });

  it("beats main on 200 comparative structural chains across paragraphs, headings, lists, and tables", () => {
    const stats = runComparativePatchVsMain(200, 1);
    expect(stats.wrongWithoutTyping, JSON.stringify(stats.samples)).toBe(0);
    expect(
      stats.lostAlthoughMainKeepsIt,
      JSON.stringify(stats.samples),
    ).toBe(0);
    expect(stats.patchLost).toBeLessThanOrEqual(stats.mainLost);
    expect(stats.patchWrongBlock).toBeLessThanOrEqual(stats.mainWrongBlock);
  });
});
