// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { nfmToDoc } from "@shared/nfm";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";
import { EditorContent } from "@tiptap/react";
import { prosemirrorToYDoc, yUndoPluginKey } from "@tiptap/y-tiptap";
import { act, useEffect, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import * as Y from "yjs";

const pages = vi.hoisted(() => ({
  create: vi.fn(async (_parentId: string, _id: string) => {}),
  rollback: vi.fn(async (_input: { id: string; parentId: string }) => ({})),
}));
vi.mock("@/hooks/use-create-page", () => ({
  useCreatePage: () => pages.create,
}));
vi.mock("@/hooks/use-documents", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-documents")>()),
  useRollbackCreatedSlashDocument: () => ({ mutateAsync: pages.rollback }),
}));

import { runPersistableHistoryCommand } from "./editor-transaction-meta";
import { SlashCommandMenu } from "./SlashCommandMenu";
import { createVisualEditorExtensions } from "./VisualEditor";

const PARAGRAPH = "Paragraph block for the block menu.";

function collabEditor(
  markdown = `${PARAGRAPH}

### Heading three`,
) {
  const seed = new Editor({
    extensions: createVisualEditorExtensions(),
    content: nfmToDoc(markdown),
  });
  const ydoc = new Y.Doc();
  Y.applyUpdate(
    ydoc,
    Y.encodeStateAsUpdate(prosemirrorToYDoc(seed.state.doc, "default")),
  );
  seed.destroy();
  return new Editor({
    extensions: createVisualEditorExtensions({ ydoc }),
    content: { type: "doc", content: [{ type: "paragraph" }] },
  });
}

function firstBlock(editor: Editor) {
  const node = editor.state.doc.firstChild;
  if (!node) throw new Error("the document has no blocks");
  return `${node.type.name}: ${node.textContent}`;
}

function lastBlock(editor: Editor) {
  const node = editor.state.doc.lastChild;
  if (!node) throw new Error("the document has no blocks");
  return `${node.type.name}: ${node.textContent}`;
}

function headingBlock(editor: Editor) {
  const node = editor.state.doc.maybeChild(1);
  if (!node) throw new Error("the document has no second block");
  return `${node.type.name}: ${node.textContent}`;
}

/** Renders the slash menu beside a collaborative editor. */
async function mountSlashMenu(
  markdown?: string,
  props: Partial<ComponentProps<typeof SlashCommandMenu>> = {},
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const editor = collabEditor(markdown);
  let path = "";
  function LocationProbe() {
    const location = useLocation();
    useEffect(() => {
      path = location.pathname;
    });
    return null;
  }
  await act(async () => {
    root.render(
      <MemoryRouter>
        <LocationProbe />
        <QueryClientProvider client={queryClient}>
          <AgentNativeI18nProvider
            initialLocale="en-US"
            persistPreference={false}
            catalog={{
              sourceLocale: "en-US",
              messages: { editor: { heading3: "Heading 3" } },
            }}
          >
            <div className="visual-editor-wrapper">
              <EditorContent editor={editor} />
              <SlashCommandMenu editor={editor} {...props} />
            </div>
          </AgentNativeI18nProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
  return {
    container,
    editor,
    location: () => path,
    unmount: async () => {
      await act(async () => root.unmount());
      editor.destroy();
      queryClient.clear();
      container.remove();
    },
  };
}

function typeAt(editor: Editor, pos: number, text: string) {
  act(() => {
    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos)),
    );
    editor.commands.focus();
    for (const char of text) {
      const { from, to } = editor.state.selection;
      editor.view.dispatch(editor.state.tr.insertText(char, from, to));
    }
  });
}

