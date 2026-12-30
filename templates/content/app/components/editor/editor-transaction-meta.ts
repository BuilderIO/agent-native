import type { Editor } from "@tiptap/core";
import {
  closeHistory,
  isHistoryTransaction,
  redoDepth,
  undoDepth,
} from "@tiptap/pm/history";
import type { NodeViewProps } from "@tiptap/react";
import { yUndoPluginKey } from "@tiptap/y-tiptap";

import { LOCAL_FILE_USER_EDIT_META } from "./extensions/LocalMdxComponentNode";
import { suggestionDecisionHoldsHistory } from "./extensions/SuggestionHighlight";

// Marks a change to the document that isn't an edit to the page, so it isn't
// saved: the editor repairing a document it has just loaded, such as table
// headers, or a block storing interface state on its node, such as whether a
// video's source panel is open.
export const EDITOR_NON_EDIT_META = "contentEditorNonEdit";

// A block's menu, not the editor, holds focus when it deletes the block, and a
// delete that leaves the page empty saves only when marked as the user's.
export function deleteNodeFromMenu({
  editor,
  getPos,
  node,
}: Pick<NodeViewProps, "editor" | "getPos" | "node">) {
  const from = typeof getPos === "function" ? getPos() : undefined;
  if (typeof from !== "number") return;
  editor
    .chain()
    .command(({ tr }) => {
      tr.setMeta(LOCAL_FILE_USER_EDIT_META, true);
      return true;
    })
    .deleteRange({ from, to: from + node.nodeSize })
    .run();
}

export function isActiveSlashCommandDraft(editor: Editor): boolean {
  const { state } = editor;
  if (!state.selection.empty) return false;
  const { from, $from } = state.selection;
  if (!$from.parent.isTextblock) return false;

  const blockStart = $from.start();
  const textBefore = state.doc.textBetween(blockStart, from, "\n");
  return /^\s*\/[a-zA-Z0-9]*$/.test(textBefore);
}

// Undo can empty the page, so its changes are marked as the user's. A field
// inside a block, such as a Toggle's summary, keeps focus when it undoes, so
// the editor doesn't take focus or scroll to its selection. A slash command
// being typed is skipped as one step only in the body: the body's selection
// says nothing about an edit made in a field.
export function editorUndoMarker(editor: Editor): unknown {
  closeEditorHistory(editor);
  return currentEditorUndoMarker(editor);
}

function closeEditorHistory(editor: Editor) {
  const manager = yUndoPluginKey.getState(editor.state)?.undoManager;
  if (manager) manager.stopCapturing();
  else editor.view.dispatch(closeHistory(editor.state.tr));
}

export function currentEditorUndoMarker(editor: Editor): unknown {
  const manager = yUndoPluginKey.getState(editor.state)?.undoManager;
  if (manager) return manager.undoStack[manager.undoStack.length - 1] ?? null;
  return undoDepth(editor.state);
}

interface HistoryEdits {
  id: number;
  edits: number;
}

const historyEdits = new WeakMap<object, HistoryEdits>();
let lastHistoryId = 0;

function watchHistoryEdits(editor: Editor): HistoryEdits {
  const manager = yUndoPluginKey.getState(editor.state)?.undoManager;
  const source: object = manager ?? editor;
  const known = historyEdits.get(source);
  if (known) return known;
  lastHistoryId += 1;
  const watched = { id: lastHistoryId, edits: 0 };
  historyEdits.set(source, watched);
  const countEdit = () => {
    watched.edits += 1;
  };
  if (manager) {
    manager.on("stack-item-added", ({ type }: { type: "undo" | "redo" }) => {
      if (type === "undo" && !manager.redoing) countEdit();
    });
    manager.on("stack-item-updated", countEdit);
    manager.on("stack-cleared", countEdit);
  } else
    editor.on("transaction", ({ transaction }) => {
      if (
        transaction.docChanged &&
        transaction.getMeta("addToHistory") !== false &&
        !isHistoryTransaction(transaction)
      )
        countEdit();
    });
  return watched;
}

export function editorHistoryPosition(editor: Editor): string {
  closeEditorHistory(editor);
  return currentEditorHistoryPosition(editor);
}

export function currentEditorHistoryPosition(editor: Editor): string {
  const { id, edits } = watchHistoryEdits(editor);
  const manager = yUndoPluginKey.getState(editor.state)?.undoManager;
  const undo = manager ? manager.undoStack.length : undoDepth(editor.state);
  const redo = manager ? manager.redoStack.length : redoDepth(editor.state);
  return `${id}:${edits}:${undo}:${redo}`;
}

export function runPersistableHistoryCommand(
  editor: Editor,
  command: "undo" | "redo",
  { focusEditor = true }: { focusEditor?: boolean } = {},
): boolean {
  if (suggestionDecisionHoldsHistory(editor.state)) return false;
  let applied = false;
  for (let index = 0; index < 20; index += 1) {
    const chain = editor.chain();
    const changed = (focusEditor ? chain.focus() : chain)
      .command(({ tr }) => {
        tr.setMeta(LOCAL_FILE_USER_EDIT_META, true);
        return true;
      })
      [command]()
      .run();
    applied ||= changed;
    if (!changed || !focusEditor || !isActiveSlashCommandDraft(editor)) break;
  }
  return applied;
}
