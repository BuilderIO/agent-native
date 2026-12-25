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

function paragraphText(doc: Y.Doc, blockIndex: number): string {
  return yXmlFragmentToProseMirrorRootNode(
    doc.getXmlFragment(LIVE_BODY_FIELD),
    schema,
  ).child(blockIndex).textContent;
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

function must<T>(value: T | null | undefined, label: string): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${label} to be defined`);
  }
  return value;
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
  restoresApplied: number;
  appendsApplied: number;
  flagOffSwitches: number;
  tabsClosed: number;
};

/**
 * Generated multi-tab live-copy simulation using the real `tasks` handlers and
 * real `Y.Doc`s: 2 and 3 tabs, delayed/out-of-order/repeated updates, agent
 * edits from fresh and stale bases in 1 and 2 places, History restore
 * (`replace-body`), `append-body`, a tab closing mid-run, and the live-copy
 * flag turning off mid-typing.
 */
export async function runGeneratedLiveCopyChains(
  count: number,
  seedOffset = 1,
): Promise<GeneratedSuiteStats> {
  const P0 = "aone atwo bone btwo cone ctwo done dtwo";
  const P1 = "eone etwo fone ftwo gone gtwo";
  const seed = await runTask("liveCopy.seed", {
    state: null,
    source: `${P0}\n\n${P1}`,
  });
  if (seed.kind !== "changed" || !seed.state || !seed.text) {
    throw new Error(`Seed failed: ${JSON.stringify(seed)}`);
  }

  const initialState = must(seed.state, "seed.state");
  const initialText = must(seed.text, "seed.text");

  const stats: GeneratedSuiteStats = {
    runs: 0,
    failures: 0,
    agentApplied: 0,
    agentRefused: 0,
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
    const agentWant: string[] = [];
    const appendWant: string[] = [];
    let agentN = 0;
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
      const el = docs[t]?.getXmlFragment(LIVE_BODY_FIELD).get(b);
      if (!(el instanceof Y.XmlElement)) return null;
      const first = el.get(0);
      return first instanceof Y.XmlText ? first : null;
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
      const words = own[t];
      if (!words || words.length === 0) return;
      const w = words[Math.floor(r() * words.length)];
      if (!w) return;
      const b = P0.includes(w) ? 0 : 1;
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
        // Live-copy flag turned off mid-typing: legacy SQL keeps advancing
        // without deriving from `_collab_docs`, while open tabs still sync over
        // Yjs until a reconnect/re-conversion.
        const tabDoc = docs[t];
        if (tabDoc) sql = docMarkdown(tabDoc);
      }
      for (let peer = 0; peer < tabCount; peer += 1) {
        if (peer === t || closed[peer]) continue;
        inn[peer]?.push(merged);
        // Simulate repeated/duplicate update delivery on polled connections.
        if (r() < 0.25) inn[peer]?.push(merged);
      }
    };

    const recv = (t: number) => {
      if (closed[t]) return;
      const queue = inn[t];
      if (!queue || queue.length === 0) return;
      // Deliver in-order or slightly out-of-order.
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
      // Restore only once all tabs have no in-flight local edits for clean
      // expected-state scoring, or restore an earlier checkpoint via
      // `replace-body` with `expected: sql`.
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
      if (x < 0.48) act(t);
      else if (x < 0.68) await flush(t);
      else if (x < 0.88) recv(t);
      else if (x < 0.96) await agentEdit();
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
    const openIndices = docs
      .map((_, i) => i)
      .filter((i) => !closed[i]);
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
        if (!shouldCloseLastTab) {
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

describe("patchYFragment and live-copy granular edits", () => {
  it("rebase-body applies two edits in one paragraph without disturbing concurrent retype between them", async () => {
    const source = "aone ctwo btwo done dtwo";
    const seed = await runTask("liveCopy.seed", { state: null, source });
    expect(seed.kind).toBe("changed");

    const seedState = must(seed.state, "seed.state");
    const tab = new Y.Doc();
    Y.applyUpdate(tab, seedState);
    // Tab deletes "btwo" and starts retyping "btwo" between "ctwo" and "done" (unsent).
    const delAt = source.indexOf("btwo");
    const uDel = spliceParagraph(tab, 0, delAt, delAt + 4, "");
    const uRetype = spliceParagraph(tab, 0, delAt, delAt, "btwo");

    // Agent replaces "ctwo" -> "AGENTx" AND "done" -> "AGENTy" in one rebase-body edit.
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

    // Merge the tab's concurrent delete+retype with the agent's two-place update.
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

    // Edit two places in the formatted paragraph AND two places in a table cell.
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

    // Comment anchor text preserves the untouched middle text cleanly.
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

    // Verify inline mention atom (`contentReference`) keeps its exact Y.XmlElement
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

  it("falls back to updateYFragment for an unmatchable block only, never for the whole page", () => {
    const doc = new Y.Doc();
    const frag = doc.getXmlFragment(LIVE_BODY_FIELD);
    const initial = schema.nodeFromJSON(
      nfmToDoc("aone ctwo btwo done dtwo\n\nUntouched middle block\n\nFallback block text"),
    );
    patchYFragment(doc, frag, initial);

    // Clone a peer tab before introducing an unmatchable non-string embed in block 2.
    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));

    // Peer concurrently deletes and retypes "btwo" in block 0.
    const btwoAt = "aone ctwo ".length;
    const uPeer = Y.mergeUpdates([
      spliceParagraph(peer, 0, btwoAt, btwoAt + 4, ""),
      spliceParagraph(peer, 0, btwoAt, btwoAt, "btwo"),
    ]);

    // Inject a non-string embed into block 2's Y.XmlText so block 2 cannot be
    // matched granularly and must trigger the single-block `updateYFragment` fallback.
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

    // Block 1 kept its exact Y.XmlElement identity (never touched).
    expect(frag.get(1)).toBe(block1Before);
    // Block 2 fell back cleanly and matches the target text.
    expect(paragraphText(doc, 2)).toBe("Fallback block updated");

    // Block 0 still patched granularly: merging peer's concurrent retype of
    // "btwo" keeps "btwo" once with zero doubling or garbling!
    Y.applyUpdate(doc, uPeer);
    Y.applyUpdate(peer, serverUpdate);
    expect(paragraphText(doc, 0)).toBe("aone AGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 0)).toBe("aone AGENTx btwo AGENTy dtwo");
    expect(paragraphText(peer, 1)).toBe("Untouched middle block");
    expect(paragraphText(peer, 2)).toBe("Fallback block updated");

    doc.destroy();
    peer.destroy();
  });

  it("passes 150 generated multi-tab, delayed/repeated, stale-base, restore, close, and flag-off chains", async () => {
    const stats = await runGeneratedLiveCopyChains(150, 1);
    expect(stats.failures, JSON.stringify(stats.firstFailure)).toBe(0);
    expect(stats.runs).toBe(150);
    expect(stats.agentApplied).toBeGreaterThan(0);
    expect(stats.appendsApplied).toBeGreaterThan(0);
    expect(stats.flagOffSwitches).toBeGreaterThan(0);
    expect(stats.tabsClosed).toBeGreaterThan(0);
  });
});
