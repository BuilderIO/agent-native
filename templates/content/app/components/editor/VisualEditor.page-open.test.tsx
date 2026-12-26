// @vitest-environment happy-dom

import { docToNfm, nfmToDoc, type PMDoc, type PMNode } from "@shared/nfm";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type Editor, getSchema } from "@tiptap/core";
import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import { act, type ComponentProps, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { CommentThread } from "@/hooks/use-comments";

const captured = vi.hoisted(() => ({ editor: null as Editor | null }));
const hydration = vi.hoisted(() => ({ hold: null as Promise<void> | null }));
vi.mock("@tiptap/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tiptap/react")>();
  return {
    ...actual,
    useEditor: (...args: Parameters<typeof actual.useEditor>) => {
      const editor = actual.useEditor(...args);
      captured.editor = editor;
      return editor;
    },
  };
});
vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));
vi.mock("@shared/nfm-registry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@shared/nfm-registry")>();
  return {
    ...actual,
    parseRegistryBlockData: async (
      ...args: Parameters<typeof actual.parseRegistryBlockData>
    ) => {
      await hydration.hold;
      return actual.parseRegistryBlockData(...args);
    },
  };
});
vi.mock("@/local-components", async () => {
  const { createElement } = await import("react");
  return {
    localContentComponents: {
      Hero: ({ title }: { title?: string }) =>
        createElement("section", null, title),
    },
    localContentComponentInputs: { Hero: { title: { type: "string" } } },
  };
});

import { runPersistableHistoryCommand } from "./editor-transaction-meta";
import {
  createVisualEditorExtensions,
  VisualEditor,
  type VisualEditorHistoryController,
} from "./VisualEditor";

type VisualEditorProps = ComponentProps<typeof VisualEditor>;

const mermaid = '<Mermaid id="mermaid-1" source="graph TD; A --> B" />';

function cell(type: "tableHeader" | "tableCell", text: string): PMNode {
  return {
    type,
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  };
}

function tableDoc(headerRow: boolean): PMDoc {
  return {
    type: "doc",
    content: [
      {
        type: "table",
        attrs: { headerRow, headerColumn: false },
        content: [
          {
            type: "tableRow",
            content: [cell("tableHeader", "Name"), cell("tableHeader", "Role")],
          },
          {
            type: "tableRow",
            content: [cell("tableCell", "Ada"), cell("tableCell", "Author")],
          },
        ],
      },
    ],
  };
}

// An older Y.Doc can hold header cells whose table attributes say otherwise,
// which the editor repairs as soon as it opens the page.
const tableWithStaleHeaders = tableDoc(false);
const savedTable = docToNfm(tableDoc(true));

