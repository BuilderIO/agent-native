// @vitest-environment happy-dom

import { Editor as CoreEditor } from "@tiptap/core";
import type { Editor } from "@tiptap/react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { createRichMarkdownExtensions } from "./RichMarkdownEditor.js";
import { SharedRichEditor } from "./SharedRichEditor.js";

describe("SharedRichEditor block controls", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("does not emit document changes when mounting or toggling editability", async () => {
    const onChange = vi.fn();
    let liveEditor: Editor | undefined;
    const renderEditor = async (editable: boolean) => {
      await act(async () => {
        root.render(
          <SharedRichEditor
            value="Hello"
            onChange={onChange}
            editable={editable}
            dragHandle={false}
            onEditorReady={(editor) => {
              liveEditor = editor;
            }}
          />,
        );
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
    };
    await renderEditor(true);
    await renderEditor(false);
    await renderEditor(true);
    expect(
      container.querySelector('[contenteditable="true"]')?.textContent,
    ).toBe("Hello");
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => {
      liveEditor?.commands.insertContentAt({ from: 1, to: 6 }, "Revised");
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith("Revised");
  });

  it("mounts the shared Notion-style block grip by default", async () => {
    await act(async () => {
      root.render(
        <SharedRichEditor
          value="<p>First</p><p>Second</p>"
          onChange={() => undefined}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    const prose = container.querySelector<HTMLElement>(".an-rich-md-prose");
    const firstBlock = prose?.firstElementChild;
    for (const [element, rect] of [
      [prose, { left: 0, top: 0, right: 640, bottom: 100 }],
      [firstBlock, { left: 0, top: 0, right: 640, bottom: 24 }],
    ] as const) {
      if (!element) continue;
      Object.defineProperty(element, "getBoundingClientRect", {
        configurable: true,
        value: () => ({
          ...rect,
          x: rect.left,
          y: rect.top,
          width: rect.right - rect.left,
          height: rect.bottom - rect.top,
          toJSON: () => ({}),
        }),
      });
    }
    document.dispatchEvent(
      new MouseEvent("mousemove", {
        bubbles: true,
        clientX: 8,
        clientY: 8,
      }),
    );
    expect(container.querySelector(".an-rich-md-wrapper")).not.toBeNull();
    expect(container.querySelector(".drag-handle")).not.toBeNull();
  });

  it("allows hosts to opt out when they own block controls", async () => {
    await act(async () => {
      root.render(
        <SharedRichEditor
          value="First"
          onChange={() => undefined}
          dragHandle={false}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(container.querySelector(".drag-handle")).toBeNull();
  });
});

describe("SharedRichEditor unstyled mode", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders no shared prose typography or wrapper box when unstyled", async () => {
    await act(async () => {
      root.render(
        <SharedRichEditor
          value="<p>First</p>"
          onChange={() => undefined}
          unstyled
          dragHandle={false}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(container.querySelector(".an-rich-md-prose")).toBeNull();
    const unstyledRoot = container.querySelector(".an-rich-md-unstyled");
    expect(unstyledRoot).not.toBeNull();
    expect(unstyledRoot?.getAttribute("contenteditable")).toBe("true");
    expect(container.querySelector(".an-rich-md-wrapper")?.className).toContain(
      "an-rich-md-wrapper--unstyled",
    );
    expect(
      container.querySelector(
        ".an-rich-md-wrapper--unstyled > .an-rich-md-content",
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(".an-rich-md-content > .an-rich-md-unstyled"),
    ).not.toBeNull();
  });

  it("keeps the default prose styling when unstyled is omitted", async () => {
    await act(async () => {
      root.render(
        <SharedRichEditor
          value="<p>First</p>"
          onChange={() => undefined}
          dragHandle={false}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(container.querySelector(".an-rich-md-prose")).not.toBeNull();
    expect(container.querySelector(".an-rich-md-unstyled")).toBeNull();
    expect(
      container.querySelector(".an-rich-md-wrapper")?.className,
    ).not.toContain("an-rich-md-wrapper--unstyled");
  });

  it("honors StarterKit overrides such as disabling the trailing node", async () => {
    let overriddenEditor: Editor | undefined;
    await act(async () => {
      root.render(
        <SharedRichEditor
          value="- One"
          onChange={() => undefined}
          dragHandle={false}
          starterKit={{ trailingNode: false }}
          onEditorReady={(editor) => {
            overriddenEditor = editor;
          }}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    await act(async () => {
      overriddenEditor?.commands.focus("end");
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    const overriddenRoot = container.querySelector(".an-rich-md-prose");
    expect(overriddenRoot?.lastElementChild?.tagName).toBe("UL");

    const defaultContainer = document.createElement("div");
    document.body.appendChild(defaultContainer);
    const defaultRoot = createRoot(defaultContainer);
    let defaultEditor: Editor | undefined;

    await act(async () => {
      defaultRoot.render(
        <SharedRichEditor
          value="- One"
          onChange={() => undefined}
          dragHandle={false}
          onEditorReady={(editor) => {
            defaultEditor = editor;
          }}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    await act(async () => {
      defaultEditor?.commands.focus("end");
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    const defaultRootEl = defaultContainer.querySelector(".an-rich-md-prose");
    expect(defaultRootEl?.lastElementChild?.tagName).toBe("P");

    act(() => defaultRoot.unmount());
    defaultContainer.remove();
  });
});

describe("SharedRichEditor remote collaboration updates", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(["the server's seed", "a collaborator's copy"])(
    "keeps the fallback on screen until %s arrives",
    async (source) => {
      const ydoc = new Y.Doc();
      const filledDoc = new Y.Doc();
      const filledEditor = new CoreEditor({
        extensions: createRichMarkdownExtensions({
          dialect: "gfm",
          ydoc: filledDoc,
        }),
      });
      filledEditor.commands.setContent("Hello");
      filledEditor.destroy();
      const filled = Y.encodeStateAsUpdate(filledDoc);
      let deliverSeed!: (state: Uint8Array) => void;
      const seed = new Promise<Uint8Array>((resolve) => {
        deliverSeed = resolve;
      });
      const requestInitialSeed = vi.fn(() => seed);
      const fallback = () => container.querySelector("[data-testid=fallback]");
      const surface = () =>
        container.querySelector<HTMLElement>(".an-rich-md-wrapper");
      const settle = () =>
        act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
        });
      const renderWith = (liveDoc: Y.Doc | null) =>
        act(() =>
          root.render(
            <SharedRichEditor
              value="Hello"
              onChange={() => undefined}
              ydoc={liveDoc}
              collabSynced
              requestInitialSeed={requestInitialSeed}
              seedFallback={<p data-testid="fallback">Hello</p>}
              dragHandle={false}
            />,
          ),
        );
      try {
        renderWith(null);
        await settle();
        expect(fallback()).toBeNull();
        expect(surface()?.textContent).toContain("Hello");

        renderWith(ydoc);
        expect(fallback()).not.toBeNull();
        await settle();
        expect(requestInitialSeed).toHaveBeenCalledOnce();
        expect(fallback()).not.toBeNull();
        expect(surface()?.style.display).toBe("none");

        if (source === "the server's seed") deliverSeed(filled);
        else act(() => Y.applyUpdate(ydoc, filled, "remote"));
        await settle();
        expect(fallback()).toBeNull();
        expect(surface()?.style.display).toBe("");
        expect(surface()?.textContent).toContain("Hello");
      } finally {
        filledDoc.destroy();
        ydoc.destroy();
      }
    },
  );

  it("reports a collaborator's text arriving through the live document", async () => {
    const ydoc = new Y.Doc();
    const peerDoc = new Y.Doc();
    const seedEditor = new CoreEditor({
      extensions: createRichMarkdownExtensions({ dialect: "gfm", ydoc }),
    });
    seedEditor.commands.setContent("Hello");
    seedEditor.destroy();
    const onRemoteSnapshotChange = vi.fn();
    let peerEditor: CoreEditor | null = null;
    try {
      await act(async () => {
        root.render(
          <SharedRichEditor
            value="Hello"
            onChange={() => undefined}
            ydoc={ydoc}
            collabSynced
            contentUpdatedAt="2024-01-01T00:00:01.000Z"
            // Reconciling against the stale `value` is not what is under test.
            parseValue={false}
            setContent={() => undefined}
            onRemoteSnapshotChange={onRemoteSnapshotChange}
            dragHandle={false}
          />,
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      // Effects, and with them the seed check, only run once the act scope ends.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      Y.applyUpdate(peerDoc, Y.encodeStateAsUpdate(ydoc));
      peerEditor = new CoreEditor({
        extensions: createRichMarkdownExtensions({
          dialect: "gfm",
          ydoc: peerDoc,
        }),
      });
      const stateVector = Y.encodeStateVector(ydoc);
      onRemoteSnapshotChange.mockClear();
      peerEditor.commands.insertContentAt(1, "Peer ");
      await act(async () => {
        Y.applyUpdate(
          ydoc,
          Y.encodeStateAsUpdate(peerDoc, stateVector),
          "remote",
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      expect(onRemoteSnapshotChange).toHaveBeenCalledWith(
        expect.stringContaining("Peer"),
      );
    } finally {
      peerEditor?.destroy();
      peerDoc.destroy();
      ydoc.destroy();
    }
  });
});
