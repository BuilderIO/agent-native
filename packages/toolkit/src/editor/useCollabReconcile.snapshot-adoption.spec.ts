// @vitest-environment happy-dom

import { Editor as CoreEditor } from "@tiptap/core";
import { useEditor, type Editor } from "@tiptap/react";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

import { createRichMarkdownExtensions } from "./RichMarkdownEditor.js";
import { applyDocSurgically, defaultParseValue } from "./surgical-apply.js";
import {
  getEditorMarkdown,
  useCollabReconcile,
  type UseCollabReconcileOptions,
} from "./useCollabReconcile.js";

type AdoptionRequest = Parameters<
  NonNullable<UseCollabReconcileOptions["requestSnapshotAdoption"]>
>[0];
type AdoptionResult = Awaited<
  ReturnType<NonNullable<UseCollabReconcileOptions["requestSnapshotAdoption"]>>
>;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  setVisibility("visible");
  container.remove();
});

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
}

const BASELINE = "Alpha paragraph.\n\nBravo paragraph.";
const OUTSIDE = "Alpha paragraph.\n\nOutside paragraph.\n\nBravo paragraph.";

/**
 * Tabs that share a page through a server doc. Each tab's own updates wait in
 * an outbox, as a throttled background tab's debounced push does, until
 * `push` sends them; the server relays what it takes in to the other tabs.
 */
function makeTabs(
  count: number,
  options: {
    visible: boolean;
    adoption: "server" | "none";
    seed?: string;
    /** Another tab, listed as present, that these take for the lead. */
    otherLead?: boolean;
  },
) {
  const server = new Y.Doc();
  const seedEditor = new CoreEditor({
    extensions: createRichMarkdownExtensions({ dialect: "gfm", ydoc: server }),
  });
  seedEditor.commands.setContent(options.seed ?? BASELINE);
  seedEditor.destroy();

  const docs = Array.from({ length: count }, (_, index) => {
    const doc = new Y.Doc();
    doc.clientID = index + 1;
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(server), "remote");
    return doc;
  });
  const outboxes: Uint8Array[][] = docs.map(() => []);
  docs.forEach((doc, index) => {
    doc.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin !== "remote") outboxes[index]!.push(update);
    });
  });
  // Holds back the server's relay, as for a revision another server took in
  // that has not reached the tabs yet.
  let relayPaused = false;
  server.on("update", (update: Uint8Array, origin: unknown) => {
    if (relayPaused) return;
    docs.forEach((doc, index) => {
      if (origin !== `tab-${index}`) Y.applyUpdate(doc, update, "remote");
    });
  });
  const push = (index: number) => {
    for (const update of outboxes[index]!.splice(0)) {
      Y.applyUpdate(server, update, `tab-${index}`);
    }
  };

  const awareness = docs.map((doc) => {
    const state = new Awareness(doc);
    if (options.otherLead)
      state.getStates().set(0, {
        user: { name: "Closed tab" },
        visible: true,
        canFlushDocument: true,
      });
    docs.forEach((_, peer) => {
      state.getStates().set(peer + 1, {
        user: { name: `Tab ${peer + 1}` },
        visible: options.visible,
        canFlushDocument: true,
      });
    });
    return state;
  });

  let savedRevision = "revision-1";
  // Saved bodies by revision, as the server reads them when it adopts one.
  const bodies = new Map<string, string>();
  let rebaseWithoutRevision = false;
  let lostAnswers = 0;
  let failuresLeft = 0;
  let failureStatus = 503;
  const adoptionCalls: Array<{ index: number; revision: string }> = [];
  const pendingAdoptions: Array<() => void> = [];
  const heldTabs = new Set<number>();
  const heldAnswers: Array<() => void> = [];
  // The server's half, as `adoptSnapshotOnce` does it: one adoption per
  // revision, and none from a proposal built before another revision landed.
  const adopt = (index: number, request: AdoptionRequest) =>
    new Promise<AdoptionResult>((settled, rejected) => {
      adoptionCalls.push({ index, revision: request.revision });
      // The saved body may move on after the server checks it.
      const savedAtCheck = savedRevision;
      const deliver = (send: () => void) =>
        heldTabs.has(index) ? heldAnswers.push(send) : send();
      const resolve = (result: AdoptionResult) =>
        deliver(() => settled(result));
      const reject = (error: unknown) => deliver(() => rejected(error));
      pendingAdoptions.push(() => {
        if (failuresLeft > 0) {
          failuresLeft -= 1;
          reject(
            Object.assign(new Error("unavailable"), { status: failureStatus }),
          );
          return;
        }
        const marker = server.getMap("agentNativeSnapshotAdoption");
        if (rebaseWithoutRevision) {
          resolve({
            status: "rebase",
            adoptedRevision: null,
            state: Y.encodeStateAsUpdate(server),
          });
          return;
        }
        const adopted = (marker.get("revision") as string | undefined) ?? null;
        const proposal = new Y.Doc();
        Y.applyUpdate(proposal, request.update);
        const base =
          (proposal.getMap("agentNativeSnapshotAdoption").get("revision") as
            | string
            | undefined) ?? null;
        // Whether the proposal was built on everything the server holds.
        const merged = new Y.Doc();
        Y.applyUpdate(merged, request.update);
        Y.applyUpdate(merged, Y.encodeStateAsUpdate(server));
        const current = Y.equalSnapshots(
          Y.snapshot(merged),
          Y.snapshot(proposal),
        );
        merged.destroy();
        proposal.destroy();
        const answer = (status: AdoptionResult["status"]) =>
          resolve({
            status,
            adoptedRevision: adopted,
            adoptedBody: (marker.get("body") as string | undefined) ?? null,
            state: Y.encodeStateAsUpdate(server),
          });
        if (adopted === request.revision) return answer("already-adopted");
        if (adopted !== base || !current) return answer("rebase");
        if (request.revision !== savedAtCheck) return answer("stale");
        server.transact(() => {
          Y.applyUpdate(server, request.update);
          marker.set("revision", request.revision);
          marker.set("body", bodies.get(request.revision)!);
        }, "adoption");
        if (lostAnswers > 0) {
          lostAnswers -= 1;
          reject(new Error("The answer was lost after the server took it"));
          return;
        }
        resolve({
          status: "adopted",
          adoptedRevision: request.revision,
          adoptedBody: bodies.get(request.revision)!,
          state: Y.encodeStateAsUpdate(server),
        });
      });
    });
  const settleAdoptions = () => {
    for (const settle of pendingAdoptions.splice(0)) settle();
  };

  const editors: Array<Editor | null> = docs.map(() => null);
  const reconciled: Array<{ status: string; baseRevision: string }> = [];
  let extraOptions: Partial<UseCollabReconcileOptions> = {};
  // Whether each tab registers what it types, as a host that saves does.
  let emitsTyping = false;
  const tabOptions = new Map<number, Partial<UseCollabReconcileOptions>>();
  function Tab({
    index,
    value,
    revision,
    updatedAt,
  }: {
    index: number;
    value: string;
    revision: string;
    updatedAt: string;
  }) {
    const guardsRef = React.useRef<ReturnType<
      typeof useCollabReconcile
    > | null>(null);
    const editor = useEditor({
      extensions: createRichMarkdownExtensions({
        dialect: "gfm",
        ydoc: docs[index],
      }),
      onUpdate: ({ transaction }) => {
        const guards = guardsRef.current;
        const typedIn = editors[index];
        if (
          guards &&
          typedIn &&
          !guards.shouldIgnoreUpdate(transaction) &&
          emitsTyping
        ) {
          guards.registerEmitted(getEditorMarkdown(typedIn));
        }
        guards?.reportRemoteUpdate(transaction);
      },
    });
    editors[index] = editor;
    const requestCollabSync = React.useCallback(async () => {
      Y.applyUpdate(
        docs[index]!,
        Y.encodeStateAsUpdate(server, Y.encodeStateVector(docs[index]!)),
        "remote",
      );
      return { status: "synced" as const };
    }, [index]);
    const requestSnapshotAdoption = React.useCallback(
      (request: AdoptionRequest) => adopt(index, request),
      [index],
    );
    guardsRef.current = useCollabReconcile({
      editor,
      ydoc: docs[index],
      awareness: awareness[index],
      collabSynced: true,
      value,
      contentUpdatedAt: updatedAt,
      contentRevision: revision,
      requestCollabSync,
      requestSnapshotAdoption:
        options.adoption === "server" ? requestSnapshotAdoption : undefined,
      onBaseAwareReconcile: (result) =>
        reconciled.push({
          status: result.status,
          baseRevision: result.baseRevision,
        }),
      getMarkdown: (editorToRead) => getEditorMarkdown(editorToRead),
      initialAppliedUpdatedAt: null,
      overlapPolicy: "prefer-live",
      editable: true,
      ...extraOptions,
      ...tabOptions.get(index),
    });
    return React.createElement("div");
  }
  const renderEach = (
    props: Array<{ value: string; revision: string; updatedAt: string }>,
  ) =>
    act(() => {
      props.forEach((tab) => bodies.set(tab.revision, tab.value));
      root.render(
        React.createElement(
          React.Fragment,
          null,
          ...docs.map((_, index) =>
            React.createElement(Tab, { ...props[index]!, index, key: index }),
          ),
        ),
      );
    });
  const render = (props: {
    value: string;
    revision: string;
    updatedAt: string;
  }) =>
    act(() => {
      bodies.set(props.revision, props.value);
      root.render(
        React.createElement(
          React.Fragment,
          null,
          ...docs.map((_, index) =>
            React.createElement(Tab, { ...props, index, key: index }),
          ),
        ),
      );
    });

  return {
    docs,
    server,
    render,
    push,
    settleAdoptions,
    renderEach,
    settleOneAdoption: () => pendingAdoptions.shift()?.(),
    settleLastAdoption: () => pendingAdoptions.pop()?.(),
    setTabOptions: (
      index: number,
      next: Partial<UseCollabReconcileOptions>,
    ) => {
      tabOptions.set(index, next);
    },
    /** Settles adoptions before sync has carried them to any tab. */
    settleAdoptionsUnrelayed: () => {
      relayPaused = true;
      try {
        settleAdoptions();
      } finally {
        relayPaused = false;
      }
    },
    /** A peer's paragraph that reaches the server, and every tab, live. */
    peerAppends: (text: string) => {
      const writer = new CoreEditor({
        extensions: createRichMarkdownExtensions({
          dialect: "gfm",
          ydoc: server,
        }),
      });
      try {
        act(() => {
          writer.commands.insertContentAt(writer.state.doc.content.size, {
            type: "paragraph",
            content: [{ type: "text", text }],
          });
        });
      } finally {
        writer.destroy();
      }
    },
    deleteFirstParagraph: (index: number) =>
      act(() => {
        const editor = editors[index]!;
        editor.commands.deleteRange({
          from: 0,
          to: editor.state.doc.child(0).nodeSize,
        });
      }),
    /** Sends a tab's updates to the server without the server relaying them. */
    pushUnrelayed: (index: number) => {
      relayPaused = true;
      try {
        push(index);
      } finally {
        relayPaused = false;
      }
    },
    adoptionCalls,
    reconciled,
    setOptions: (next: Partial<UseCollabReconcileOptions>) => {
      extraOptions = next;
    },
    /**
     * Types at `at`, the start of the first paragraph by default, without
     * pushing it.
     */
    type: (index: number, text: string, at = 1) =>
      act(() => {
        editors[index]!.commands.insertContentAt(at, text);
      }),
    deleteRange: (index: number, from: number, to: number) =>
      act(() => {
        editors[index]!.commands.deleteRange({ from, to });
      }),
    /** Rewrites the paragraph reading `from`, or deletes it. */
    rewrite: (index: number, from: string, to: string | null) =>
      act(() => {
        const editor = editors[index];
        if (!editor) throw new Error("That tab has no editor.");
        editor.state.doc.forEach((node, at) => {
          if (node.textContent !== from) return;
          if (to === null)
            editor.commands.deleteRange({ from: at, to: at + node.nodeSize });
          else
            editor.commands.insertContentAt(
              { from: at + 1, to: at + node.nodeSize - 1 },
              to,
            );
        });
      }),
    rebaseWithoutRevision: () => {
      rebaseWithoutRevision = true;
    },
    loseNextAnswer: () => {
      lostAnswers += 1;
    },
    registerTyping: () => {
      emitsTyping = true;
    },
    /** Another editor's adoption of `revision`, which no tab has yet. */
    adoptElsewhere: (value: string, revision: string) => {
      bodies.set(revision, value);
      relayPaused = true;
      const writer = new CoreEditor({
        extensions: createRichMarkdownExtensions({
          dialect: "gfm",
          ydoc: server,
        }),
      });
      try {
        server.transact(() => {
          applyDocSurgically(
            writer as unknown as Editor,
            defaultParseValue(writer as unknown as Editor, value)!,
          );
          const marker = server.getMap("agentNativeSnapshotAdoption");
          marker.set("revision", revision);
          marker.set("body", value);
        }, "elsewhere");
      } finally {
        writer.destroy();
        relayPaused = false;
      }
    },
    holdAnswersFor: (index: number) => heldTabs.add(index),
    deliverHeldAnswers: () => {
      heldTabs.clear();
      for (const send of heldAnswers.splice(0)) send();
    },
    failNextAdoptions: (count: number, status = 503) => {
      failuresLeft = count;
      failureStatus = status;
    },
    saveRevision: (revision: string) => {
      savedRevision = revision;
    },
    markdown: () => editors.map((editor) => getEditorMarkdown(editor!)),
    serverMarkdown: () => {
      const reader = new CoreEditor({
        extensions: createRichMarkdownExtensions({
          dialect: "gfm",
          ydoc: server,
        }),
      });
      try {
        return getEditorMarkdown(reader as unknown as Editor);
      } finally {
        reader.destroy();
      }
    },
    dispose: () => {
      act(() => root.unmount());
      root = createRoot(container);
      awareness.forEach((state) => state.destroy());
      docs.forEach((doc) => doc.destroy());
      server.destroy();
    },
  };
}

