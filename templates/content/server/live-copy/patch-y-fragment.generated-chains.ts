import {
  initProseMirrorDoc,
  updateYFragment,
  yXmlFragmentToProseMirrorRootNode,
} from "@tiptap/y-tiptap";
import * as Y from "yjs";

import { rebaseBodyEdit } from "../../shared/body-rebase.js";
import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { appendNfmBlocks, docToNfm, nfmToDoc } from "../../shared/nfm.js";
import { patchYFragment, patchScratchFragment } from "./patch-y-fragment.js";
import { tasks } from "./tasks.js";

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

const schema = createContentEditorStructuralSchema();
const MAX_STATE_BYTES = 4 * 1024 * 1024;

export type LiveCopySeedResult = {
  kind: "changed" | "unchanged" | "failed";
  state?: Uint8Array;
  text?: string;
  update?: Uint8Array;
  reason?: string;
};

type LiveCopyTaskFn = (
  arg: Record<string, unknown>,
) => Promise<LiveCopySeedResult>;

const taskHandlers = tasks as unknown as Record<
  string,
  LiveCopyTaskFn | undefined
>;

export function must<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to be defined`);
  }
  return value;
}

export async function runTask(
  name: "liveCopy.seed" | "liveCopy.apply" | "liveCopy.edit",
  input: Record<string, unknown>,
): Promise<LiveCopySeedResult> {
  const fn = taskHandlers[name];
  if (typeof fn !== "function") {
    throw new Error(`Live-copy task "${name}" is missing from tasks export`);
  }
  return fn({
    field: LIVE_BODY_FIELD,
    maxStateBytes: MAX_STATE_BYTES,
    ...input,
  });
}

export function docMarkdown(doc: Y.Doc): string {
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

export function paragraphTexts(doc: Y.Doc): string[] {
  const root = yXmlFragmentToProseMirrorRootNode(
    doc.getXmlFragment(LIVE_BODY_FIELD),
    schema,
  );
  const out: string[] = [];
  root.forEach((child) => out.push(child.textContent));
  return out;
}

export function paragraphText(doc: Y.Doc, blockIndex: number): string {
  return must(
    itemAt(paragraphTexts(doc), blockIndex),
    `paragraph[${blockIndex}]`,
  );
}

export function spliceParagraph(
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
export function comparePatchVsMain(args: {
  initial: string;
  target: string;
  peerEdit: (peer: Y.Doc) => Uint8Array;
  matcherOnly?: boolean;
  compareLeaves?: boolean;
  clientIds?: [number, number];
}): { main: string[]; patch: string[]; mainMd: string; patchMd: string } {
  const runOne = (usePatch: boolean) => {
    const server = new Y.Doc();
    if (args.clientIds) server.clientID = args.clientIds[0];
    const frag = server.getXmlFragment(LIVE_BODY_FIELD);
    const initNode = schema.nodeFromJSON(nfmToDoc(args.initial));
    const { meta: initMeta } = initProseMirrorDoc(frag, schema);
    updateYFragment(server, frag, initNode, initMeta);

    const peer = new Y.Doc();
    if (args.clientIds) peer.clientID = args.clientIds[1];
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(server));

    const peerUpdate = args.peerEdit(peer);

    const sv = Y.encodeStateVector(server);
    const targetNode = schema.nodeFromJSON(nfmToDoc(args.target));
    if (usePatch && args.matcherOnly)
      patchScratchFragment(server, frag, targetNode);
    else if (usePatch) {
      patchYFragment(server, targetNode);
    } else {
      const { meta } = initProseMirrorDoc(frag, schema);
      updateYFragment(server, frag, targetNode, meta);
    }
    const serverUpdate = Y.encodeStateAsUpdate(server, sv);

    Y.applyUpdate(server, peerUpdate);
    Y.applyUpdate(peer, serverUpdate);
    const md = docMarkdown(server);
    const peerMd = docMarkdown(peer);
    if (peerMd !== md) {
      throw new Error(
        `Peer and server diverged:\nserver=${md}\npeer=${peerMd}`,
      );
    }
    const paras = args.compareLeaves
      ? leafTextNodes(server).map((node) => node.toString())
      : paragraphTexts(server);
    server.destroy();
    peer.destroy();
    return { paras, md };
  };
  const m = runOne(false);
  const p = runOne(true);
  return { main: m.paras, patch: p.paras, mainMd: m.md, patchMd: p.md };
}

export function hasLoneSurrogate(text: string): boolean {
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

export function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function leafTextNodes(doc: Y.Doc): Y.XmlText[] {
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

export type GeneratedRunOutcome = {
  seed: number;
  failed: boolean;
  splitDouble: number;
  splitCut: number;
  savedText: string;
};

export type GeneratedSuiteMode = "patch" | "main";
export type GeneratedChainPattern = "symmetric" | "v7-original";

export type GeneratedSuiteStats = {
  mode: GeneratedSuiteMode;
  pattern: GeneratedChainPattern;
  runs: number;
  failures: number;
  sameSpotInterleave: number;
  agentTagInterleave: number;
  splitDouble: number;
  splitDoubleByWord: Record<string, number>;
  splitCut: number;
  failureCounts: Record<string, number>;
  failureSamples: Record<string, Array<Record<string, unknown>>>;
  firstFailure?: Record<string, unknown>;
  agentApplied: number;
  agentRefused: number;
  structuralApplied: number;
  restoresApplied: number;
  appendsApplied: number;
  flagOffSwitches: number;
  tabsClosed: number;
};

export type PairedSplitComparison = {
  patchTotal: number;
  mainTotal: number;
  patchOnlyRuns: number;
  mainOnlyRuns: number;
  bothRuns: number;
  patchOnlySamples: Array<Record<string, unknown>>;
};

export type PairedSplitCutComparison = {
  patchTotal: number;
  mainTotal: number;
  patchOnlyRuns: number;
  mainOnlyRuns: number;
  bothRuns: number;
};

export type PairedGeneratedStats = {
  runs: number;
  pattern: GeneratedChainPattern;
  patch: GeneratedSuiteStats;
  main: GeneratedSuiteStats;
  splitDouble: PairedSplitComparison;
  splitCut: PairedSplitCutComparison;
};

function isSubsequence(needle: string, haystack: string): boolean {
  let j = 0;
  for (let i = 0; i < haystack.length && j < needle.length; i += 1) {
    if (haystack.charAt(i) === needle.charAt(j)) j += 1;
  }
  return j === needle.length;
}

function letterCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (ch !== " " && ch !== "\n" && ch !== "\t") {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
  }
  return counts;
}

function hasMissingLetters(
  expectedWords: readonly string[],
  savedText: string,
): string | null {
  const want = letterCounts(expectedWords.join(" "));
  const have = letterCounts(savedText);
  for (const [ch, needed] of want) {
    const actual = have.get(ch) ?? 0;
    if (actual < needed) {
      return `${ch}(need=${needed},have=${actual})`;
    }
  }
  return null;
}

function applyServerEditInProcess(args: {
  state: Uint8Array;
  edit: "rebase-body" | "replace-body" | "append-body";
  input: Record<string, unknown>;
  applyTarget: (
    doc: Y.Doc,
    frag: Y.XmlFragment,
    targetNode: ReturnType<typeof schema.nodeFromJSON>,
  ) => void;
}): LiveCopySeedResult {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, args.state);
    const current = docMarkdown(doc);
    let nextContent: string | null = null;
    if (args.edit === "rebase-body") {
      const base = String(args.input.base ?? "");
      const candidate = String(args.input.candidate ?? "");
      const authored = (args.input.authored ?? []) as Array<{
        start: number;
        end: number;
      }>;
      nextContent =
        current === base
          ? candidate
          : rebaseBodyEdit(base, candidate, current, authored);
      if (nextContent === null) return { kind: "failed", reason: "conflict" };
    } else if (args.edit === "replace-body") {
      if (
        args.input.expected !== undefined &&
        current !== String(args.input.expected)
      ) {
        return { kind: "failed", reason: "base_changed" };
      }
      nextContent = String(args.input.content ?? "");
    } else {
      nextContent = appendNfmBlocks(current, String(args.input.blocks ?? ""));
    }
    const sv = Y.encodeStateVector(doc);
    const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
    const targetNode = schema.nodeFromJSON(nfmToDoc(nextContent));
    args.applyTarget(doc, frag, targetNode);
    const update = Y.encodeStateAsUpdate(doc, sv);
    const state = Y.encodeStateAsUpdate(doc);
    const text = docMarkdown(doc);
    return { kind: "changed", state, text, update };
  } finally {
    doc.destroy();
  }
}

const SPLIT_ANCHORS = ["eone", "etwo", "fone", "ftwo", "gone"] as const;
const P1_WORDS = ["eone", "etwo", "fone", "ftwo", "gone", "gtwo"] as const;

/**
 * Generated multi-tab live-copy simulation using the real `tasks` handlers and
 * real `Y.Doc`s: 2 and 3 tabs, delayed/out-of-order/repeated updates, agent
 * edits from fresh and stale bases in 1 and 2 places, structural agent edits
 * (edit+add-after, edit+remove-next, split across all 5 symmetric cut points,
 * add-before+edit) with concurrent typing/deleting in the changed block,
 * History restore (`replace-body`), `append-body`, a tab closing mid-run, and
 * the live-copy flag turning off.
 */
export async function runGeneratedLiveCopyChains(
  count: number,
  seedOffset = 1,
  mode: GeneratedSuiteMode = "patch",
  onRun?: (outcome: GeneratedRunOutcome) => void,
  pattern: GeneratedChainPattern = "symmetric",
): Promise<GeneratedSuiteStats> {
  const P0 = "aone atwo bone btwo cone ctwo done dtwo";
  const P1 = P1_WORDS.join(" ");
  const P2 = "hone htwo ione itwo";
  const seed = await runTask("liveCopy.seed", {
    state: null,
    source: `${P0}\n${P1}\n${P2}`,
  });
  if (seed.kind !== "changed") {
    throw new Error(`Seed failed: ${JSON.stringify(seed)}`);
  }
  const initialState = must(seed.state, "seed.state");
  const initialText = must(seed.text, "seed.text");

  const failureCountsMap = new Map<string, number>();
  const failureSamplesMap = new Map<string, Array<Record<string, unknown>>>();
  const splitDoubleByWordMap = new Map<string, number>();

  const stats: GeneratedSuiteStats = {
    mode,
    pattern,
    runs: 0,
    failures: 0,
    sameSpotInterleave: 0,
    agentTagInterleave: 0,
    splitDouble: 0,
    splitDoubleByWord: {},
    splitCut: 0,
    failureCounts: {},
    failureSamples: {},
    agentApplied: 0,
    agentRefused: 0,
    structuralApplied: 0,
    restoresApplied: 0,
    appendsApplied: 0,
    flagOffSwitches: 0,
    tabsClosed: 0,
  };

  const runServerEdit = async (
    stateBytes: Uint8Array,
    edit: "rebase-body" | "replace-body" | "append-body",
    input: Record<string, unknown>,
  ): Promise<LiveCopySeedResult> => {
    if (mode === "main") {
      return applyServerEditInProcess({
        state: stateBytes,
        edit,
        input,
        applyTarget: (doc, frag, targetNode) => {
          const { meta } = initProseMirrorDoc(frag, schema);
          updateYFragment(doc, frag, targetNode, meta);
        },
      });
    }
    return runTask("liveCopy.edit", { state: stateBytes, edit, input });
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
    const sim: {
      state: Uint8Array;
      savedText: string;
      liveCopyEnabled: boolean;
      agentN: number;
      structuralDone: boolean;
      didSplit: boolean;
      restoredSnapshot: string | null;
    } = {
      state: initialState,
      savedText: initialText,
      liveCopyEnabled: true,
      agentN: 0,
      structuralDone: false,
      didSplit: false,
      restoredSnapshot: null,
    };
    const history: string[] = [initialText];
    const out: Uint8Array[][] = Array.from({ length: tabCount }, () => []);
    const inn: Uint8Array[][] = Array.from({ length: tabCount }, () => []);
    let own: string[][];
    if (pattern === "v7-original") {
      own =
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
    } else {
      const p0Own: string[][] =
        tabCount === 2
          ? [
              ["aone", "btwo", "cone"],
              ["atwo", "bone", "dtwo"],
            ]
          : [
              ["aone", "btwo"],
              ["atwo", "bone"],
              ["cone", "dtwo"],
            ];
      // Distribute all 6 P1 words symmetrically across tabs (rotated by n so
      // tab-close runs affect every word identically).
      own = p0Own.map((words) => [...words]);
      for (let wi = 0; wi < P1_WORDS.length; wi += 1) {
        const word = itemAt(P1_WORDS, wi);
        const bucket = itemAt(own, (wi + n) % tabCount);
        if (word !== undefined && bucket !== undefined) {
          bucket.push(word);
        }
      }
    }
    const present = new Map<string, boolean>();
    for (const w of own.flat()) present.set(w, true);
    const typedExtra: string[] = [];
    const agentWant: string[] = [];
    const appendWant: string[] = [];
    type PendingRetype = {
      w: string;
      i: number;
      rel: Y.RelativePosition;
    };
    const pend: Array<PendingRetype | null> = Array.from(
      { length: tabCount },
      () => null,
    );

    const getYText = (t: number, b: number): Y.XmlText | null => {
      const doc = itemAt(docs, t);
      if (doc === undefined) return null;
      const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
      if (b >= frag.length) return null;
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
      if (itemAt(closed, t)) return;
      const doc = itemAt(docs, t);
      const outQueue = itemAt(out, t);
      if (doc === undefined || outQueue === undefined) return;
      const p = itemAt(pend, t) ?? null;
      if (p) {
        const abs = Y.createAbsolutePositionFromRelativePosition(p.rel, doc);
        if (!abs || !(abs.type instanceof Y.XmlText) || abs.type.doc !== doc) {
          pend[t] = null;
          return;
        }
        const yt = abs.type;
        const ch = p.w.charAt(p.i);
        const sv = Y.encodeStateVector(doc);
        doc.transact(() => {
          yt.insert(abs.index, ch);
        });
        outQueue.push(Y.encodeStateAsUpdate(doc, sv));
        p.rel = Y.createRelativePositionFromTypeIndex(yt, abs.index + 1, -1);
        p.i += 1;
        if (p.i === p.w.length) {
          present.set(p.w, true);
          pend[t] = null;
        }
        return;
      }
      if (r() < 0.15 && typedExtra.length < 2) {
        const paras = paragraphTexts(doc);
        const targetIdx = Math.min(paras.length - 1, r() < 0.5 ? 0 : 1);
        const line = targetIdx >= 0 ? itemAt(paras, targetIdx) : undefined;
        if (line !== undefined && getYText(t, targetIdx)) {
          const tok = `USR${n}_${t}_${typedExtra.length}`;
          const update = spliceParagraph(
            doc,
            targetIdx,
            line.length,
            line.length,
            ` ${tok}`,
          );
          outQueue.push(update);
          typedExtra.push(tok);
          return;
        }
      }
      const words = itemAt(own, t);
      if (words === undefined || words.length === 0) return;
      const w = itemAt(words, Math.floor(r() * words.length));
      if (w === undefined) return;
      const b = findBlockWith(doc, w);
      if (b < 0) return;
      const s = paragraphText(doc, b);
      const at = s.indexOf(w);
      if (present.get(w) && at >= 0) {
        const update = spliceParagraph(doc, b, at, at + w.length, "");
        outQueue.push(update);
        present.set(w, false);
        const yt = getYText(t, b);
        if (yt && r() < 0.75) {
          pend[t] = {
            w,
            i: 0,
            rel: Y.createRelativePositionFromTypeIndex(yt, at, -1),
          };
        }
      }
    };

    const flush = async (t: number) => {
      if (itemAt(closed, t)) return;
      const queue = itemAt(out, t);
      const doc = itemAt(docs, t);
      if (queue === undefined || doc === undefined || queue.length === 0) {
        return;
      }
      const batch = queue.splice(0);
      const merged = Y.mergeUpdates(batch);
      if (sim.liveCopyEnabled) {
        const applied = await runTask("liveCopy.apply", {
          state: sim.state,
          update: merged,
        });
        if (applied.kind === "failed") {
          throw new Error(`apply failed: ${JSON.stringify(applied)}`);
        }
        if (applied.kind === "changed" && applied.state && applied.text) {
          sim.state = applied.state;
          sim.savedText = applied.text;
          history.push(sim.savedText);
        }
      } else {
        sim.savedText = docMarkdown(doc);
      }
      for (let peer = 0; peer < tabCount; peer += 1) {
        if (peer === t || itemAt(closed, peer)) continue;
        const peerIn = itemAt(inn, peer);
        if (peerIn === undefined) continue;
        peerIn.push(merged);
        if (r() < 0.25) peerIn.push(merged);
      }
    };

    const recv = (t: number) => {
      if (itemAt(closed, t)) return;
      const queue = itemAt(inn, t);
      const doc = itemAt(docs, t);
      if (queue === undefined || doc === undefined || queue.length === 0) {
        return;
      }
      const pick = r() < 0.2 ? Math.floor(r() * queue.length) : 0;
      const update = itemAt(queue.splice(pick, 1), 0);
      if (update !== undefined) Y.applyUpdate(doc, update);
    };

    const agentEdit = async () => {
      if (!sim.liveCopyEnabled || sim.agentN >= 2) return;
      const stale = r() < 0.5;
      const base = stale
        ? (itemAt(
            history,
            Math.max(0, history.length - 1 - Math.floor(r() * 3)),
          ) ?? sim.savedText)
        : sim.savedText;
      sim.agentN += 1;
      const m = `AGENT${sim.agentN}`;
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
      const firstFind =
        sim.agentN === 1 ? "ctwo" : pattern === "v7-original" ? "fone" : "hone";
      const secondFind =
        sim.agentN === 1 ? "done" : pattern === "v7-original" ? "gtwo" : "itwo";
      const want: string[] = [];
      if (!rep(firstFind, `${m}x`)) return;
      want.push(`${m}x`);
      if (twoPlaces) {
        if (!rep(secondFind, `${m}y`)) return;
        want.push(`${m}y`);
      }
      const res = await runServerEdit(sim.state, "rebase-body", {
        base,
        candidate: cand,
        authored: ranges,
      });
      if (res.kind === "failed") {
        stats.agentRefused += 1;
        return;
      }
      if (res.kind === "changed" && res.state && res.text && res.update) {
        sim.state = res.state;
        sim.savedText = res.text;
        history.push(sim.savedText);
        agentWant.push(...want);
        stats.agentApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!itemAt(closed, t)) itemAt(inn, t)?.push(res.update);
        }
      }
    };

    const structuralEdit = async () => {
      if (!sim.liveCopyEnabled || sim.structuralDone) return;
      const blocks = sim.savedText.split("\n");
      const b0 = itemAt(blocks, 0);
      const p1 = itemAt(blocks, 1);
      if (blocks.length < 3 || b0 === undefined || p1 === undefined) return;
      const kind = n % 4;
      const tag = `STR${n}`;
      const addedTag = `ADD${n}`;
      const deletedBlock = kind === 1 ? (itemAt(blocks, 2) ?? "") : "";
      let nextBlocks: string[];
      if (pattern === "v7-original") {
        if (!p1.includes("fone")) return;
        if (kind === 3) sim.didSplit = true;
        const editedP1 = p1.replace("fone", tag);
        const splitAt = editedP1.indexOf(tag);
        nextBlocks =
          kind === 0
            ? [b0, editedP1, `Added after ${addedTag}`, ...blocks.slice(2)]
            : kind === 1
              ? [b0, editedP1, ...blocks.slice(3)]
              : kind === 2
                ? [b0, `Added before ${addedTag}`, editedP1, ...blocks.slice(2)]
                : [
                    b0,
                    editedP1.slice(0, splitAt + tag.length).trim(),
                    editedP1.slice(splitAt + tag.length).trim() ||
                      `Split tail ${addedTag}`,
                    ...blocks.slice(2),
                  ];
      } else if (kind === 3) {
        const splitIdx = Math.floor(n / 4) % SPLIT_ANCHORS.length;
        const splitAfter = itemAt(SPLIT_ANCHORS, splitIdx);
        let leftRaw = "";
        let rightRaw = "";
        const anchorAt = splitAfter !== undefined ? p1.indexOf(splitAfter) : -1;
        if (splitAfter !== undefined && anchorAt >= 0) {
          const cut = anchorAt + splitAfter.length;
          leftRaw = p1.slice(0, cut).trim();
          rightRaw = p1.slice(cut).trim();
        } else {
          const p1Tokens = p1.trim().split(/\s+/).filter(Boolean);
          if (p1Tokens.length < 2) return;
          const cutWord = Math.min(splitIdx + 1, p1Tokens.length - 1);
          leftRaw = p1Tokens.slice(0, cutWord).join(" ");
          rightRaw = p1Tokens.slice(cutWord).join(" ");
        }
        if (!leftRaw || !rightRaw) return;
        const tagOnRight = Math.floor(n / 20) % 2 === 1;
        const leftPart = tagOnRight ? leftRaw : `${leftRaw} ${tag}`;
        const rightPart = tagOnRight ? `${tag} ${rightRaw}` : rightRaw;
        sim.didSplit = true;
        nextBlocks = [b0, leftPart, rightPart, ...blocks.slice(2)];
      } else {
        const editedP1 = `${tag} ${p1}`;
        nextBlocks =
          kind === 0
            ? [b0, editedP1, `Added after ${addedTag}`, ...blocks.slice(2)]
            : kind === 1
              ? [b0, editedP1, ...blocks.slice(3)]
              : [b0, `Added before ${addedTag}`, editedP1, ...blocks.slice(2)];
      }
      sim.structuralDone = true;
      const candidate = nextBlocks.join("\n");
      const res = await runServerEdit(sim.state, "replace-body", {
        content: candidate,
        expected: sim.savedText,
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        sim.state = res.state;
        sim.savedText = res.text;
        history.push(sim.savedText);
        if (kind === 1 && deletedBlock.length > 0) {
          // Kind 1 intentionally removes blocks[2] (P2), so any prior agent
          // markers written into that removed block are no longer expected.
          for (let i = agentWant.length - 1; i >= 0; i -= 1) {
            const tok = itemAt(agentWant, i);
            if (tok !== undefined && deletedBlock.includes(tok)) {
              agentWant.splice(i, 1);
            }
          }
        }
        agentWant.push(tag);
        if (kind === 0 || kind === 2) agentWant.push(addedTag);
        stats.structuralApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!itemAt(closed, t)) itemAt(inn, t)?.push(res.update);
        }
      }
    };

    const doAppend = async () => {
      if (!sim.liveCopyEnabled || appendWant.length >= 1) return;
      const marker = `APP${n}`;
      const res = await runServerEdit(sim.state, "append-body", {
        blocks: `Appended ${marker}.`,
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        sim.state = res.state;
        sim.savedText = res.text;
        history.push(sim.savedText);
        appendWant.push(marker);
        stats.appendsApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!itemAt(closed, t)) itemAt(inn, t)?.push(res.update);
        }
      }
    };

    const doRestore = async () => {
      if (
        !sim.liveCopyEnabled ||
        history.length < 2 ||
        sim.restoredSnapshot !== null
      ) {
        return;
      }
      const target = itemAt(history, 0);
      if (target === undefined) return;
      const res = await runServerEdit(sim.state, "replace-body", {
        content: target,
        expected: sim.savedText,
      });
      if (res.kind === "changed" && res.state && res.text && res.update) {
        sim.state = res.state;
        sim.savedText = res.text;
        history.push(sim.savedText);
        sim.restoredSnapshot = target;
        stats.restoresApplied += 1;
        for (let t = 0; t < tabCount; t += 1) {
          if (!itemAt(closed, t)) itemAt(inn, t)?.push(res.update);
        }
      }
    };

    const shouldCloseLastTab = tabCount === 3 && n % 11 === 0;
    const shouldFlipFlagOff = n % 17 === 0;

    for (let step = 0; step < 50; step += 1) {
      if (shouldCloseLastTab && step === 25 && !itemAt(closed, tabCount - 1)) {
        await flush(tabCount - 1);
        closed[tabCount - 1] = true;
        pend[tabCount - 1] = null;
        stats.tabsClosed += 1;
      }
      if (shouldFlipFlagOff && step === 32 && sim.liveCopyEnabled) {
        sim.liveCopyEnabled = false;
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
      else if (!shouldFlipFlagOff && step === 40 && r() < 0.2)
        await doRestore();
    }

    for (let t = 0; t < tabCount; t += 1) {
      if (itemAt(closed, t)) continue;
      while (itemAt(pend, t)) act(t);
    }
    for (let round = 0; round < 3; round += 1) {
      for (let t = 0; t < tabCount; t += 1) {
        if (itemAt(closed, t)) continue;
        await flush(t);
        while ((itemAt(inn, t)?.length ?? 0) > 0) recv(t);
      }
    }
    for (let t = 0; t < tabCount; t += 1) {
      if (itemAt(closed, t)) continue;
      while ((itemAt(inn, t)?.length ?? 0) > 0) recv(t);
    }

    stats.runs += 1;
    const seedId = seedOffset * 1_000_000 + n;
    const openTexts: string[] = [];
    for (let i = 0; i < docs.length; i += 1) {
      if (itemAt(closed, i)) continue;
      const docI = itemAt(docs, i);
      if (docI !== undefined) openTexts.push(docMarkdown(docI));
    }
    const refText = itemAt(openTexts, 0) ?? sim.savedText;
    const tabsDiffer = openTexts.some((t) => t !== refText);
    const savedDiffers = sim.liveCopyEnabled && refText !== sim.savedText;

    const runState = { failed: false, splitDouble: 0, splitCut: 0 };

    const fail = (reason: string) => {
      if (!runState.failed) {
        stats.failures += 1;
        runState.failed = true;
      }
      failureCountsMap.set(reason, (failureCountsMap.get(reason) ?? 0) + 1);
      const sample = {
        seed: seedId,
        reason,
        liveCopyEnabled: sim.liveCopyEnabled,
        restored: sim.restoredSnapshot !== null,
        didSplit: sim.didSplit,
        structuralDone: sim.structuralDone,
        savedText: sim.savedText,
        openTexts,
      };
      stats.firstFailure ??= sample;
      const bucket = failureSamplesMap.get(reason) ?? [];
      if (bucket.length < 3) {
        bucket.push(sample);
        failureSamplesMap.set(reason, bucket);
      }
    };

    // Strip concurrent end-of-line USR... tokens to detect pure simultaneous
    // same-spot typing (another tab appending USR... at end-of-line mid-retype)
    // where zero letters are missing.
    const sqlWithoutExtra = typedExtra.reduce(
      (acc, tok) => acc.split(` ${tok}`).join("").split(tok).join(""),
      sim.savedText,
    );

    if (tabsDiffer) {
      fail("open_tabs_differ");
    } else if (savedDiffers) {
      fail("saved_ne_live_tabs");
    } else if (sim.restoredSnapshot === null && sim.liveCopyEnabled) {
      const cnt = (w: string) => sim.savedText.split(w).length - 1;
      // Count EVERY word of the run without stopping at the first failure so
      // patch and main are compared on identical full-run counts.
      const expectedPresentWords: string[] = [];
      for (const [w, expectedPresent] of present) {
        if (expectedPresent) expectedPresentWords.push(w);
        const c = cnt(w);
        if (c > 1) {
          if (sim.didSplit && c === 2) {
            stats.splitDouble += 1;
            runState.splitDouble += 1;
            splitDoubleByWordMap.set(w, (splitDoubleByWordMap.get(w) ?? 0) + 1);
          } else {
            fail(`word_doubled:${w}`);
          }
        }
        if (!shouldCloseLastTab) {
          if (expectedPresent && c === 0) {
            const restoredCount = sqlWithoutExtra.split(w).length - 1;
            if (typedExtra.length > 0 && restoredCount === 1) {
              stats.sameSpotInterleave += 1;
            } else if (sim.didSplit && isSubsequence(w, sqlWithoutExtra)) {
              stats.splitCut += 1;
              runState.splitCut += 1;
            } else {
              fail(
                sim.didSplit
                  ? `split_letter_missing:${w}`
                  : `word_lost_or_garbled:${w}`,
              );
            }
          } else if (!sim.didSplit && !expectedPresent && c > 0) {
            fail(`deleted_word_returned:${w}`);
          }
        }
      }
      if (sim.didSplit && !shouldCloseLastTab) {
        const missingLetter = hasMissingLetters(
          [...expectedPresentWords, ...typedExtra, ...agentWant, ...appendWant],
          sim.savedText,
        );
        if (missingLetter !== null) {
          fail(`split_letter_missing:${missingLetter}`);
        }
      }
      for (const tok of typedExtra) {
        if (!shouldCloseLastTab && cnt(tok) !== 1) {
          fail(`typed_extra_count_${cnt(tok)}:${tok}`);
        }
      }
      for (const w of [...agentWant, ...appendWant]) {
        const c = cnt(w);
        if (c !== 1) {
          const requiredWords = shouldCloseLastTab
            ? [...agentWant, ...appendWant]
            : [
                ...expectedPresentWords,
                ...typedExtra,
                ...agentWant,
                ...appendWant,
              ];
          if (
            c === 0 &&
            isSubsequence(w, sim.savedText) &&
            hasMissingLetters(requiredWords, sim.savedText) === null
          ) {
            stats.agentTagInterleave += 1;
          } else {
            fail(`server_edit_count_${c}:${w}`);
          }
        }
      }
    }

    onRun?.({
      seed: seedId,
      failed: runState.failed,
      splitDouble: runState.splitDouble,
      splitCut: runState.splitCut,
      savedText: sim.savedText,
    });

    for (const d of docs) d.destroy();
  }

  stats.splitDoubleByWord = Object.fromEntries(splitDoubleByWordMap);
  stats.failureCounts = Object.fromEntries(failureCountsMap);
  stats.failureSamples = Object.fromEntries(failureSamplesMap);
  return stats;
}

function comparePairedSplitOutcomes(
  patchRuns: readonly GeneratedRunOutcome[],
  mainRuns: readonly GeneratedRunOutcome[],
  patchTotalDouble: number,
  mainTotalDouble: number,
  patchTotalCut: number,
  mainTotalCut: number,
): {
  splitDouble: PairedSplitComparison;
  splitCut: PairedSplitCutComparison;
} {
  const splitDouble: PairedSplitComparison = {
    patchTotal: patchTotalDouble,
    mainTotal: mainTotalDouble,
    patchOnlyRuns: 0,
    mainOnlyRuns: 0,
    bothRuns: 0,
    patchOnlySamples: [],
  };
  const splitCut: PairedSplitCutComparison = {
    patchTotal: patchTotalCut,
    mainTotal: mainTotalCut,
    patchOnlyRuns: 0,
    mainOnlyRuns: 0,
    bothRuns: 0,
  };

  for (let i = 0; i < patchRuns.length; i += 1) {
    const p = itemAt(patchRuns, i);
    const m = itemAt(mainRuns, i);
    if (p === undefined || m === undefined) continue;
    if (p.splitDouble > 0 && m.splitDouble > 0) splitDouble.bothRuns += 1;
    else if (p.splitDouble > 0) {
      splitDouble.patchOnlyRuns += 1;
      if (splitDouble.patchOnlySamples.length < 5) {
        splitDouble.patchOnlySamples.push({
          seed: p.seed,
          patchSplitDouble: p.splitDouble,
          mainSplitDouble: m.splitDouble,
          patchFailed: p.failed,
          mainFailed: m.failed,
          patchSql: p.savedText,
          mainSql: m.savedText,
        });
      }
    } else if (m.splitDouble > 0) splitDouble.mainOnlyRuns += 1;

    if (p.splitCut > 0 && m.splitCut > 0) splitCut.bothRuns += 1;
    else if (p.splitCut > 0) splitCut.patchOnlyRuns += 1;
    else if (m.splitCut > 0) splitCut.mainOnlyRuns += 1;
  }

  return { splitDouble, splitCut };
}

/**
 * Runs identical seeds through both `patch` and `main` (`updateYFragment`) and
 * compares `splitDouble` and `splitCut` seed-by-seed without early-exit bias.
 */
export async function runPairedGeneratedLiveCopyChains(
  count: number,
  seedOffset = 1,
  pattern: GeneratedChainPattern = "symmetric",
): Promise<PairedGeneratedStats> {
  const patchRuns: GeneratedRunOutcome[] = [];
  const mainRuns: GeneratedRunOutcome[] = [];
  const patch = await runGeneratedLiveCopyChains(
    count,
    seedOffset,
    "patch",
    (o) => patchRuns.push(o),
    pattern,
  );
  const main = await runGeneratedLiveCopyChains(
    count,
    seedOffset,
    "main",
    (o) => mainRuns.push(o),
    pattern,
  );
  const { splitDouble, splitCut } = comparePairedSplitOutcomes(
    patchRuns,
    mainRuns,
    patch.splitDouble,
    main.splitDouble,
    patch.splitCut,
    main.splitCut,
  );
  return { runs: count, pattern, patch, main, splitDouble, splitCut };
}

export type ComparativeStats = {
  runs: number;
  wrongWithoutTyping: number;
  mainLost: number;
  patchLost: number;
  mainWrongBlock: number;
  patchWrongBlock: number;
  lostAlthoughMainKeepsIt: number;
  standardPlans: number;
  wrongWhenMainRight: number;
  rightWhenMainWrong: number;
  samples: Array<Record<string, unknown>>;
};

/**
 * Runs identical random structural scenarios (paragraphs, headings, bullet lists,
 * and tables; 2-6 top-level blocks; 1-4 agent changes including adds, removes,
 * 1- and 2-word edits, full rewrites, and splits; one concurrent person typing
 * " PERSON") against BOTH `main` (`updateYFragment`) and `patchYFragment`.
 */
export function runComparativePatchVsMain(
  count: number,
  seedOffset = 1,
  scenario: "mixed" | "delete-typed-block" | "rewrite-typed-block" = "mixed",
  start = 0,
): ComparativeStats {
  const stats: ComparativeStats = {
    runs: 0,
    wrongWithoutTyping: 0,
    mainLost: 0,
    patchLost: 0,
    mainWrongBlock: 0,
    patchWrongBlock: 0,
    lostAlthoughMainKeepsIt: 0,
    standardPlans: 0,
    wrongWhenMainRight: 0,
    rightWhenMainWrong: 0,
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

  for (let n = start; n < start + count; n += 1) {
    const r = makeRng(seedOffset * 1_000_000 + n);
    const initialCount = 2 + Math.floor(r() * 5);
    const blocks = Array.from({ length: initialCount }, (_, i) =>
      makeBlock(r, i),
    );
    const initialMd = blocks.map((b) => b.md).join("\n\n");

    const personBlockIdx = Math.floor(r() * blocks.length);
    const personBlock = must(itemAt(blocks, personBlockIdx), "personBlock");

    const next = blocks.map((b) => ({ ...b }));
    const ops = 1 + Math.floor(r() * 4);
    let nextId = initialCount;
    for (let op = 0; op < ops; op += 1) {
      const x = r();
      if (x < 0.45 && next.length > 0) {
        const idx = Math.floor(r() * next.length);
        const blk = itemAt(next, idx);
        if (blk === undefined) continue;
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
        const at = Math.floor(r() * (next.length + 1));
        next.splice(at, 0, makeBlock(r, nextId++));
      } else if (x < 0.88 && next.length > 1) {
        const candidates = next
          .map((_, i) => i)
          .filter((i) => itemAt(next, i)?.tag !== personBlock.tag);
        if (candidates.length > 0) {
          const rm = itemAt(candidates, Math.floor(r() * candidates.length));
          if (rm !== undefined) next.splice(rm, 1);
        }
      } else {
        const idx = Math.floor(r() * next.length);
        const blk = itemAt(next, idx);
        if (blk !== undefined && blk.kind === "p") {
          if (r() < 0.5) {
            blk.md = `Freshly rewritten z${op} q${op}`;
          } else {
            const parts = blk.md.split(" ");
            const mid = Math.max(1, Math.floor(parts.length / 2));
            next.splice(
              idx,
              1,
              { kind: "p", tag: blk.tag, md: parts.slice(0, mid).join(" ") },
              {
                kind: "p",
                tag: `${blk.tag}_split`,
                md: parts.slice(mid).join(" "),
              },
            );
          }
        }
      }
    }
    // The mixed series excludes direct deletion of the selected block.
    // Isolate deletion and full replacement on exactly the same initial pages.
    if (scenario !== "mixed") {
      next.splice(0, next.length, ...blocks);
      if (scenario === "delete-typed-block") next.splice(personBlockIdx, 1);
      else
        next.splice(personBlockIdx, 1, {
          kind: "p",
          tag: "new",
          md: "Entirely different text.",
        });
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
        if (!matchLeaf) throw new Error("Missing typing target");
        {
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
        const result = patchYFragment(server, targetNode);
        if (withPerson && result.standard) stats.standardPlans++;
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
    const wanted = docToNfm(nfmToDoc(targetMd));
    if (noTypePatch.md !== wanted) {
      stats.wrongWithoutTyping += 1;
      if (stats.samples.length < 10) {
        stats.samples.push({
          type: "wrongWithoutTyping",
          seed: seedOffset * 1_000_000 + n,
          initialMd,
          targetMd,
          wanted,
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
      if (mainRight && patchHas && !patchRight) stats.wrongWhenMainRight++;
      if (patchRight && mainHas && !mainRight) stats.rightWhenMainWrong++;
      if (mainHas && !mainRight) stats.mainWrongBlock += 1;
      if (patchHas && !patchRight) stats.patchWrongBlock += 1;
    }

    if (mainHas && !patchHas) {
      stats.lostAlthoughMainKeepsIt += 1;
      const sample = {
        type: "lostAlthoughMainKeepsIt",
        scenario,
        seed: seedOffset * 1_000_000 + n,
        personTag: personBlock.tag,
        personKind: personBlock.kind,
        initialMd,
        targetMd,
        mainMd: mRes.md,
        patchMd: pRes.md,
      };
      if (stats.samples.length < 10) {
        stats.samples.push(sample);
      }
    }
  }

  return stats;
}

// Independent fixtures specify what the writer meant to keep. A rewrite
// retains only the named span, while a split retains both sides in order.
const PROSE = [
  {
    language: "en",
    before: "We should ship the new editor next week.",
    after: "The team plans to release a faster editor in January.",
    kept: "editor",
  },
  {
    language: "en",
    before: "the cat and the dog ran home",
    after: "Our neighbours brought both pets inside.",
    kept: "",
  },
  {
    language: "en",
    before: "We will meet at the park and walk to the river.",
    after: "Please join our river tour tomorrow.",
    kept: "river",
  },
  {
    language: "en",
    before: "A second train leaves after the first train arrives.",
    after: "Passengers can now change platforms safely.",
    kept: "",
  },
  {
    language: "zh",
    before: "小猫和小狗一起回家了。",
    after: "明天大家去公园散步。",
    kept: "",
  },
  {
    language: "zh",
    before: "今天的会议要讨论明天的会议。",
    after: "团队决定下周发布新版本。",
    kept: "",
  },
  {
    language: "zh",
    before: "山上的风吹过山下的村子。",
    after: "湖边开满了白色小花。",
    kept: "",
  },
] as const;

type ProseFault =
  | "damaged"
  | "lost"
  | "doubled"
  | "wrongBlock"
  | "ignoredDelete";

function proseCounts() {
  return { damaged: 0, lost: 0, doubled: 0, wrongBlock: 0, ignoredDelete: 0 };
}

export function compareConcurrentProse(language: "en" | "zh", split: boolean) {
  const stats = {
    cases: 0,
    standard: 0,
    quietMismatch: 0,
    main: proseCounts(),
    patch: proseCounts(),
    worse: proseCounts(),
  };
  for (const example of PROSE) {
    if (example.language !== language) continue;
    const { before, after, kept } = example;
    // These fixtures use plain single-code-point Han characters. Do not use
    // the writer's tokenizer to decide where the independent probes belong.
    const words = Array.from(
      before.matchAll(language === "zh" ? /\p{Script=Han}/gu : /[a-z]+/gi),
    );
    const cuts = split
      ? words.slice(0, -1).map((word) => word.index + word[0].length)
      : [-1];
    for (const cut of cuts) {
      const right = cut + (language === "en" ? 1 : 0);
      const wanted = split
        ? [before.slice(0, cut), before.slice(right)]
        : [after];
      const base = new Y.Doc();
      const initial = schema.nodeFromJSON(nfmToDoc(before));
      const fragment = base.getXmlFragment(LIVE_BODY_FIELD);
      updateYFragment(
        base,
        fragment,
        initial,
        initProseMirrorDoc(fragment, schema).meta,
      );
      const original = Y.encodeStateAsUpdate(base);
      const vector = Y.encodeStateVector(base);
      base.destroy();

      const makeUpdate = (usePatch: boolean) => {
        const doc = new Y.Doc();
        try {
          Y.applyUpdate(doc, original);
          const target = schema.nodeFromJSON(nfmToDoc(wanted.join("\n")));
          const f = doc.getXmlFragment(LIVE_BODY_FIELD);
          let standard = false;
          if (usePatch) standard = patchYFragment(doc, target).standard;
          else
            updateYFragment(doc, f, target, initProseMirrorDoc(f, schema).meta);
          if (docMarkdown(doc) !== wanted.join("\n")) stats.quietMismatch++;
          return { update: Y.encodeStateAsUpdate(doc, vector), standard };
        } finally {
          doc.destroy();
        }
      };
      const main = makeUpdate(false);
      const patch = makeUpdate(true);

      function probe(at: number, remove: string, insert: string) {
        const block =
          split && (at > cut || (at === cut && remove !== "")) ? 1 : 0;
        const expected = [...wanted];
        const unchanged =
          kept && before.indexOf(kept) === at && kept === remove;
        if (remove && (split || unchanged)) {
          const offset = split
            ? at - (block ? right : 0)
            : after.indexOf(remove);
          const target = must(itemAt(expected, block), "target paragraph");
          expected[block] =
            target.slice(0, offset) + target.slice(offset + remove.length);
        }

        const check = (update: Uint8Array) => {
          const peer = new Y.Doc();
          const faults = new Set<ProseFault>();
          try {
            Y.applyUpdate(peer, original);
            spliceParagraph(peer, 0, at, at + remove.length, insert);
            const text = must(itemAt(leafTextNodes(peer), 0), "initial text");
            const position = insert
              ? Y.createRelativePositionFromTypeIndex(text, at)
              : null;
            Y.applyUpdate(peer, update);
            const actual = paragraphTexts(peer);
            if (position) {
              const resolved = Y.createAbsolutePositionFromRelativePosition(
                position,
                peer,
              );
              const index = leafTextNodes(peer).findIndex(
                (node) => node === resolved?.type,
              );
              const line = itemAt(actual, index);
              if (
                !resolved ||
                !line ||
                !line.startsWith(insert, resolved.index)
              ) {
                faults.add("lost");
              } else {
                if (index !== block) faults.add("wrongBlock");
                const left = line.slice(0, resolved.index);
                const rest = line.slice(resolved.index + insert.length);
                actual[index] = left + rest;
                // A surviving insertion may still bisect an entirely new word.
                if (
                  !split &&
                  /[a-z]$/i.test(left) &&
                  /^[a-z]/i.test(rest) &&
                  !(
                    kept &&
                    at > before.indexOf(kept) &&
                    at < before.indexOf(kept) + kept.length
                  )
                )
                  faults.add("damaged");
              }
            }
            if (actual.join("\n") !== expected.join("\n")) {
              if (remove && actual.join("\n") === wanted.join("\n"))
                faults.add(insert ? "doubled" : "ignoredDelete");
              else faults.add("damaged");
            }
            return faults;
          } finally {
            peer.destroy();
          }
        };
        const baseline = check(main.update);
        const current = check(patch.update);
        stats.cases++;
        if (patch.standard) stats.standard++;
        for (const fault of baseline) stats.main[fault]++;
        for (const fault of current) {
          stats.patch[fault]++;
          if (!baseline.has(fault)) stats.worse[fault]++;
        }
      }
      for (let at = 0; at <= before.length; at++) probe(at, "", " TYPED");
      for (const word of words) {
        probe(word.index, word[0], "");
        probe(word.index, word[0], word[0]);
      }
    }
  }
  return stats;
}

// A full rewrite can recycle a phrase without preserving the identity of the
// old words. The oracle uses the intended rewrite, including every space.
export function compareRewriteDeletions(seed: number, rounds: number) {
  const rng = makeRng(seed);
  function pick(options: string[]) {
    return must(
      itemAt(options, Math.floor(rng() * options.length)),
      "rewrite choice",
    );
  }
  const counts = () => ({ cases: 0, main: 0, patch: 0, worse: 0 });
  const results = { prose: counts(), boundary: counts(), chinese: counts() };
  function check(
    group: keyof typeof results,
    initial: string,
    target: string,
    prefix = "",
    suffix = "",
  ) {
    const words = Array.from(
      initial.matchAll(group === "chinese" ? /\p{Script=Han}/gu : /[a-z]+/gi),
    );
    for (const [i, word] of words.entries()) {
      for (const last of words.slice(i, i + 4)) {
        const start = word.index;
        const end = last.index + last[0].length;
        // Only a shared beginning and end are carried over in these rewrites.
        const suffixAt = initial.length - suffix.length;
        const expected =
          prefix.slice(0, start) +
          prefix.slice(end) +
          target.slice(prefix.length, target.length - suffix.length) +
          suffix.slice(0, Math.max(0, start - suffixAt)) +
          suffix.slice(Math.max(0, end - suffixAt));
        const { main, patch } = comparePatchVsMain({
          initial,
          target,
          peerEdit: (doc) => spliceParagraph(doc, 0, start, end, ""),
        });
        const tally = results[group];
        tally.cases++;
        const a = itemAt(main, 0) !== expected;
        const b = itemAt(patch, 0) !== expected;
        if (a) tally.main++;
        if (b) tally.patch++;
        if (!a && b) tally.worse++;
      }
    }
  }
  for (const { before, after, language } of PROSE)
    check(language === "zh" ? "chinese" : "prose", before, after);
  check(
    "chinese",
    "今天的会议要讨论明天的计划。",
    "明天的发布会需要大家参加。",
  );
  for (let i = 0; i < rounds; i++) {
    const phrase = pick([
      "in the morning",
      "on the way home",
      "the end of the day",
      "the same time",
      "at the end of",
    ]);
    const subject = pick(["neighbours", "teachers", "parents", "friends"]);
    check(
      "prose",
      `Our ${subject} met ${phrase} to talk about the plan.`,
      `Several ${subject} will leave ${phrase} to see the show.`,
    );
    check(
      "chinese",
      `今天的${pick(["会议", "课程", "报告"])}主要讨论下个星期的工作安排。`,
      "明天主要讨论下个星期的工作安排和预算。",
    );
    const end = pick(["house", "station", "shop", "hotel"]);
    check(
      "boundary",
      `We ${pick(["like", "remember", "visited"])} the old ${end}.`,
      `We ${pick(["found", "sold", "bought"])} the new ${end}.`,
      "We ",
      ` ${end}.`,
    );
    check(
      "boundary",
      `They sang at the end of the long ${end}.`,
      `They waited at the end of the narrow ${end}.`,
      "They ",
      ` ${end}.`,
    );
  }
  return results;
}

// Probe both languages in a split and an extra paragraph that competes
// for the same source words. Compare exact first-piece edits against main.
export function compareSplitDestinations(seed: number, rounds: number) {
  const random = makeRng(seed);
  const result = {
    mixed: { runs: 0, wrong: 0, worse: 0 },
    similar: { runs: 0, wrong: 0, worse: 0 },
  };
  function pick(values: string[]) {
    return must(
      itemAt(values, Math.floor(random() * values.length)),
      "split choice",
    );
  }
  for (let i = 0; i < rounds; i++) {
    const first = pick(["ship", "house", "road", "river", "gate"]);
    const second = pick(["blue", "green", "small", "stone"]);
    const left = first + " " + second;
    const marker = pick(["", "- "]);
    const prose = pick([
      "你好世界，今天天气很好。",
      "東京から東京まで歩く。",
      "今天的会议要讨论明天的计划。",
    ]);
    for (const kind of ["mixed", "similar"] as const) {
      const right = kind === "mixed" ? prose : "stone river blue small";
      const pieces =
        kind === "mixed"
          ? [left, right]
          : [left, first + " cloud stone", right];
      const target = pieces.map((piece) => marker + piece).join("\n");
      for (const action of ["insert", "delete", "retype"] as const) {
        const insertion = action === "insert";
        const at = insertion ? first.length : first.length + 1;
        const replacement = insertion
          ? " TYPED"
          : action === "delete"
            ? ""
            : second;
        const { main, patch } = comparePatchVsMain({
          initial: marker + left + " " + right,
          target,
          compareLeaves: true,
          peerEdit: (doc) => {
            const vector = Y.encodeStateVector(doc);
            const text = must(itemAt(leafTextNodes(doc), 0), "split leaf");
            if (!insertion) text.delete(at, second.length);
            if (replacement) text.insert(at, replacement);
            return Y.encodeStateAsUpdate(doc, vector);
          },
        });
        const expected = [
          insertion ? first + " TYPED " + second : first + " " + replacement,
          ...pieces.slice(1),
        ];
        const correct = (value: string[]) =>
          JSON.stringify(value) === JSON.stringify(expected);
        const tally = result[kind];
        tally.runs++;
        if (!correct(patch)) {
          tally.wrong++;
          if (correct(main)) tally.worse++;
        }
      }
    }
  }
  return result;
}

// Pin both writer IDs so a Yjs insertion tie cannot masquerade as a change
// in the way inline children were matched.
export function compareInlineEdits(seed: number, rounds: number) {
  const random = makeRng(seed);
  const stats = { runs: 0, different: 0 };
  for (let i = 0; i < rounds; i++) {
    const words = ["Ask", "Dana", "about", "the", "next", "release", "today"];
    const cut = 1 + Math.floor(random() * (words.length - 2));
    const prefix = words.slice(0, cut).join(" ");
    const tail = words.slice(cut + 1).join(" ");
    const word = must(itemAt(words, cut), "middle word");
    const initial = words.join(" ");
    for (const inline of [
      "<br>",
      '<mention-user url="user://dana@example.com">Dana</mention-user>',
      "$x+1$",
    ]) {
      const target = prefix + " " + inline + " " + tail;
      const at = Math.floor(random() * (initial.length - 1));
      for (const [start, end, insert] of [
        [0, 0, "Please "],
        [at, at + 1, ""],
        [at, at + 1, initial.slice(at, at + 1)],
        [prefix.length + 1, prefix.length + 1 + word.length, word],
      ] as const) {
        const { mainMd, patchMd } = comparePatchVsMain({
          initial,
          target,
          matcherOnly: true,
          clientIds: i % 2 ? [30, 40] : [40, 30],
          peerEdit: (doc) => spliceParagraph(doc, 0, start, end, insert),
        });
        stats.runs++;
        if (mainMd !== patchMd) stats.different++;
      }
    }
  }
  return stats;
}
