// @vitest-environment happy-dom
import { nfmToDoc } from "@shared/nfm";
import { Editor } from "@tiptap/core";
import { prosemirrorToYDoc } from "@tiptap/y-tiptap";
import { afterEach, describe, expect, it } from "vitest";
import * as Y from "yjs";

import {
  currentEditorHistoryPosition,
  editorHistoryPosition,
  runPersistableHistoryCommand,
} from "./editor-transaction-meta";
import { createVisualEditorExtensions } from "./VisualEditor";

const editors: Editor[] = [];

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

function plainEditor() {
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: createVisualEditorExtensions(),
    content: nfmToDoc("Saved body"),
  });
  editors.push(editor);
  return editor;
}

function collaborativeEditor() {
  const seed = new Editor({
    extensions: createVisualEditorExtensions(),
    content: nfmToDoc("Saved body"),
  });
  const ydoc = new Y.Doc();
  Y.applyUpdate(
    ydoc,
    Y.encodeStateAsUpdate(prosemirrorToYDoc(seed.state.doc, "default")),
  );
  seed.destroy();
  const editor = new Editor({
    element: document.createElement("div"),
    extensions: createVisualEditorExtensions({ ydoc }),
    content: { type: "doc", content: [{ type: "paragraph" }] },
  });
  editors.push(editor);
  return editor;
}

function type(editor: Editor, text: string) {
  const end = editor.state.doc.content.size - 1;
  editor.view.dispatch(editor.state.tr.insertText(text, end, end));
}

function step(editor: Editor, text: string) {
  type(editor, text);
  editorHistoryPosition(editor);
}

const undo = (editor: Editor) =>
  runPersistableHistoryCommand(editor, "undo", { focusEditor: false });
const redo = (editor: Editor) =>
  runPersistableHistoryCommand(editor, "redo", { focusEditor: false });

describe.each([
  ["plain", plainEditor],
  ["collaborative", collaborativeEditor],
])("a %s editor's history position", (_kind, open) => {
  it("comes back after an earlier edit is undone and redone", () => {
    const editor = open();
    step(editor, " first");
    step(editor, " second");
    const atUndo = editorHistoryPosition(editor);

    expect(undo(editor)).toBe(true);
    expect(currentEditorHistoryPosition(editor)).not.toBe(atUndo);
    expect(redo(editor)).toBe(true);

    expect(editor.getText()).toBe("Saved body first second");
    expect(currentEditorHistoryPosition(editor)).toBe(atUndo);
  });

  it("never comes back once a new edit replaces what could be redone", () => {
    const editor = open();
    step(editor, " first");
    const atUndo = editorHistoryPosition(editor);

    undo(editor);
    step(editor, " other");
    expect(currentEditorHistoryPosition(editor)).not.toBe(atUndo);
    undo(editor);
    expect(currentEditorHistoryPosition(editor)).not.toBe(atUndo);
    redo(editor);
    expect(currentEditorHistoryPosition(editor)).not.toBe(atUndo);
  });

  it("moves on with typing joined to the last step", () => {
    const editor = open();
    step(editor, " first");
    const atUndo = editorHistoryPosition(editor);

    type(editor, " a");
    const typed = currentEditorHistoryPosition(editor);
    type(editor, "b");

    expect(typed).not.toBe(atUndo);
    expect(currentEditorHistoryPosition(editor)).not.toBe(typed);
  });

  it("differs between two editors in the same state", () => {
    expect(editorHistoryPosition(open())).not.toBe(
      editorHistoryPosition(open()),
    );
  });
});