async function pressEnter() {
  act(() => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await act(async () => Promise.resolve());
}

function undo(editor: Editor) {
  act(() => {
    runPersistableHistoryCommand(editor, "undo");
  });
}

describe("slash command undo", () => {
  it("undoes a block type change in one step and keeps the block's text", async () => {
    const { container, editor, unmount } = await mountSlashMenu();
    try {
      typeAt(editor, 1, "/heading 3");
      await act(async () => Promise.resolve());
      expect(container.querySelector(".slash-command-menu")).not.toBeNull();
      // A person pauses before picking the command, which ends the undo
      // step that holds the typed query.
      const undoState = yUndoPluginKey.getState(editor.state);
      if (!undoState) throw new Error("the editor has no Yjs undo history");
      undoState.undoManager.stopCapturing();

      await pressEnter();
      expect(firstBlock(editor)).toBe(`heading: ${PARAGRAPH}`);

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: ${PARAGRAPH}`);
      expect(editor.state.selection.head).toBe(1);

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: ${PARAGRAPH}`);
      expect(editor.state.selection.head).toBe(1);
    } finally {
      await unmount();
    }
  });

  it("keeps the typing just before a command picked without a pause", async () => {
    const { editor, unmount } = await mountSlashMenu();
    try {
      typeAt(editor, 1, "Intro ");
      typeAt(editor, 1, "/heading 3");
      await act(async () => Promise.resolve());
      await pressEnter();
      expect(firstBlock(editor)).toBe(`heading: Intro ${PARAGRAPH}`);

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: Intro ${PARAGRAPH}`);
      expect(editor.state.selection.head).toBe(1);

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: ${PARAGRAPH}`);
    } finally {
      await unmount();
    }
  });

  it("brings back the query of a command that leaves the block as it was", async () => {
    const { container, editor, unmount } = await mountSlashMenu();
    try {
      const headingStart = PARAGRAPH.length + 3;
      typeAt(editor, headingStart, "More ");
      const undoState = yUndoPluginKey.getState(editor.state);
      if (!undoState) throw new Error("the editor has no Yjs undo history");
      undoState.undoManager.stopCapturing();
      typeAt(editor, headingStart, "/heading 3");
      await act(async () => Promise.resolve());
      expect(container.querySelector(".slash-command-menu")).not.toBeNull();

      // The block is already a heading 3, so the command changes nothing.
      await pressEnter();
      expect(headingBlock(editor)).toBe("heading: More Heading three");

      undo(editor);
      expect(headingBlock(editor)).toBe(
        "heading: /heading 3More Heading three",
      );

      undo(editor);
      expect(headingBlock(editor)).toBe("heading: More Heading three");
    } finally {
      await unmount();
    }
  });

  it("brings back the query of a command that only opens a prompt", async () => {
    const guardedFetch = globalThis.fetch;
    onTestFinished(() => {
      globalThis.fetch = guardedFetch;
    });
    globalThis.fetch = (input, init) => {
      if (
        input === "/_agent-native/actions/manage-agent-engine" &&
        init?.method === "POST" &&
        init.body === JSON.stringify({ action: "list" })
      )
        return Promise.resolve(Response.json({ engines: [], current: {} }));
      return guardedFetch(input, init);
    };
    const { container, editor, unmount } = await mountSlashMenu();
    try {
      act(() => {
        editor.view.dispatch(
          editor.state.tr
            .insert(
              editor.state.doc.content.size,
              editor.schema.node("paragraph"),
            )
            .setMeta("addToHistory", false),
        );
      });
      typeAt(editor, 1, "Intro ");
      const undoState = yUndoPluginKey.getState(editor.state);
      if (!undoState) throw new Error("the editor has no Yjs undo history");
      undoState.undoManager.stopCapturing();
      typeAt(editor, editor.state.doc.content.size - 1, "/generate");
      await act(async () => Promise.resolve());
      expect(container.querySelector(".slash-command-menu")).not.toBeNull();

      // Generate opens a prompt and leaves the page as it was.
      await pressEnter();
      expect(lastBlock(editor)).toBe("paragraph: ");

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: Intro ${PARAGRAPH}`);
      expect(lastBlock(editor)).toBe("paragraph: /generate");

      undo(editor);
      expect(firstBlock(editor)).toBe(`paragraph: Intro ${PARAGRAPH}`);
      expect(lastBlock(editor)).toBe("paragraph: ");
    } finally {
      await unmount();
    }
  });
});

describe("/toggle on a line with text", () => {
  it("keeps the line's text and indent", async () => {
    const { editor, unmount } = await mountSlashMenu("Line");
    try {
      editor.view.dispatch(editor.state.tr.setNodeAttribute(0, "indent", 2));
      typeAt(editor, 1, "/toggle");
      await act(async () => Promise.resolve());
      await pressEnter();

      const toggle = editor.state.doc.firstChild;
      expect(toggle?.type.name).toBe("notionToggle");
      expect(toggle?.attrs.indent).toBe(2);
      expect(toggle?.firstChild?.textContent).toBe("Line");
    } finally {
      await unmount();
    }
  });
});

describe("/toggle on an empty line", () => {
  it("leaves the caret in the new Toggle's title", async () => {
    const { editor, unmount } = await mountSlashMenu();
    try {
      typeAt(editor, editor.state.doc.content.size - 1, "/toggle");
      await act(async () => Promise.resolve());
      await pressEnter();

      const { $from } = editor.state.selection;
      expect($from.parent.type.name).toBe("notionToggleSummary");
      expect($from.node(-1).attrs.open).toBe(false);
    } finally {
      await unmount();
    }
  });
});

describe("slash menu in a Toggle's title", () => {
  it("doesn't offer to turn the line into anything, since the block goes below", async () => {
    const { container, editor, unmount } = await mountSlashMenu(
      [
        '<details markdown="1">',
        "<summary>Plan</summary>",
        "\tBody",
        "</details>",
      ].join("\n"),
    );
    try {
      typeAt(editor, 2, "/");
      await act(async () => Promise.resolve());
      const menu = container.querySelector(".slash-command-menu");
      expect(menu?.textContent).toContain("Basic blocks");
      expect(menu?.textContent).not.toContain("Turn into");
    } finally {
      await unmount();
    }
  });

  it("makes the command's block below the Toggle and leaves the title", async () => {
    const { container, editor, unmount } = await mountSlashMenu(
      [
        '<details markdown="1">',
        "<summary>Plan</summary>",
        "\tBody",
        "</details>",
      ].join("\n"),
    );
    try {
      typeAt(editor, 2, "/heading 3");
      await act(async () => Promise.resolve());
      expect(container.querySelector(".slash-command-menu")).not.toBeNull();

      await pressEnter();
      expect(editor.state.doc.firstChild?.firstChild?.toJSON()).toEqual({
        type: "notionToggleSummary",
        content: [{ type: "text", text: "Plan" }],
      });
      const below = editor.state.doc.child(1);
      expect(below.type.name).toBe("heading");
      expect(below.attrs.level).toBe(3);
      expect(below.textContent).toBe("");
      expect(editor.state.selection.$from.parent).toBe(below);

      // The block, the query's move and the query, each its own step.
      undo(editor);
      undo(editor);
      undo(editor);
      const toggle = editor.state.doc.firstChild;
      expect(toggle?.firstChild?.type.name).toBe("notionToggleSummary");
      expect(toggle?.firstChild?.textContent).toBe("Plan");
      expect(toggle?.lastChild?.textContent).toBe("Body");
      expect(editor.state.doc.child(1).textContent).toBe("");
    } finally {
      await unmount();
    }
  });
});

describe("/page", () => {
  function pageReferences(editor: Editor) {
    const ids: string[] = [];
    editor.state.doc.descendants((node) => {
      if (node.attrs.tagName === "page")
        ids.push(JSON.parse(node.attrs.attrsJson).id);
    });
    return ids;
  }

  async function makePage(persisted: boolean) {
    pages.create.mockClear();
    pages.rollback.mockClear();
    const onDraftPersisted = vi.fn(async (_markdown: string) => persisted);
    const mounted = await mountSlashMenu(undefined, {
      documentId: "parent",
      onDraftPersisted,
    });
    onTestFinished(mounted.unmount);
    typeAt(mounted.editor, mounted.editor.state.doc.content.size - 1, "/page");
    await act(async () => Promise.resolve());
    await pressEnter();
    await act(async () =>
      vi.waitFor(() => expect(onDraftPersisted).toHaveBeenCalledOnce()),
    );
    const pageId = pages.create.mock.calls[0]?.[1];
    expect(pages.create).toHaveBeenCalledWith("parent", pageId);
    return { ...mounted, onDraftPersisted, pageId };
  }

  it("saves the link to the new page through the page's editor", async () => {
    const { editor, location, onDraftPersisted, pageId } = await makePage(true);
    await act(async () =>
      vi.waitFor(() => expect(location()).toBe(`/page/${pageId}`)),
    );
    expect(onDraftPersisted).toHaveBeenCalledOnce();
    expect(onDraftPersisted.mock.calls[0]?.[0]).toContain(`id="${pageId}"`);
    expect(pageReferences(editor)).toEqual([pageId]);
    expect(pages.rollback).not.toHaveBeenCalled();
  });

  it("takes the new page back when the page's editor can't save the link", async () => {
    const { editor, onDraftPersisted, pageId } = await makePage(false);
    expect(onDraftPersisted).toHaveBeenCalledOnce();
    await act(async () =>
      vi.waitFor(() =>
        expect(pages.rollback).toHaveBeenCalledWith({
          id: pageId,
          parentId: "parent",
        }),
      ),
    );
    expect(pageReferences(editor)).toEqual([]);
  });
});