describe("opening a page", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let ydoc: Y.Doc;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("{}", {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    ydoc = new Y.Doc();
    captured.editor = null;
    hydration.hold = null;
  });

  afterEach(async () => {
    vi.useRealTimers();
    await act(async () => root.unmount());
    queryClient.clear();
    ydoc.destroy();
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function settle(ms = 150) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  }

  async function open(props: Partial<VisualEditorProps> & { content: string }) {
    const opened = mount(props);
    await settle(300);
    return opened;
  }

  // Renders without letting timers run, so the live copy's seed check, which
  // waits for a timer, hasn't finished yet.
  function mount(
    props: Partial<VisualEditorProps> & { content: string },
    into = root,
  ) {
    const onChange = vi.fn();
    const onSaveContent = vi.fn(() => true);
    const render = (next: Partial<VisualEditorProps> = {}) =>
      into.render(
        createElement(
          MemoryRouter,
          null,
          createElement(
            TooltipProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: queryClient },
              createElement(VisualEditor, {
                contentUpdatedAt: "2026-10-21T00:00:00.000Z",
                contentRevision: "open-1",
                onChange,
                onSaveContent,
                editable: true,
                ...props,
                ...next,
              }),
            ),
          ),
        ),
      );
    act(() => render());
    const editor = captured.editor!;
    expect(editor).not.toBeNull();
    return { editor, onChange, onSaveContent, render };
  }

  function writeLiveCopy(doc: Y.Doc, markdown: string) {
    prosemirrorJSONToYXmlFragment(
      getSchema(createVisualEditorExtensions()),
      nfmToDoc(markdown),
      doc.getXmlFragment("default"),
    );
  }

  // The server wrote the live copy, so none of it is this tab's own writing.
  function livePage(markdown: string) {
    const server = new Y.Doc();
    writeLiveCopy(server, markdown);
    Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(server));
    server.destroy();
    return {
      content: markdown,
      documentId: "page-1",
      ydoc,
      collabSynced: true,
    };
  }

  // Another tab's change, arriving over the live copy.
  function receive(markdown: string) {
    act(() => {
      const remote = new Y.Doc();
      Y.applyUpdate(remote, Y.encodeStateAsUpdate(ydoc));
      writeLiveCopy(remote, markdown);
      Y.applyUpdate(
        ydoc,
        Y.encodeStateAsUpdate(remote, Y.encodeStateVector(ydoc)),
        "remote",
      );
      remote.destroy();
    });
  }

  function registrySources(editor: Editor) {
    const raws: string[] = [];
    editor.state.doc.forEach((node) => {
      if (node.type.name === "registryBlock") raws.push(node.attrs.__raw);
    });
    return raws;
  }

  // A person's input that lands before the live copy's seed check finishes.
  function editBeforeSeedCheck(
    editor: Editor,
    inputType: string,
    edit: (editor: Editor) => void,
  ) {
    act(() => {
      editor.view.dom.focus();
      editor.view.dom.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType,
        }),
      );
      edit(editor);
    });
  }

  // Focus, clicks and selection changes run every selection-only path the
  // editor has, including the trailing paragraph it appends after media.
  async function clickAround(editor: Editor) {
    act(() => {
      editor.view.dom.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true }),
      );
      editor.commands.focus("start");
      editor.view.dom.dispatchEvent(
        new MouseEvent("mouseup", { bubbles: true }),
      );
      editor.view.dom.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await settle();
    act(() => {
      editor.commands.focus("end");
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      editor.commands.blur();
    });
    await settle();
  }

  function expectNoSave({
    onChange,
    onSaveContent,
  }: {
    onChange: ReturnType<typeof vi.fn>;
    onSaveContent: ReturnType<typeof vi.fn>;
  }) {
    expect(onChange).not.toHaveBeenCalled();
    expect(onSaveContent).not.toHaveBeenCalled();
  }

  it("does not save the header repair on a table from the live document", async () => {
    prosemirrorJSONToYXmlFragment(
      getSchema(createVisualEditorExtensions()),
      tableWithStaleHeaders,
      ydoc.getXmlFragment("default"),
    );
    const opened = await open({
      content: savedTable,
      ydoc,
      collabSynced: true,
    });
    expect(opened.editor.state.doc.firstChild?.type.name).toBe("table");
    expect(opened.editor.state.doc.firstChild?.attrs.headerRow).toBe(true);
    await clickAround(opened.editor);
    expectNoSave(opened);
  });

  it("does not save a local-file page with a table", async () => {
    const opened = await open({
      content: savedTable,
      localFileMode: true,
      localFilePath: "docs/team.md",
    });
    expect(opened.editor.state.doc.firstChild?.attrs.headerRow).toBe(true);
    await clickAround(opened.editor);
    expectNoSave(opened);
  });

  it("does not save the source it rewrites for registry blocks that share an id", async () => {
    const opened = await open({
      content: `${mermaid}\n\n${mermaid}`,
      ydoc,
      collabSynced: true,
    });
    await vi.waitFor(() => {
      const raws = registrySources(opened.editor);
      expect(raws).toHaveLength(2);
      expect(raws[1]).not.toBe(mermaid);
    });
    await clickAround(opened.editor);
    expectNoSave(opened);
  });

  it("saves the source it rewrites for a block the user duplicates with the next edit", async () => {
    const opened = await open({ content: mermaid, ydoc, collabSynced: true });
    act(() => {
      const block = opened.editor.state.doc.firstChild!;
      opened.editor.view.dispatch(
        opened.editor.state.tr.insert(block.nodeSize, block),
      );
    });
    await vi.waitFor(() => {
      const raws = registrySources(opened.editor);
      expect(raws).toHaveLength(2);
      expect(raws[1]).not.toBe(mermaid);
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledOnce();
    act(() => {
      const { schema, tr, doc } = opened.editor.state;
      opened.editor.view.dispatch(
        tr.insert(
          doc.content.size,
          schema.nodes.paragraph.create(null, schema.text("Note.")),
        ),
      );
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledTimes(2);
    const saved: string = opened.onChange.mock.lastCall?.[0];
    expect(saved).toBe(docToNfm(opened.editor.getJSON() as PMDoc));
    expect(saved.match(/id="mermaid-1"/g)).toHaveLength(1);
  });

  // Hydration is held, so this tab's copy is still waiting for its rewrite
  // when another tab's copy of the block arrives.
  it("does not save the source it rewrites for another tab's copy of a block", async () => {
    let release!: () => void;
    hydration.hold = new Promise((resolve) => {
      release = resolve;
    });
    const opened = await open(livePage(mermaid));
    act(() => {
      const block = opened.editor.state.doc.firstChild!;
      opened.editor.view.dispatch(
        opened.editor.state.tr.insert(block.nodeSize, block),
      );
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledOnce();
    const copyId = String(opened.editor.state.doc.child(1).attrs.blockId);
    const repairedCopy = mermaid.replace("mermaid-1", copyId);
    receive(`${mermaid}\n\n${mermaid}\n\n${repairedCopy}`);
    release();
    await vi.waitFor(() => {
      const raws = registrySources(opened.editor);
      expect(raws).toHaveLength(3);
      expect(new Set(raws).size).toBe(3);
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledOnce();
  });

  it("does not save a local-file page with MDX components", async () => {
    const opened = await open({
      content: 'Intro.\n\n<Hero title="Launch" />',
      localFileMode: true,
      localFilePath: "docs/launch.mdx",
    });
    expect(
      container.querySelector('[data-local-mdx-component="Hero"] section')
        ?.textContent,
    ).toBe("Launch");
    await clickAround(opened.editor);
    expectNoSave(opened);
  });

  // The editor adds a paragraph after a page that ends in media, during the
  // load of a live page and with the first selection change in a local file.
  it.each([
    [
      "a live page",
      "an image",
      "Intro.\n\n![Diagram](https://example.com/diagram.png)",
    ],
    [
      "a live page",
      "a video",
      'Intro.\n\n<video src="https://example.com/demo.mp4"></video>',
    ],
    [
      "a local file",
      "an image",
      "Intro.\n\n![Diagram](https://example.com/diagram.png)",
    ],
    [
      "a local file",
      "a video",
      'Intro.\n\n<video src="https://example.com/demo.mp4"></video>',
    ],
  ])("does not save %s that ends in %s", async (kind, _media, content) => {
    const opened = await open(
      kind === "a live page"
        ? { content, ydoc, collabSynced: true }
        : { content, localFileMode: true, localFilePath: "docs/media.md" },
    );
    await clickAround(opened.editor);
    expect(opened.editor.state.doc.lastChild?.type.name).toBe("paragraph");
    expectNoSave(opened);
  });

  // Whether a video's source panel is open is stored on the video, so a page
  // can open with one left open.
  it("does not save or undo a click that closes a video's source panel", async () => {
    prosemirrorJSONToYXmlFragment(
      getSchema(createVisualEditorExtensions()),
      {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Intro." }] },
          {
            type: "video",
            attrs: {
              src: "https://example.com/demo.mp4",
              sourcePanelOpen: true,
            },
          },
          { type: "paragraph" },
        ],
      },
      ydoc.getXmlFragment("default"),
    );
    const opened = await open({
      content: 'Intro.\n\n<video src="https://example.com/demo.mp4"></video>',
      ydoc,
      collabSynced: true,
    });
    const panelOpen = () => {
      let open = false;
      opened.editor.state.doc.forEach((node) => {
        if (node.type.name === "video") open = node.attrs.sourcePanelOpen;
      });
      return open;
    };
    expect(panelOpen()).toBe(true);
    act(() => {
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
    });
    await settle();
    expect(panelOpen()).toBe(false);
    expectNoSave(opened);
    act(() => {
      runPersistableHistoryCommand(opened.editor, "undo");
    });
    await settle();
    expect(panelOpen()).toBe(false);
    expectNoSave(opened);
  });

  // The block's menu, not the editor, has focus, and a save that leaves the
  // page empty needs evidence that a person made the change.
  it.each([
    [
      "image",
      "![Diagram](https://example.com/diagram.png)",
      "editor.media.moreImageActions",
    ],
    [
      "video",
      '<video src="https://example.com/demo.mp4"></video>',
      "editor.media.moreVideoActions",
    ],
    [
      "audio",
      '<audio src="https://example.com/demo.mp3"></audio>',
      "editor.media.moreAudioActions",
    ],
  ])(
    "saves the empty page left by deleting its only %s from the block's menu",
    async (_kind, markdown, moreLabel) => {
      const opened = await open(livePage(markdown));
      const more = container.querySelector<HTMLButtonElement>(
        `button[aria-label="${moreLabel}"]`,
      );
      expect(more).not.toBeNull();
      act(() => {
        more!.focus();
        more!.click();
      });
      const remove = [
        ...document.body.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]',
        ),
      ].find((item) => item.textContent?.includes("editor.media.delete"));
      expect(remove).toBeDefined();
      act(() => {
        remove!.focus();
        remove!.click();
      });
      await settle();
      expect(opened.editor.isFocused).toBe(false);
      const saved = docToNfm(opened.editor.getJSON() as PMDoc);
      expect(saved).not.toContain("example.com");
      expect(opened.onChange).toHaveBeenCalledExactlyOnceWith(saved);
    },
  );

  // Opening the panel stays out of undo history, so undoing the insert has to
  // remove the video the panel change left in place.
  it("undoes inserting a video after its source panel opens", async () => {
    const opened = await open(livePage("Intro."));
    const videos = () => {
      let count = 0;
      opened.editor.state.doc.forEach((node) => {
        if (node.type.name === "video") count += 1;
      });
      return count;
    };
    act(() => {
      opened.editor
        .chain()
        .insertContentAt(opened.editor.state.doc.content.size, {
          type: "video",
          attrs: { src: "https://example.com/demo.mp4" },
        })
        .run();
    });
    // Past the undo manager's capture window, so the panel change can't join
    // the insert's undo step.
    await settle(700);
    expect(videos()).toBe(1);
    const more = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editor.media.moreVideoActions"]',
    );
    expect(more).not.toBeNull();
    act(() => more!.click());
    const replace = [
      ...document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    ].find((item) => item.textContent?.includes("editor.media.replace"));
    expect(replace).toBeDefined();
    act(() => replace!.click());
    await settle();
    let panelOpen = false;
    opened.editor.state.doc.forEach((node) => {
      if (node.type.name === "video") panelOpen = node.attrs.sourcePanelOpen;
    });
    expect(panelOpen).toBe(true);
    act(() => {
      runPersistableHistoryCommand(opened.editor, "undo");
    });
    await settle();
    expect(videos()).toBe(0);
    expect(docToNfm(opened.editor.getJSON() as PMDoc)).not.toContain("video");
  });

  it("does not save comment and suggestion highlights", async () => {
    const thread: CommentThread = {
      threadId: "t1",
      quotedText: "ships every Friday",
      prefix: null,
      suffix: null,
      startOffset: null,
      resolved: false,
      comments: [],
    };
    const opened = await open({
      content: "The release ships every Friday afternoon.",
      ydoc,
      collabSynced: true,
      commentThreads: [thread],
      showCommentIndicators: true,
      suggestions: [
        {
          id: "s1",
          kind: "replace_text",
          beforeText: "Friday",
          afterText: "Monday",
          anchor: {
            from: 0,
            prefix: "The release ships every ",
            suffix: " afternoon.",
          },
          presentation: "canonical",
        },
      ],
    });
    await act(async () =>
      opened.render({ activeThreadId: "t1", hoveredThreadId: "t1" }),
    );
    await settle();
    await act(async () =>
      opened.render({ activeSuggestionId: "s1", hoveredThreadId: null }),
    );
    await settle();
    await clickAround(opened.editor);
    expectNoSave(opened);
  });

  it("saves typing that lands before the live copy's seed check finishes", async () => {
    const opened = mount(livePage("Alpha paragraph."));
    editBeforeSeedCheck(opened.editor, "insertText", (editor) =>
      editor.view.dispatch(editor.state.tr.insertText("New ", 1)),
    );
    expect(opened.onChange).not.toHaveBeenCalled();
    await settle();
    expect(opened.onChange).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("New Alpha paragraph."),
    );
  });

  it("saves a block duplicated before the seed check finishes with the source it rewrites", async () => {
    const opened = mount({ ...livePage(mermaid), collabSynced: false });
    act(() => {
      const block = opened.editor.state.doc.firstChild!;
      opened.editor.view.dispatch(
        opened.editor.state.tr
          .insert(block.nodeSize, block)
          .setMeta("uiEvent", "dragHandle"),
      );
    });
    await vi.waitFor(() => {
      const raws = registrySources(opened.editor);
      expect(raws).toHaveLength(2);
      expect(raws[1]).not.toBe(mermaid);
    });
    const edited = docToNfm(opened.editor.getJSON() as PMDoc);
    expect(edited.match(/id="mermaid-1"/g)).toHaveLength(1);
    expect(opened.onChange).not.toHaveBeenCalled();
    act(() => opened.render({ collabSynced: true }));
    // The save goes out before the editor next reconciles with the stored
    // page, a timer later.
    await settle(0);
    await settle(0);
    expect(opened.onChange).toHaveBeenCalledExactlyOnceWith(edited);
  });

  it("does not save another tab's change that replaces an edit made before the seed check", async () => {
    const opened = mount(livePage("Alpha paragraph."));
    editBeforeSeedCheck(opened.editor, "insertText", (editor) =>
      editor.view.dispatch(editor.state.tr.insertText("New ", 1)),
    );
    receive("Replaced in another tab.");
    await settle();
    expect(opened.editor.state.doc.textContent).toBe(
      "Replaced in another tab.",
    );
    expectNoSave(opened);
  });

  it("saves what is left of an edit made before the seed check after another tab deletes part of it", async () => {
    const page = livePage("Alpha paragraph.");
    const peerContainer = document.createElement("div");
    document.body.append(peerContainer);
    const peerRoot = createRoot(peerContainer);
    const peerDoc = new Y.Doc();
    Y.applyUpdate(peerDoc, Y.encodeStateAsUpdate(ydoc));
    const peer = mount({ ...page, ydoc: peerDoc }, peerRoot);
    await settle(300);
    const sync = (from: Y.Doc, to: Y.Doc) =>
      act(() => {
        Y.applyUpdate(
          to,
          Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)),
          "remote",
        );
      });

    const opened = mount(page);
    editBeforeSeedCheck(opened.editor, "insertText", (editor) =>
      editor.view.dispatch(editor.state.tr.insertText("Early typing ", 1)),
    );
    sync(ydoc, peerDoc);
    act(() => {
      peer.editor.view.dispatch(peer.editor.state.tr.delete(7, 14));
    });
    sync(peerDoc, ydoc);
    await settle();

    expect(opened.editor.state.doc.textContent).toBe("Early Alpha paragraph.");
    expect(peer.editor.state.doc.textContent).toBe("Early Alpha paragraph.");
    // The other tab held the typing to delete part of it, so its save keeps
    // the rest, and this tab doesn't save it again.
    expectNoSave(opened);
    expect(peer.onChange).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("Early Alpha paragraph."),
    );

    act(() => {
      opened.editor.view.dispatch(
        opened.editor.state.tr.insertText("Later ", 1),
      );
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("Later Early Alpha paragraph."),
    );

    await act(async () => peerRoot.unmount());
    peerDoc.destroy();
    peerContainer.remove();
  });

  it.each([
    ["a paragraph after it", [2]],
    ["paragraphs before and after it", [0, 2]],
  ])(
    "saves an edit made before the seed check that another tab's edit to %s merges with",
    async (_, peerParagraphs) => {
      const paragraphs = [
        "Alpha paragraph.",
        "Bravo paragraph.",
        "Charlie paragraph.",
      ];
      const opened = mount(livePage(paragraphs.join("\n\n")));
      const peer = new Y.Doc();
      Y.applyUpdate(peer, Y.encodeStateAsUpdate(ydoc));
      editBeforeSeedCheck(opened.editor, "insertText", (editor) =>
        editor.view.dispatch(
          editor.state.tr.insertText(
            "New ",
            editor.state.doc.child(0).nodeSize + 1,
          ),
        ),
      );
      const fragment = peer.getXmlFragment("default");
      for (const index of peerParagraphs) {
        const text = (fragment.get(index) as Y.XmlElement).get(0) as Y.XmlText;
        text.insert(text.length, " Beta");
      }
      act(() => {
        Y.applyUpdate(
          ydoc,
          Y.encodeStateAsUpdate(peer, Y.encodeStateVector(ydoc)),
          "remote",
        );
      });
      peer.destroy();
      await settle();
      const merged = paragraphs.map(
        (text, index) =>
          `${index === 1 ? "New " : ""}${text}${peerParagraphs.includes(index) ? " Beta" : ""}`,
      );
      expect(opened.editor.state.doc.textContent).toBe(merged.join(""));
      await vi.waitFor(
        () => {
          const payload: string | undefined =
            opened.onChange.mock.lastCall?.[0];
          for (const text of merged) expect(payload).toContain(text);
        },
        { timeout: 5_000 },
      );
      const saved: string = opened.onChange.mock.lastCall?.[0];
      expect(saved).toBe(docToNfm(opened.editor.getJSON() as PMDoc));
      expect(
        nfmToDoc(saved).content.map((node) => ({
          type: node.type,
          text: node.content?.map((part) => part.text ?? "").join(""),
        })),
      ).toEqual(merged.map((text) => ({ type: "paragraph", text })));

      const liveCopy = Y.encodeStateAsUpdate(ydoc);
      await act(async () => root.unmount());
      ydoc.destroy();
      ydoc = new Y.Doc();
      Y.applyUpdate(ydoc, liveCopy);
      root = createRoot(container);
      const reopened = await open({
        content: saved,
        documentId: "page-1",
        ydoc,
        collabSynced: true,
      });
      expect(reopened.editor.state.doc.textContent).toBe(merged.join(""));
    },
  );

  it("does not save the seed that replaces a page emptied before the seed check", async () => {
    // Another tab seeded the live copy first and has edited it since.
    const stored = new Y.Doc();
    writeLiveCopy(stored, "Alpha paragraph, edited in another tab.");
    const stateBase64 = btoa(
      String.fromCharCode(...Y.encodeStateAsUpdate(stored)),
    );
    stored.destroy();
    vi.mocked(fetch).mockImplementation(
      async (input) =>
        new Response(
          JSON.stringify(
            String(input).includes("seed-document-collab")
              ? { stateBase64 }
              : {},
          ),
          { headers: { "content-type": "application/json" } },
        ),
    );
    const opened = mount(livePage("Alpha paragraph."));
    editBeforeSeedCheck(opened.editor, "deleteContentBackward", (editor) =>
      editor.view.dispatch(
        editor.state.tr.delete(1, editor.state.doc.content.size - 1),
      ),
    );
    await vi.waitFor(() =>
      expect(opened.editor.state.doc.textContent).toBe(
        "Alpha paragraph, edited in another tab.",
      ),
    );
    await settle();
    expectNoSave(opened);
  });

  it.each([
    ["fills the page once a tab that crashed is gone", 5, "Alpha paragraph."],
    ["leaves the page empty while that tab is open", 6, ""],
  ])(
    "asks again about a page another tab emptied, and %s",
    async (_name, seenLater, shown) => {
      const live = (text: string) => {
        const stored = new Y.Doc();
        writeLiveCopy(stored, text);
        const state = btoa(
          String.fromCharCode(...Y.encodeStateAsUpdate(stored)),
        );
        stored.destroy();
        return state;
      };
      const empty = live("");
      const full = live("Alpha paragraph.");
      let firstAsk: number | null = null;
      // The page asks every 1.2 s, for as long as the answer stays the same.
      const answer = () => {
        firstAsk ??= Date.now();
        const waited = Date.now() - firstAsk;
        if (waited > 1_800) return { stateBase64: full };
        return {
          stateBase64: empty,
          openEditorSeenAt: waited > 600 ? seenLater : 5,
        };
      };
      vi.mocked(fetch).mockImplementation(
        async (input) =>
          new Response(
            JSON.stringify(
              String(input).includes("seed-document-collab") ? answer() : {},
            ),
            { headers: { "content-type": "application/json" } },
          ),
      );
      const opened = mount({ ...livePage(""), content: "Alpha paragraph." });
      await settle();
      expect(opened.editor.isEditable).toBe(false);
      await vi.waitFor(() => expect(opened.editor.isEditable).toBe(true), {
        timeout: 8_000,
      });
      await settle(1_500);
      expect(opened.editor.state.doc.textContent).toBe(shown);
      expectNoSave(opened);
    },
    15_000,
  );

  it("does not save a restore that replaces an edit made before the seed check", async () => {
    let history: VisualEditorHistoryController | null = null;
    const opened = mount({
      ...livePage("Alpha paragraph."),
      collabSynced: false,
      onHistoryControllerChange: (controller) => {
        history = controller;
      },
    });
    editBeforeSeedCheck(opened.editor, "insertText", (editor) =>
      editor.view.dispatch(editor.state.tr.insertText("New ", 1)),
    );
    act(() => {
      expect(
        history!.replaceWithAuthoritativeContent({
          content: "Restored paragraph.",
          contentUpdatedAt: "2026-10-21T00:01:00.000Z",
          contentRevision: "restored-1",
        }),
      ).toBe(true);
    });
    act(() => opened.render({ collabSynced: true }));
    await settle();
    expect(opened.editor.state.doc.textContent).toBe("Restored paragraph.");
    expectNoSave(opened);
  });

  it.each(["before", "after"] as const)(
    "shows a restore the live document already holds once, when the server's update arrives %s the editor hears of it",
    async (order) => {
      let history: VisualEditorHistoryController | null = null;
      const opened = await open({
        ...livePage("Alpha paragraph."),
        onHistoryControllerChange: (controller) => {
          history = controller;
        },
      });
      const restored = "Alpha paragraph.\n\nRestored paragraph.";
      const server = new Y.Doc();
      Y.applyUpdate(server, Y.encodeStateAsUpdate(ydoc));
      const serverBefore = Y.encodeStateVector(server);
      writeLiveCopy(server, restored);
      const serverRestore = Y.encodeStateAsUpdate(server, serverBefore);
      server.destroy();
      const deliver = () =>
        act(() => Y.applyUpdate(ydoc, serverRestore, "remote"));
      const tabWrites: unknown[] = [];
      const onUpdate = (_update: Uint8Array, origin: unknown) => {
        if (origin !== "remote") tabWrites.push(origin);
      };
      ydoc.on("update", onUpdate);

      if (order === "before") deliver();
      const snapshot = {
        content: restored,
        contentUpdatedAt: "2026-10-21T00:01:00.000Z",
        contentRevision: "restored-2",
        collabContentRevision: "restored-2",
      };
      act(() => {
        expect(history?.replaceWithAuthoritativeContent(snapshot)).toBe(true);
        opened.render(snapshot);
      });
      await settle();
      if (order === "after") deliver();
      await settle();
      ydoc.off("update", onUpdate);

      expect(opened.editor.state.doc.textContent).toBe(
        "Alpha paragraph.Restored paragraph.",
      );
      expect(tabWrites).toEqual([]);
    },
  );

  it("does not save a change made before the seed check without a person's input", async () => {
    const opened = mount(livePage("Alpha paragraph."));
    act(() => {
      opened.editor.view.dispatch(opened.editor.state.tr.insertText("New ", 1));
    });
    await settle();
    expectNoSave(opened);
  });

  it("reads a page nobody can edit as plain content, not a text box", async () => {
    const opened = await open({ content: "Alpha paragraph.", editable: false });
    expect(opened.editor.view.dom.getAttribute("role")).toBe("none");

    act(() => opened.render({ editable: true }));
    await settle();
    expect(opened.editor.view.dom.getAttribute("role")).toBe("textbox");
  });

  it("saves the first real edit after opening", async () => {
    const opened = await open({
      content: "Alpha paragraph.",
      ydoc,
      collabSynced: true,
    });
    await clickAround(opened.editor);
    expectNoSave(opened);
    act(() => {
      opened.editor.view.dispatch(opened.editor.state.tr.insertText("New ", 1));
    });
    await settle();
    expect(opened.onChange).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("New Alpha paragraph."),
    );
  });
});