const FIRST = {
  value: BASELINE,
  revision: "revision-1",
  updatedAt: "2024-01-01T00:00:01.000Z",
};
const SECOND = {
  value: OUTSIDE,
  revision: "revision-2",
  updatedAt: "2024-01-01T00:00:02.000Z",
};

describe("useCollabReconcile — snapshot adoption", () => {
  it.each([
    ["the lead tab's push lags", true],
    ["every tab is in the background", false],
  ])(
    "keeps one copy of an outside write when two tabs both take it in (%s)",
    async (_case, visible) => {
      vi.useFakeTimers();
      if (!visible) setVisibility("hidden");
      const tabs = makeTabs(2, { visible, adoption: "server" });
      const merges: Array<{ setAside: number }> = [];
      tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
      try {
        tabs.render(FIRST);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        expect(tabs.markdown()).toEqual([BASELINE, BASELINE]);

        tabs.saveRevision(SECOND.revision);
        tabs.render(SECOND);
        // Past the lead's settle wait and the other tab's failover, with
        // neither tab's push or proposal through yet.
        await act(async () => vi.advanceTimersByTimeAsync(8000));
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(8000));
        tabs.settleAdoptions();
        tabs.push(0);
        tabs.push(1);
        await act(async () => vi.advanceTimersByTimeAsync(8000));

        expect(tabs.markdown()).toEqual([OUTSIDE, OUTSIDE]);
        expect(tabs.serverMarkdown()).toBe(OUTSIDE);
        // One merge, counted by the tab whose proposal the server adopted.
        expect(merges).toEqual([{ setAside: 0 }]);
      } finally {
        tabs.dispose();
      }
    },
  );

  it("takes an outside write into a single background tab once", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));

      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      // The same snapshot again, as a refetch delivers it.
      tabs.render({ ...SECOND });
      await act(async () => vi.advanceTimersByTimeAsync(8000));
      tabs.settleAdoptions();
      tabs.push(0);
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: "revision-2" },
      ]);
      expect(tabs.markdown()).toEqual([OUTSIDE]);
      expect(tabs.serverMarkdown()).toBe(OUTSIDE);
    } finally {
      tabs.dispose();
    }
  });

  it("counts an outside write it hands the server once", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));

      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.render({ ...SECOND });
      await act(async () => vi.advanceTimersByTimeAsync(8000));

      expect(tabs.markdown()).toEqual([OUTSIDE]);
      expect(merges).toEqual([{ setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("counts a change it sets aside for overlapping the tab's typing", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Typed. ");

      const revised = {
        value: "Alpha paragraph, revised.\n\nBravo paragraph.",
        revision: "revision-2",
        updatedAt: "2024-01-01T00:00:02.000Z",
      };
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(8000));

      expect(tabs.markdown()).toEqual([
        "Typed. Alpha paragraph.\n\nBravo paragraph.",
      ]);
      expect(tabs.adoptionCalls).toEqual([]);
      expect(merges).toEqual([{ setAside: 1 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("takes in a write beside the tab's typing without waiting for a pause", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    tabs.setOptions({ isEditorFocused: () => true });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Typed. ");

      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: SECOND.revision },
      ]);
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(tabs.markdown()).toEqual([
        "Typed. Alpha paragraph.\n\nOutside paragraph.\n\nBravo paragraph.",
      ]);
      expect(tabs.reconciled.map(({ status }) => status)).toEqual(["merged"]);
    } finally {
      tabs.dispose();
    }
  });

  const threeParagraphs = {
    value: "Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
    revision: "revision-1",
    updatedAt: "2024-01-01T00:00:01.000Z",
  };
  it.each([
    {
      name: "takes in a write the server merged into the tab's save while the tab types past it",
      typed: { text: "Typed. ", at: 1 },
      held: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      sent: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 8 },
      answered:
        "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, revised.",
      told: "revision-2",
      adoptions: [{ index: 0, revision: "revision-2" }],
      shown:
        "Typed. More. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, revised.",
      statuses: ["merged"],
    },
    {
      name: "sets that write aside while the tab types past it when the host does not say it answers the tab's save",
      typed: { text: "Typed. ", at: 1 },
      held: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      sent: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 8 },
      answered:
        "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, revised.",
      told: null,
      adoptions: [],
      shown:
        "Typed. More. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      statuses: [],
    },
    {
      name: "sets that write aside while the tab types past it when the host's save answered another revision",
      typed: { text: "Typed. ", at: 1 },
      held: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      sent: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 8 },
      answered:
        "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, revised.",
      told: "revision-0",
      adoptions: [],
      shown:
        "Typed. More. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      statuses: [],
    },
    {
      name: "sets that write aside while the tab types before the words its save sent",
      typed: { text: "Typed. ", at: 1 },
      held: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      sent: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 1 },
      answered:
        "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, revised.",
      told: "revision-2",
      adoptions: [],
      shown:
        "More. Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      statuses: [],
    },
    {
      name: "keeps the tab's words when the server's answer to its save dropped them",
      typed: { text: "Foo. ", at: 19 },
      held: "Alpha paragraph.\n\nFoo. Bravo paragraph.\n\nCharlie paragraph.",
      sent: "Alpha paragraph.\n\nFoo. Bravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 1 },
      answered:
        "Alpha paragraph.\n\nBravo paragraph, agent.\n\nCharlie paragraph.",
      told: "revision-2",
      adoptions: [],
      shown:
        "More. Alpha paragraph.\n\nFoo. Bravo paragraph.\n\nCharlie paragraph.",
      statuses: [],
    },
    {
      name: "takes in text the tab's save sent that its editor does not hold",
      typed: { text: "Now. ", at: 19 },
      held: "Alpha paragraph.\n\nNow. Bravo paragraph.\n\nCharlie paragraph.",
      sent: "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph.",
      more: { text: "More. ", at: 24 },
      answered:
        "Typed. Alpha paragraph.\n\nBravo paragraph.\n\nCharlie paragraph, agent.",
      told: "revision-2",
      adoptions: [{ index: 0, revision: "revision-2" }],
      shown:
        "Typed. Alpha paragraph.\n\nNow. More. Bravo paragraph.\n\nCharlie paragraph, agent.",
      statuses: ["merged"],
    },
  ])(
    "$name",
    async ({
      typed,
      held,
      sent,
      more,
      answered,
      told,
      adoptions,
      shown,
      statuses,
    }) => {
      vi.useFakeTimers();
      setVisibility("hidden");
      const blocks = (body: string) => body.split("\n\n");
      const holdsBlock = (before: string, holder: string, other: string) => {
        let start = 0;
        while (start < before.length && before[start] === other[start]) {
          start += 1;
        }
        let end = 0;
        while (
          end < before.length - start &&
          before[before.length - 1 - end] === other[other.length - 1 - end]
        ) {
          end += 1;
        }
        return (
          holder.startsWith(other.slice(0, other.length - end)) &&
          holder.endsWith(other.slice(other.length - end))
        );
      };
      const serverHoldsLiveChanges = (
        base: string,
        holder: string,
        other: string,
      ) =>
        blocks(other).every(
          (block, index) =>
            block === blocks(base)[index] ||
            holdsBlock(
              blocks(base)[index] ?? "",
              blocks(holder)[index] ?? "",
              block,
            ),
        );
      const tabs = makeTabs(1, {
        visible: false,
        adoption: "server",
        seed: threeParagraphs.value,
      });
      tabs.setOptions({ isEditorFocused: () => true, serverHoldsLiveChanges });
      try {
        tabs.render(threeParagraphs);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        tabs.type(0, typed.text, typed.at);
        expect(tabs.markdown()).toEqual([held]);
        tabs.type(0, more.text, more.at);

        const answer = {
          value: answered,
          revision: "revision-2",
          updatedAt: "2024-01-01T00:00:02.000Z",
        };
        tabs.setOptions({
          isEditorFocused: () => true,
          serverHoldsLiveChanges,
          ...(told
            ? {
                mergedLocalSave: {
                  sent,
                  value: answer.value,
                  revision: told,
                },
              }
            : {}),
        });
        tabs.saveRevision(answer.revision);
        tabs.render(answer);
        await act(async () => vi.advanceTimersByTimeAsync(100));
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(100));

        expect(tabs.adoptionCalls).toEqual(adoptions);
        expect(tabs.markdown()).toEqual([shown]);
        expect(tabs.reconciled.map(({ status }) => status)).toEqual(statuses);
      } finally {
        tabs.dispose();
      }
    },
  );

  // The other tab's deletion reaches this one live, before the answer to the
  // save that still carried the word.
  describe("a word another tab deletes while the save that carries it is out", () => {
    const SEED = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"]
      .map((name) => `${name} paragraph.`)
      .join("\n\n");
    const WORD = SEED.replace("Alpha paragraph.", "Alpha paragraph. WORD");
    const typed = (body: string) =>
      body.replace("Charlie paragraph.", "Charlie paragraph. more");
    const DELETED = typed(SEED);
    const ANSWER = typed(WORD);
    const holds = (base: string, holder: string, other: string) => {
      const before = base.split("\n\n");
      const held = holder.split("\n\n");
      return other.split("\n\n").every((line, index) => {
        const was = before[index] ?? "";
        const has = held[index] ?? "";
        return (
          line === was ||
          has === line ||
          (line.startsWith(was) && has.startsWith(line))
        );
      });
    };

    async function deleteWhileSaving(
      registers: boolean,
      value = ANSWER,
      hearsDeletionFirst = false,
    ) {
      vi.useFakeTimers();
      const tabs = makeTabs(2, {
        visible: true,
        adoption: "server",
        seed: SEED,
      });
      if (registers) tabs.registerTyping();
      const first = { ...FIRST, value: SEED };
      const answer = {
        value,
        revision: "revision-3",
        updatedAt: "2024-01-01T00:00:03.000Z",
      };
      tabs.setOptions({
        isEditorFocused: () => false,
        serverHoldsLiveChanges: holds,
      });
      tabs.render(first);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(1, " WORD", 17);
      tabs.push(1);
      expect(tabs.markdown()).toEqual([WORD, WORD]);
      tabs.deleteRange(0, 17, 22);
      tabs.type(0, " more", 55);
      tabs.push(0);
      expect(tabs.markdown()).toEqual([DELETED, DELETED]);

      tabs.setTabOptions(1, {
        mergedLocalSave: { sent: WORD, value, revision: answer.revision },
      });
      tabs.saveRevision(answer.revision);
      // The deletion is saved first, and that tab has nothing left to save, so
      // it takes the next saved body in as soon as it hears of it: a second
      // after the saving tab hears its answer.
      const deletion = {
        value: DELETED,
        revision: "revision-2",
        updatedAt: "2024-01-01T00:00:02.000Z",
      };
      tabs.setTabOptions(0, { isEditorClean: () => true });
      tabs.renderEach([deletion, hearsDeletionFirst ? deletion : first]);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.renderEach([deletion, answer]);
      await act(async () => vi.advanceTimersByTimeAsync(1000));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(0));
      const firstShown = tabs.markdown()[1];
      tabs.render(answer);
      for (let turn = 0; turn < 8; turn += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(1000));
        tabs.settleAdoptions();
      }
      return { tabs, firstShown };
    }

    it.each([
      ["before it hears of the deletion's save", false],
      // As when both tabs are visible: the saved deletion is its base by then.
      ["after it took in the deletion's save", true],
    ])("stays deleted in both tabs, answered %s", async (_when, hears) => {
      const { tabs } = await deleteWhileSaving(true, ANSWER, hears);
      try {
        expect(tabs.markdown()).toEqual([DELETED, DELETED]);
        expect(tabs.serverMarkdown()).toBe(DELETED);
        // Both hosts are told, so the page is saved without the word.
        expect(new Set(tabs.reconciled.map(({ status }) => status))).toEqual(
          new Set(["merged"]),
        );
      } finally {
        tabs.dispose();
      }
    });

    it.each([
      ["in another paragraph", "Echo paragraph.", DELETED],
      ["right after the deleted word's paragraph", "Alpha paragraph.", DELETED],
      // The deletion gives way: the other writer's text must not wait.
      ["in the deleted word's paragraph", "Alpha paragraph. WORD", ANSWER],
    ])("takes in what another writer saved %s", async (where, at, expected) => {
      const agent = where.startsWith("in the") ? " Agent." : "\n\nAgent.";
      const withAgent = (body: string) =>
        body
          .split("\n\n")
          .map((line) => (line.startsWith(at) ? line + agent : line))
          .join("\n\n");
      const { tabs, firstShown } = await deleteWhileSaving(
        true,
        withAgent(ANSWER),
      );
      try {
        const shown = withAgent(expected);
        expect(shown).toContain("Agent.");
        // The saving tab doesn't wait for the other one to take it in.
        expect(firstShown).toBe(shown);
        expect(tabs.markdown()).toEqual([shown, shown]);
        expect(tabs.serverMarkdown()).toBe(shown);
      } finally {
        tabs.dispose();
      }
    });

    // The save was written before the agent's change arrived, so its text alone
    // can't tell what was done to that change since.
    it.each([
      [
        "an agent's change it changed back",
        (body: string) => body.replace("Bravo paragraph.", "Bravo changed."),
        ["Bravo changed.", "Bravo paragraph."] as const,
      ],
      [
        "a paragraph an agent added and it deleted",
        (body: string) =>
          body.replace("Bravo paragraph.", "Bravo paragraph.\n\nAgent."),
        ["Agent.", null] as const,
      ],
    ])(
      "keeps %s while its save was out",
      async (_what, byAgent, [from, to]) => {
        vi.useFakeTimers();
        const tabs = makeTabs(1, {
          visible: true,
          adoption: "server",
          seed: SEED,
        });
        tabs.registerTyping();
        try {
          tabs.setOptions({
            isEditorFocused: () => false,
            serverHoldsLiveChanges: holds,
          });
          tabs.render({ ...FIRST, value: SEED });
          await act(async () => vi.advanceTimersByTimeAsync(30));
          tabs.type(0, " WORD", 17);
          const changed = {
            value: byAgent(SEED),
            revision: "revision-2",
            updatedAt: "2024-01-01T00:00:02.000Z",
          };
          tabs.saveRevision(changed.revision);
          tabs.render(changed);
          for (let turn = 0; turn < 4; turn += 1) {
            await act(async () => vi.advanceTimersByTimeAsync(1000));
            tabs.settleAdoptions();
          }
          expect(tabs.markdown()).toEqual([byAgent(WORD)]);

          const expected = typed(WORD);
          tabs.rewrite(0, "Charlie paragraph.", "Charlie paragraph. more");
          tabs.rewrite(0, from, to);
          expect(tabs.markdown()).toEqual([expected]);

          const answer = {
            value: byAgent(WORD),
            revision: "revision-3",
            updatedAt: "2024-01-01T00:00:03.000Z",
          };
          tabs.setTabOptions(0, {
            mergedLocalSave: {
              sent: WORD,
              value: answer.value,
              revision: answer.revision,
            },
          });
          tabs.saveRevision(answer.revision);
          tabs.render(answer);
          for (let turn = 0; turn < 8; turn += 1) {
            await act(async () => vi.advanceTimersByTimeAsync(1000));
            tabs.settleAdoptions();
          }
          expect(tabs.markdown()).toEqual([expected]);
        } finally {
          tabs.dispose();
        }
      },
    );

    it("stays deleted when an earlier save of the same paragraph is answered first", async () => {
      vi.useFakeTimers();
      const tabs = makeTabs(1, {
        visible: true,
        adoption: "server",
        seed: SEED,
      });
      tabs.registerTyping();
      const byAgent = (body: string) =>
        body.replace("Echo paragraph.", "Echo paragraph. Agent.");
      try {
        tabs.setOptions({
          isEditorFocused: () => false,
          serverHoldsLiveChanges: holds,
        });
        const first = { ...FIRST, value: SEED };
        tabs.render(first);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        tabs.type(0, " Hel", 17);
        const early = SEED.replace("Alpha paragraph.", "Alpha paragraph. Hel");
        expect(tabs.markdown()).toEqual([early]);
        tabs.type(0, "lo WORD", 21);
        const sent = early.replace("Hel", "Hello WORD");
        expect(tabs.markdown()).toEqual([sent]);

        tabs.setTabOptions(0, {
          acknowledgedLocalSnapshot: {
            value: early,
            revision: "revision-2",
            updatedAt: "2024-01-01T00:00:02.000Z",
            sequence: 1,
          },
        });
        tabs.saveRevision("revision-2");
        tabs.render({
          value: early,
          revision: "revision-2",
          updatedAt: "2024-01-01T00:00:02.000Z",
        });
        await act(async () => vi.advanceTimersByTimeAsync(1000));
        tabs.rewrite(
          0,
          "Alpha paragraph. Hello WORD",
          "Alpha paragraph. Hello",
        );
        tabs.rewrite(0, "Charlie paragraph.", "Charlie paragraph. more");

        const answer = {
          value: byAgent(sent),
          revision: "revision-3",
          updatedAt: "2024-01-01T00:00:03.000Z",
        };
        tabs.setTabOptions(0, {
          mergedLocalSave: {
            sent,
            value: answer.value,
            revision: answer.revision,
          },
        });
        tabs.saveRevision(answer.revision);
        tabs.render(answer);
        for (let turn = 0; turn < 8; turn += 1) {
          await act(async () => vi.advanceTimersByTimeAsync(1000));
          tabs.settleAdoptions();
        }
        expect(tabs.markdown()).toEqual([
          byAgent(typed(early.replace("Hel", "Hello"))),
        ]);
      } finally {
        tabs.dispose();
      }
    });

    it("takes in sent text the tab never showed, which nobody deleted", async () => {
      const { tabs } = await deleteWhileSaving(false);
      try {
        expect(tabs.markdown()).toEqual([ANSWER, ANSWER]);
      } finally {
        tabs.dispose();
      }
    });
  });

  // Reporting a merge would have the host save the tab's text against the
  // write's revision, over the change it set aside.
  it("reports no merge for a write it sets aside for the tab's typing", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Typed. ");

      const revised = {
        value: "Alpha paragraph, revised.\n\nBravo paragraph, revised.",
        revision: "revision-2",
        updatedAt: "2024-01-01T00:00:02.000Z",
      };
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(8000));

      // The change beside the typing waits with the rest: the server would
      // mark the whole revision taken in.
      expect(tabs.markdown()).toEqual([
        "Typed. Alpha paragraph.\n\nBravo paragraph.",
      ]);
      expect(tabs.adoptionCalls).toEqual([]);
      expect(tabs.reconciled).toEqual([]);
    } finally {
      tabs.dispose();
    }
  });

  describe("a write it can only take in part of, with a server that merges", () => {
    const revised = {
      value: "Alpha paragraph, revised.\n\nBravo paragraph, revised.",
      revision: "revision-2",
      updatedAt: "2024-01-01T00:00:02.000Z",
    };
    async function typeThenReceive(
      answer: (tabs: ReturnType<typeof makeTabs>) => Promise<AdoptionResult>,
      options: Parameters<ReturnType<typeof makeTabs>["setOptions"]>[0] = {},
    ) {
      vi.useFakeTimers();
      setVisibility("hidden");
      const tabs = makeTabs(1, { visible: false, adoption: "server" });
      const requestServerMerge = vi.fn(() => answer(tabs));
      tabs.setOptions({ requestServerMerge, ...options });
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Typed. ");
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      return { tabs, requestServerMerge };
    }

    it("shows what the server merged", async () => {
      const merged = `Typed. ${revised.value}`;
      const { tabs, requestServerMerge } = await typeThenReceive(
        async (current) => {
          current.push(0);
          const editor = new CoreEditor({
            extensions: createRichMarkdownExtensions({
              dialect: "gfm",
              ydoc: current.server,
            }),
          });
          const doc = defaultParseValue(editor, merged);
          if (!doc) throw new Error("The merged text did not parse");
          applyDocSurgically(editor, doc);
          editor.destroy();
          return {
            status: "adopted",
            adoptedRevision: revised.revision,
            adoptedBody: revised.value,
            state: Y.encodeStateAsUpdate(current.server),
          };
        },
      );
      try {
        expect(requestServerMerge).toHaveBeenCalledExactlyOnceWith({
          revision: revised.revision,
        });
        expect(tabs.adoptionCalls).toEqual([]);
        expect(tabs.markdown()).toEqual([merged]);
      } finally {
        tabs.dispose();
      }
    });

    const stale = async (
      tabs: ReturnType<typeof makeTabs>,
    ): Promise<AdoptionResult> => ({
      status: "stale",
      state: Y.encodeStateAsUpdate(tabs.server),
    });

    it("offers the saved body whole when the server stays stale and nothing is unsaved", async () => {
      const server = new Y.Doc();
      const requestSavedBody = vi.fn(
        async ({ update }: { update: Uint8Array }): Promise<AdoptionResult> => {
          Y.applyUpdate(server, update);
          return {
            status: "adopted",
            adoptedRevision: revised.revision,
            adoptedBody: revised.value,
            state: Y.encodeStateAsUpdate(server),
          };
        },
      );
      const { tabs, requestServerMerge } = await typeThenReceive(
        async (current) => {
          current.push(0);
          return stale(current);
        },
        { requestSavedBody, holdsNothingUnsaved: () => true },
      );
      try {
        expect(requestServerMerge).toHaveBeenCalledTimes(3);
        expect(requestSavedBody).toHaveBeenCalledOnce();
        expect(tabs.markdown()).toEqual([revised.value]);
      } finally {
        tabs.dispose();
      }
    });

    async function openAfterTyping(lead: "closed" | "living", late = "") {
      vi.useFakeTimers();
      setVisibility("hidden");
      const tabs = makeTabs(1, {
        visible: false,
        adoption: "server",
        otherLead: true,
      });
      const typed = `Typed. ${BASELINE}`;
      const write = (content: string) => {
        const editor = new CoreEditor({
          extensions: createRichMarkdownExtensions({
            dialect: "gfm",
            ydoc: tabs.server,
          }),
        });
        const doc = defaultParseValue(editor, content);
        if (!doc) throw new Error("The text did not parse");
        applyDocSurgically(editor, doc);
        editor.destroy();
      };
      const requestServerMerge = vi.fn(() => {
        if (late) write(`${late} ${typed}`);
        return stale(tabs);
      });
      const requestSavedBody = vi.fn(
        async ({ update }: { update: Uint8Array }): Promise<AdoptionResult> => {
          Y.applyUpdate(tabs.server, update);
          return {
            status: "adopted",
            adoptedRevision: revised.revision,
            adoptedBody: revised.value,
            state: Y.encodeStateAsUpdate(tabs.server),
          };
        },
      );
      tabs.setOptions({
        requestServerMerge,
        requestSavedBody,
        holdsNothingUnsaved: () => true,
      });
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      write(typed);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      expect(tabs.markdown()).toEqual([typed]);
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(200));
      if (lead === "living") {
        write(revised.value);
        const marker = tabs.server.getMap("agentNativeSnapshotAdoption");
        marker.set("revision", revised.revision);
        marker.set("body", revised.value);
      }
      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      return { tabs, requestServerMerge, requestSavedBody };
    }

    it.each([
      ["", "nothing more arrives"],
      ["Late.", "the first answer brings more typing"],
    ])(
      "asks itself when the lead is a closed tab still listed %s (%s)",
      async (late) => {
        const { tabs, requestServerMerge, requestSavedBody } =
          await openAfterTyping("closed", late);
        try {
          expect(requestServerMerge).toHaveBeenCalledTimes(3);
          expect(requestSavedBody).toHaveBeenCalledOnce();
          expect(tabs.markdown()).toEqual([revised.value]);
        } finally {
          tabs.dispose();
        }
      },
    );

    it("leaves it to a living lead that takes the write in", async () => {
      const { tabs, requestServerMerge, requestSavedBody } =
        await openAfterTyping("living");
      try {
        expect(requestServerMerge).not.toHaveBeenCalled();
        expect(requestSavedBody).not.toHaveBeenCalled();
        expect(tabs.adoptionCalls).toEqual([]);
        expect(tabs.markdown()).toEqual([revised.value]);
      } finally {
        tabs.dispose();
      }
    });

    it("asks for that a few times at most, and never with something unsaved", async () => {
      const shown = "Typed. Alpha paragraph.\n\nBravo paragraph.";
      const refused = vi.fn();
      for (const [saved, asked] of [
        [true, 3],
        [false, 0],
      ] as const) {
        refused.mockClear();
        const { tabs } = await typeThenReceive(stale, {
          requestSavedBody: async () => {
            refused();
            return { status: "stale", state: new Uint8Array([0, 0]) };
          },
          holdsNothingUnsaved: (markdown) => markdown === shown && saved,
        });
        try {
          expect(refused).toHaveBeenCalledTimes(asked);
          expect(tabs.markdown()).toEqual([shown]);
        } finally {
          tabs.dispose();
        }
      }
    });

    it.each([
      [
        "calls it stale",
        async (tabs: ReturnType<typeof makeTabs>): Promise<AdoptionResult> => ({
          status: "stale",
          state: Y.encodeStateAsUpdate(tabs.server),
        }),
        3,
      ],
      [
        "refuses the request, as one from before this does",
        () => Promise.reject(Object.assign(new Error("bad"), { status: 400 })),
        1,
      ],
    ])(
      "keeps the typing and stops asking when the server %s",
      async (_, answer, asked) => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const { tabs, requestServerMerge } = await typeThenReceive(answer);
        try {
          expect(requestServerMerge).toHaveBeenCalledTimes(asked);
          expect(tabs.markdown()).toEqual([
            "Typed. Alpha paragraph.\n\nBravo paragraph.",
          ]);
          // An edit that makes room for the write is planned again.
          tabs.deleteRange(0, 1, 1 + "Typed. ".length);
          await act(async () => vi.advanceTimersByTimeAsync(100));
          tabs.settleAdoptions();
          await act(async () => vi.advanceTimersByTimeAsync(100));
          expect(tabs.markdown()).toEqual([revised.value]);
        } finally {
          warn.mockRestore();
          tabs.dispose();
        }
      },
    );
  });

  it("plans a write it set aside again once an edit leaves nothing to overlap", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Typed. ");

      const revised = {
        value: "Alpha paragraph, revised.\n\nBravo paragraph, revised.",
        revision: "revision-2",
        updatedAt: "2024-01-01T00:00:02.000Z",
      };
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(8000));
      expect(tabs.adoptionCalls).toEqual([]);

      // The person takes the typing back out.
      tabs.deleteRange(0, 1, 1 + "Typed. ".length);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(tabs.markdown()).toEqual([revised.value]);
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: revised.revision },
      ]);
      // One write, counted once, when it was set aside.
      expect(merges).toEqual([{ setAside: 1 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("counts a write whose change the tab already made as kept", async () => {
    vi.useFakeTimers();
    setVisibility("hidden");
    const tabs = makeTabs(1, { visible: false, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // The start of "Bravo paragraph.", then the start of the page.
      tabs.type(0, "Local. ", 19);
      tabs.type(0, "Typed. ");

      const revised = {
        value: "Typed. Alpha paragraph.\n\nBravo paragraph.",
        revision: "revision-2",
        updatedAt: "2024-01-01T00:00:02.000Z",
      };
      tabs.saveRevision(revised.revision);
      tabs.render(revised);
      await act(async () => vi.advanceTimersByTimeAsync(8000));

      expect(tabs.markdown()).toEqual([
        "Typed. Alpha paragraph.\n\nLocal. Bravo paragraph.",
      ]);
      expect(tabs.adoptionCalls).toEqual([]);
      expect(merges).toEqual([{ setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("counts a write the server takes in after a newer one cancelled it", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    const third = {
      value: `${OUTSIDE}\n\nLater paragraph.`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.adoptionCalls).toHaveLength(1);
      // The server takes revision 2 in; its answer arrives after revision 3.
      tabs.holdAnswersFor(0);
      tabs.settleAdoptions();
      tabs.saveRevision(third.revision);
      tabs.render(third);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.deliverHeldAnswers();
      for (let step = 0; step < 3; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        tabs.settleAdoptions();
      }
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(tabs.markdown()).toEqual([third.value]);
      expect(merges).toEqual([{ setAside: 0 }, { setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("leaves an unreadable snapshot alone until the revision changes", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.failNextAdoptions(1, 422);
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(60_000));
      expect(tabs.adoptionCalls).toHaveLength(1);
      expect(tabs.markdown()).toEqual([BASELINE]);
      const third = "Alpha paragraph.\n\nThird paragraph.\n\nBravo paragraph.";
      tabs.saveRevision("revision-3");
      tabs.render({
        value: third,
        revision: "revision-3",
        updatedAt: "2024-01-01T00:00:03.000Z",
      });
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([third]);
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it("leaves a snapshot the server calls stale for the newer one", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision("revision-3");
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([BASELINE]);
      expect(merges).toEqual([]);

      const third = "Alpha paragraph.\n\nThird paragraph.\n\nBravo paragraph.";
      tabs.render({
        value: third,
        revision: "revision-3",
        updatedAt: "2024-01-01T00:00:03.000Z",
      });
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([third]);
      expect(merges).toEqual([{ setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("asks again for a snapshot the server refused, twice at most", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // Refuses SECOND for as long as another revision is the saved one.
      tabs.saveRevision("busy");
      tabs.render(SECOND);
      for (let second = 0; second < 40; second += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(1000));
        tabs.settleAdoptions();
      }
      expect(tabs.adoptionCalls).toHaveLength(3);
      expect(tabs.markdown()).toEqual([BASELINE]);
    } finally {
      tabs.dispose();
    }
  });

  it("takes in a snapshot the server refused once, without a reload", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision("busy");
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      tabs.saveRevision(SECOND.revision);
      await act(async () => vi.advanceTimersByTimeAsync(3100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([OUTSIDE]);
      expect(tabs.adoptionCalls).toHaveLength(2);
    } finally {
      tabs.dispose();
    }
  });

  it("takes in a body saved before it opened that the live doc lacks", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    const number = (revision: string) => Number(revision.split("-")[1]);
    tabs.setOptions({
      onBaseAwareMerge: (outcome) => merges.push(outcome),
      compareContentRevisions: (left, right) => number(left) - number(right),
    });
    try {
      const marker = tabs.server.getMap("agentNativeSnapshotAdoption");
      marker.set("revision", FIRST.revision);
      marker.set("body", FIRST.value);
      tabs.saveRevision(SECOND.revision);
      // Opens on the newer saved body while its doc still shows the older one.
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(20));
      tabs.type(0, "Typed. ");
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(1000));
        tabs.settleAdoptions();
      }
      expect(tabs.markdown()).toEqual([`Typed. ${OUTSIDE}`]);
      expect(merges).toEqual([{ setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("keeps retrying instead of applying a snapshot itself while the server fails", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(2, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.failNextAdoptions(8);
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      for (let step = 0; step < 12; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(4000));
        if (step < 6) {
          // Neither tab puts its own copy in while the server is down.
          expect(tabs.markdown()).toEqual([BASELINE, BASELINE]);
        }
        tabs.settleAdoptions();
      }
      tabs.push(0);
      tabs.push(1);
      await act(async () => vi.advanceTimersByTimeAsync(4000));
      expect(tabs.markdown()).toEqual([OUTSIDE, OUTSIDE]);
      expect(tabs.serverMarkdown()).toBe(OUTSIDE);
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it.each([
    ["every server lacks it", 2],
    ["only one tab's server lacks it", 1],
  ])(
    "keeps one copy when a server has no adoptions (%s)",
    async (_case, missing) => {
      vi.useFakeTimers();
      setVisibility("hidden");
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const tabs = makeTabs(2, { visible: false, adoption: "server" });
      try {
        tabs.render(FIRST);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        tabs.failNextAdoptions(missing, 404);
        tabs.saveRevision(SECOND.revision);
        tabs.render(SECOND);
        await act(async () => vi.advanceTimersByTimeAsync(8000));
        expect(tabs.adoptionCalls).toHaveLength(2);
        // The first answer is the 404; neither tab applies the snapshot
        // itself while the other's proposal is still out.
        tabs.settleOneAdoption();
        await act(async () => vi.advanceTimersByTimeAsync(100));
        expect(tabs.markdown()).toEqual([BASELINE, BASELINE]);
        for (let step = 0; step < 4; step += 1) {
          tabs.settleAdoptions();
          await act(async () => vi.advanceTimersByTimeAsync(3000));
        }
        tabs.push(0);
        tabs.push(1);
        await act(async () => vi.advanceTimersByTimeAsync(100));
        expect(tabs.markdown()).toEqual([OUTSIDE, OUTSIDE]);
        expect(tabs.serverMarkdown()).toBe(OUTSIDE);
      } finally {
        warn.mockRestore();
        tabs.dispose();
      }
    },
  );

  it("asks again, without a second copy, when an answer is lost after the server took it", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.loseNextAnswer();
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(1100));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.push(0);
      expect(tabs.adoptionCalls).toHaveLength(2);
      expect(tabs.markdown()).toEqual([OUTSIDE]);
      expect(tabs.serverMarkdown()).toBe(OUTSIDE);
    } finally {
      tabs.dispose();
    }
  });

  it("keeps unsaved typing when it rebuilds on a revision this tab never saw", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const merges: Array<{ setAside: number }> = [];
    tabs.setOptions({ onBaseAwareMerge: (outcome) => merges.push(outcome) });
    const third = {
      value: `${OUTSIDE}\n\nLater paragraph.`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Unsaved ");
      tabs.saveRevision(third.revision);
      tabs.render(third);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.adoptionCalls).toHaveLength(1);
      tabs.adoptElsewhere(OUTSIDE, SECOND.revision);
      for (let step = 0; step < 3; step += 1) {
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(100));
      }
      expect(tabs.adoptionCalls.map((call) => call.revision)).toEqual([
        "revision-3",
        "revision-3",
      ]);
      expect(tabs.markdown()).toEqual([`Unsaved ${third.value}`]);
      // Planned twice, taken in once.
      expect(merges).toEqual([{ setAside: 0 }]);
    } finally {
      tabs.dispose();
    }
  });

  it("keeps typing when a newer timestamp arrives on the body it already holds", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Unsaved ");
      // A rename elsewhere moves the page's timestamp and leaves its body.
      tabs.render({ ...FIRST, updatedAt: SECOND.updatedAt });
      await act(async () => vi.advanceTimersByTimeAsync(2000));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));

      expect(tabs.adoptionCalls).toEqual([]);
      expect(tabs.markdown()).toEqual([`Unsaved ${BASELINE}`]);
    } finally {
      tabs.dispose();
    }
  });

  it("stops when the server keeps sending a proposal back without a revision to rebuild on", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.rebaseWithoutRevision();
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      for (let step = 0; step < 30; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(5));
        tabs.settleAdoptions();
      }
      await act(async () => vi.advanceTimersByTimeAsync(5));
      expect(tabs.adoptionCalls).toHaveLength(1);
      expect(tabs.markdown()).toEqual([BASELINE]);
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it("backs off, then takes the write in, while other editors' adoptions keep landing first", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      for (let step = 0; step < 10; step += 1) {
        tabs.adoptElsewhere(
          `${BASELINE}\n\nElsewhere ${step}.`,
          `elsewhere-${step}`,
        );
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(100));
      }
      // The first proposal, three rebuilds at once, then one backed off.
      expect(tabs.adoptionCalls.length).toBeLessThanOrEqual(5);
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(30_000));
        tabs.settleAdoptions();
      }
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([OUTSIDE]);
    } finally {
      tabs.dispose();
    }
  });

  it("plans on an adoption that reached the doc through sync", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const third = {
      value: `Alpha paragraph.\n\nOutside paragraph.\n\nLater paragraph.\n\nBravo paragraph.`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // Revision 2 is taken in elsewhere; this tab only catches up to it
      // while it handles revision 3.
      tabs.adoptElsewhere(OUTSIDE, SECOND.revision);
      tabs.saveRevision(third.revision);
      tabs.render(third);
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        tabs.settleAdoptions();
      }
      expect(tabs.markdown()).toEqual([third.value]);
      expect(tabs.reconciled).toEqual([]);
    } finally {
      tabs.dispose();
    }
  });

  it.each([
    ["before the proposal", true],
    ["while the proposal is out, and sent before the server takes it", false],
  ])(
    "keeps typing made %s in a paragraph the snapshot removes",
    async (_case, typedFirst) => {
      vi.useFakeTimers();
      const tabs = makeTabs(1, { visible: true, adoption: "server" });
      const second = { ...SECOND, value: "Bravo paragraph." };
      try {
        tabs.render(FIRST);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        if (typedFirst) tabs.type(0, "Unsaved ");
        tabs.saveRevision(second.revision);
        tabs.render(second);
        await act(async () => vi.advanceTimersByTimeAsync(100));
        // Typed first, the typing wins over the removal outright.
        expect(tabs.adoptionCalls).toHaveLength(typedFirst ? 0 : 1);
        if (!typedFirst) {
          // The server holds the typing the proposal lacks, so it sends the
          // proposal back to be built again, and the typing then wins.
          tabs.type(0, "Unsaved ");
          tabs.push(0);
        }
        for (let step = 0; step < 3; step += 1) {
          tabs.settleAdoptions();
          await act(async () => vi.advanceTimersByTimeAsync(100));
        }
        tabs.push(0);
        expect(tabs.markdown()).toEqual([
          "Unsaved Alpha paragraph.\n\nBravo paragraph.",
        ]);
        expect(tabs.serverMarkdown()).toBe(
          "Unsaved Alpha paragraph.\n\nBravo paragraph.",
        );
      } finally {
        tabs.dispose();
      }
    },
  );

  it("rebuilds on another editor's adoption of the revision this tab saved itself", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(2, { visible: true, adoption: "server" });
    const ownSave = {
      value: "Bravo paragraph.",
      revision: "revision-2",
      updatedAt: SECOND.updatedAt,
    };
    const outside = {
      value: "Bravo paragraph.\n\nOutside paragraph.",
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // Tab 1 deletes a paragraph and saves it as revision 2; tab 2 never
      // hears of the deletion and proposes revision 2 itself.
      tabs.deleteFirstParagraph(0);
      tabs.pushUnrelayed(0);
      tabs.setTabOptions(0, {
        acknowledgedLocalSnapshot: { ...ownSave, sequence: 1 },
      });
      tabs.setTabOptions(1, {
        requestCollabSync: async () => ({ status: "failed" as const }),
      });
      tabs.saveRevision(ownSave.revision);
      tabs.render(ownSave);
      await act(async () => vi.advanceTimersByTimeAsync(12_000));
      expect(tabs.adoptionCalls).toEqual([
        { index: 1, revision: "revision-2" },
      ]);
      // Revision 3 is proposed by tab 1 with its own save as the base, and
      // tab 2's revision 2 lands first.
      tabs.saveRevision(outside.revision);
      tabs.renderEach([outside, ownSave]);
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      for (let step = 0; step < 4; step += 1) {
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(3000));
      }
      expect(tabs.markdown()[0]).toBe(outside.value);
      expect(tabs.serverMarkdown()).toBe(outside.value);
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it("does not put typing in twice when a tab that missed it proposes the write that kept it", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(2, { visible: true, adoption: "server" });
    const ownSave = {
      value: `Saved ${BASELINE}`,
      revision: "revision-2",
      updatedAt: SECOND.updatedAt,
    };
    const outside = {
      value: `Saved ${OUTSIDE}`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // The typing reaches the server before its save; only the relay to
      // tab 2 is late, and tab 2 cannot catch up.
      tabs.type(0, "Saved ");
      tabs.pushUnrelayed(0);
      expect(tabs.markdown()).toEqual([ownSave.value, BASELINE]);
      tabs.setTabOptions(0, {
        acknowledgedLocalSnapshot: { ...ownSave, sequence: 1 },
      });
      tabs.setTabOptions(1, {
        requestCollabSync: async () => ({ status: "failed" as const }),
      });
      tabs.renderEach([ownSave, FIRST]);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision(outside.revision);
      tabs.render(outside);
      await act(async () => vi.advanceTimersByTimeAsync(12_000));
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: "revision-3" },
        { index: 1, revision: "revision-3" },
      ]);
      // The lagging tab's proposal reaches the server first.
      tabs.settleLastAdoption();
      for (let step = 0; step < 4; step += 1) {
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(3000));
      }
      tabs.push(0);
      tabs.push(1);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([outside.value, outside.value]);
      expect(tabs.serverMarkdown()).toBe(outside.value);
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it("takes in the next write whole after a rebuild answer it no longer waits for", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const second = { ...SECOND, value: `${BASELINE}\n\nOutside paragraph.` };
    const third = {
      value: `${second.value}\n\nLater paragraph.`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    const fourth = {
      value: `${third.value}\n\nNewest paragraph.`,
      revision: "revision-4",
      updatedAt: "2024-01-01T00:00:04.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      // Revision 2 arrives and is passed over for revision 3 at once.
      tabs.saveRevision(second.revision);
      tabs.render(second);
      tabs.saveRevision(third.revision);
      tabs.render(third);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: "revision-3" },
      ]);
      // Another editor takes in revision 2 first, so revision 3 comes back to
      // rebuild, but only once revision 4 has replaced it here.
      tabs.adoptElsewhere(second.value, second.revision);
      tabs.holdAnswersFor(0);
      tabs.settleAdoptions();
      tabs.saveRevision(fourth.revision);
      tabs.render(fourth);
      tabs.deliverHeldAnswers();
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        tabs.settleAdoptions();
      }
      expect(tabs.markdown()).toEqual([fourth.value]);
      expect(tabs.reconciled).toEqual([]);
    } finally {
      tabs.dispose();
    }
  });

  it("keeps one copy of each when a newer write lands while the first is being taken in", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(2, { visible: true, adoption: "server" });
    const third = {
      value:
        "Alpha paragraph.\n\nOutside paragraph.\n\nLater paragraph.\n\nBravo paragraph.",
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      // The lead tab proposes revision 2, and the server checks it is current.
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: "revision-2" },
      ]);
      tabs.holdAnswersFor(0);
      tabs.saveRevision(third.revision);
      tabs.render(third);
      // The other tab fails over and proposes revision 3 on the old doc.
      await act(async () => vi.advanceTimersByTimeAsync(8000));
      expect(tabs.adoptionCalls).toContainEqual({
        index: 1,
        revision: "revision-3",
      });
      // Revision 2 commits first; the stale proposal for revision 3 is sent
      // back, rebuilt, and taken in, all before the lead tab hears back.
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(tabs.markdown()[0]).toBe(third.value);
      expect(tabs.adoptionCalls).toEqual([
        { index: 0, revision: "revision-2" },
        { index: 1, revision: "revision-3" },
        { index: 1, revision: "revision-3" },
      ]);
      tabs.deliverHeldAnswers();
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        tabs.settleAdoptions();
      }
      tabs.push(0);
      tabs.push(1);
      await act(async () => vi.advanceTimersByTimeAsync(3000));

      expect(tabs.markdown()).toEqual([third.value, third.value]);
      expect(tabs.serverMarkdown()).toBe(third.value);
      // The answer for revision 2 lands after revision 3 did, and is not
      // reported as a merge of revision 3's text against revision 1.
      expect(tabs.reconciled).toEqual([]);
    } finally {
      tabs.dispose();
    }
  });

  it("still takes in a newer body when another tab's seed of an older one wins", async () => {
    vi.useFakeTimers();
    const seeded = new Y.Doc();
    const seedEditor = new CoreEditor({
      extensions: createRichMarkdownExtensions({
        dialect: "gfm",
        ydoc: seeded,
      }),
    });
    seedEditor.commands.setContent(BASELINE);
    seedEditor.destroy();
    const olderSeed = Y.encodeStateAsUpdate(seeded);
    seeded.destroy();

    const doc = new Y.Doc();
    let releaseFirstSeed!: () => void;
    const requestInitialSeed = vi
      .fn<() => Promise<Uint8Array>>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseFirstSeed = () => resolve(olderSeed);
          }),
      )
      // The server already holds the first seed, so it returns that.
      .mockResolvedValue(olderSeed);
    const adoptions: AdoptionRequest[] = [];
    const requestSnapshotAdoption = vi.fn(async (request: AdoptionRequest) => {
      adoptions.push(request);
      return {
        status: "adopted" as const,
        adoptedRevision: request.revision,
        state: request.update,
      };
    });
    let editor: Editor | null = null;
    function Tab(props: typeof FIRST) {
      editor = useEditor({
        extensions: createRichMarkdownExtensions({ dialect: "gfm", ydoc: doc }),
      });
      useCollabReconcile({
        editor,
        ydoc: doc,
        collabSynced: true,
        value: props.value,
        contentUpdatedAt: props.updatedAt,
        contentRevision: props.revision,
        requestInitialSeed,
        requestSnapshotAdoption,
        getMarkdown: (editorToRead) => getEditorMarkdown(editorToRead),
        initialAppliedUpdatedAt: null,
        editable: true,
      });
      return React.createElement("div");
    }
    try {
      act(() => root.render(React.createElement(Tab, FIRST)));
      await act(async () => vi.advanceTimersByTimeAsync(30));
      expect(requestInitialSeed).toHaveBeenCalledTimes(1);
      act(() => root.render(React.createElement(Tab, SECOND)));
      await act(async () => vi.advanceTimersByTimeAsync(30));
      releaseFirstSeed();
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(getEditorMarkdown(editor!)).toBe(OUTSIDE);
      expect(adoptions.map((request) => request.revision)).toEqual([
        "revision-2",
      ]);
    } finally {
      act(() => root.unmount());
      root = createRoot(container);
      doc.destroy();
    }
  });

  it("keeps unsent typing when another editor's adoption arrives through sync first", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const expected =
      "Unsent Alpha paragraph.\n\nOutside paragraph.\n\nBravo paragraph.";
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Unsent ");
      tabs.adoptElsewhere(OUTSIDE, SECOND.revision);
      Y.applyUpdate(
        tabs.docs[0]!,
        Y.encodeStateAsUpdate(tabs.server),
        "remote",
      );
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      for (let step = 0; step < 3; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        tabs.settleAdoptions();
      }
      tabs.push(0);

      expect(tabs.markdown()).toEqual([expected]);
      expect(tabs.serverMarkdown()).toBe(expected);
    } finally {
      tabs.dispose();
    }
  });

  it("drops a retry for a superseded snapshot instead of making the next one wait", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const third = {
      value: `${OUTSIDE}\n\nLater paragraph.`,
      revision: "revision-3",
      updatedAt: "2024-01-01T00:00:03.000Z",
    };
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.failNextAdoptions(5);
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      // Four failures leave the next attempt 8 s out.
      for (const wait of [1000, 2000, 4000]) {
        tabs.settleAdoptions();
        await act(async () => vi.advanceTimersByTimeAsync(wait + 10));
      }
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(10));
      expect(tabs.adoptionCalls).toHaveLength(4);

      tabs.failNextAdoptions(0);
      tabs.saveRevision(third.revision);
      tabs.render(third);
      await act(async () => vi.advanceTimersByTimeAsync(1000));
      expect(tabs.adoptionCalls.at(-1)?.revision).toBe(third.revision);
      tabs.settleAdoptions();
      await act(async () => vi.advanceTimersByTimeAsync(100));
      expect(tabs.markdown()).toEqual([third.value]);
    } finally {
      warn.mockRestore();
      tabs.dispose();
    }
  });

  it("takes in an outside paragraph added right after a block with sent typing", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.type(0, "Sent typing ");
      tabs.push(0);
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      for (let step = 0; step < 4; step += 1) {
        await act(async () => vi.advanceTimersByTimeAsync(8000));
        tabs.settleAdoptions();
        tabs.push(0);
      }

      const expected = `Sent typing ${OUTSIDE}`;
      expect(tabs.serverMarkdown()).toBe(expected);
      expect(tabs.markdown()).toEqual([expected]);
    } finally {
      tabs.dispose();
    }
  });
});

