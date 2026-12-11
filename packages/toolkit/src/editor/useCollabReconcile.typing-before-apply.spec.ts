// @vitest-environment happy-dom

import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { useEditor, type Editor } from "@tiptap/react";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createRichMarkdownExtensions } from "./RichMarkdownEditor.js";
import { applyDocSurgically } from "./surgical-apply.js";
import { useCollabReconcile } from "./useCollabReconcile.js";

const EMPTY_BLOCK = "<empty-block/>";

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
  container.remove();
});

function blockMarkdown(editor: Editor): string {
  const { doc } = editor.state;
  return Array.from(
    { length: doc.childCount },
    (_, index) => doc.child(index).textContent || EMPTY_BLOCK,
  ).join("\n");
}

function blockDoc(editor: Editor, text: string): ProseMirrorNode {
  const { schema } = editor;
  return schema.node(
    "doc",
    null,
    text
      .split("\n")
      .map((line) =>
        schema.node(
          "paragraph",
          null,
          line && line !== EMPTY_BLOCK ? [schema.text(line)] : [],
        ),
      ),
  );
}

interface HarnessProps {
  value: string;
  contentUpdatedAt: string;
}

function makeHarness() {
  const captured: { editor: Editor | null; setContentCalls: number } = {
    editor: null,
    setContentCalls: 0,
  };

  function Harness({ value, contentUpdatedAt }: HarnessProps) {
    const guardsRef = React.useRef<ReturnType<
      typeof useCollabReconcile
    > | null>(null);

    const editor = useEditor({
      extensions: createRichMarkdownExtensions({ dialect: "gfm" }),
      content: value,
      onUpdate: ({ editor, transaction }) => {
        const guards = guardsRef.current;
        if (!guards || guards.shouldIgnoreUpdate(transaction)) return;
        guards.registerEmitted(blockMarkdown(editor));
      },
    });
    captured.editor = editor;

    const guards = useCollabReconcile({
      editor,
      value,
      contentUpdatedAt,
      editable: true,
      isEditorFocused: () => false,
      getMarkdown: blockMarkdown,
      parseValue: blockDoc,
      setContent: (ed, v) => {
        captured.setContentCalls += 1;
        ed.commands.setContent(blockDoc(ed, v).toJSON(), {
          emitUpdate: false,
        });
      },
    });
    guardsRef.current = guards;

    return React.createElement("div", null);
  }

  return { captured, Harness };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    // fixed-sleep-ok: the hook applies a planned value on a zero-delay timer
    await new Promise((resolve) => setTimeout(resolve, 0));
    await Promise.resolve();
  });
}

describe("useCollabReconcile with a value the editor already shows", () => {
  it("keeps what is typed right after the host hands over text the editor already shows with a trailing empty block", async () => {
    const { captured, Harness } = makeHarness();
    const savedAt = "2026-12-01T00:00:00.000Z";
    act(() => {
      root.render(
        React.createElement(Harness, {
          value: "Saved",
          contentUpdatedAt: savedAt,
        }),
      );
    });
    await flush();
    const editor = captured.editor;
    if (!editor) throw new Error("The editor never mounted");

    act(() => {
      applyDocSurgically(editor, blockDoc(editor, `Hello!\n${EMPTY_BLOCK}`));
    });
    expect(blockMarkdown(editor)).toBe(`Hello!\n${EMPTY_BLOCK}`);

    act(() => {
      root.render(
        React.createElement(Harness, {
          value: "Hello!",
          contentUpdatedAt: savedAt,
        }),
      );
    });
    act(() => {
      editor.commands.insertContentAt(1 + "Hello".length, " world");
    });
    await flush();

    expect(blockMarkdown(editor)).toBe(`Hello world!\n${EMPTY_BLOCK}`);
    expect(captured.setContentCalls).toBe(0);
  });
});
