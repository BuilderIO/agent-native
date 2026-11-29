import * as Y from "yjs";

export class ContentUndoManager extends Y.UndoManager {
  override clear(clearUndoStack = true, clearRedoStack = true) {
    const undo = this.undoStack;
    const redo = this.redoStack;
    super.clear(clearUndoStack, clearRedoStack);

    if (!this.doc.gc) return;
    if (
      (!clearUndoStack || !undo.length) &&
      (!clearRedoStack || !redo.length)
    ) {
      return;
    }
    const discarded = [
      ...(clearUndoStack ? undo : []),
      ...(clearRedoStack ? redo : []),
    ];
    const deletions = Y.mergeDeleteSets(
      discarded.map((item) => item.deletions),
    );
    const doc = this.doc;
    queueMicrotask(() => {
      if (doc.gc && !doc.isDestroyed)
        Y.tryGc(deletions, doc.store, doc.gcFilter);
    });
  }
}