describe("useCollabReconcile — adopted text reaches the host", () => {
  const PEER = `${BASELINE}\n\nPeer paragraph.`;
  const BOTH = `${OUTSIDE}\n\nPeer paragraph.`;

  it("reports the adopted body once when its adoption settles", async () => {
    vi.useFakeTimers();
    const tabs = makeTabs(1, { visible: true, adoption: "server" });
    const reported: string[] = [];
    tabs.setOptions({
      onRemoteSnapshotChange: (markdown) => reported.push(markdown),
    });
    try {
      tabs.render(FIRST);
      await act(async () => vi.advanceTimersByTimeAsync(30));
      tabs.saveRevision(SECOND.revision);
      tabs.render(SECOND);
      await act(async () => vi.advanceTimersByTimeAsync(100));
      tabs.holdAnswersFor(0);
      await act(async () => tabs.settleAdoptionsUnrelayed());
      await act(async () => tabs.deliverHeldAnswers());
      await act(async () => vi.advanceTimersByTimeAsync(8000));

      expect(reported).toEqual([OUTSIDE]);
    } finally {
      tabs.dispose();
    }
  });

  it.each([
    ["nothing is typed here", "", BOTH],
    ["this tab types while the adoption is out", "Typed ", `Typed ${BOTH}`],
  ])(
    "reports the adopted body when a newer snapshot cancelled the adoption (%s)",
    async (_case, typed, expected) => {
      vi.useFakeTimers();
      const tabs = makeTabs(1, { visible: true, adoption: "server" });
      const reported: string[] = [];
      tabs.setOptions({
        onRemoteSnapshotChange: (markdown) => reported.push(markdown),
      });
      try {
        tabs.render(FIRST);
        await act(async () => vi.advanceTimersByTimeAsync(30));
        tabs.saveRevision(SECOND.revision);
        tabs.render(SECOND);
        await act(async () => vi.advanceTimersByTimeAsync(100));
        expect(tabs.adoptionCalls).toHaveLength(1);

        // The server takes the proposal, but its answer is slow.
        tabs.holdAnswersFor(0);
        await act(async () => tabs.settleAdoptionsUnrelayed());
        if (typed) tabs.type(0, typed);
        tabs.peerAppends("Peer paragraph.");
        expect(reported.at(-1)).toBe(typed ? `Typed ${PEER}` : PEER);
        // The peer's save is a newer snapshot, which cancels the adoption.
        tabs.render({
          value: BOTH,
          revision: "revision-3",
          updatedAt: "2024-01-01T00:00:03.000Z",
        });

        await act(async () => tabs.deliverHeldAnswers());
        await act(async () => vi.advanceTimersByTimeAsync(8000));

        expect(tabs.markdown()).toEqual([expected]);
        expect(reported.at(-1)).toBe(expected);
      } finally {
        tabs.dispose();
      }
    },
  );
});
