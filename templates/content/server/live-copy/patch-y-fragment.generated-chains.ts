import {
  initProseMirrorDoc,
  updateYFragment,
  yXmlFragmentToProseMirrorRootNode,
} from "@tiptap/y-tiptap";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { nfmToDoc } from "../../shared/nfm.js";
import { patchScratchFragment, patchYFragment } from "./patch-y-fragment.js";

function itemAt<T>(items: ArrayLike<T>, index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

const schema = createContentEditorStructuralSchema();
export function must<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to be defined`);
  }
  return value;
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
    const paras = paragraphTexts(server);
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
    if (noTypeMain.md !== noTypePatch.md) {
      stats.wrongWithoutTyping += 1;
      if (stats.samples.length < 10) {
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
