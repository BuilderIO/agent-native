import type { RefObject } from "react";
import type * as Y from "yjs";

import type { UndoableEdit } from "@/components/design/edit-panel/style-change-types";
import { flushCommitsAfterPaint } from "@/pages/design-editor/commit-after-paint";
import type { UndoRedoOrderKind } from "@/pages/design-editor/editor-state";

export interface TrackUndoableEditArgs {
  historyOrderRef: RefObject<UndoRedoOrderKind[]>;
  undoManagerRef: RefObject<Y.UndoManager | null>;
  undo: () => void;
}

function addedEntries(
  before: readonly UndoRedoOrderKind[],
  after: readonly UndoRedoOrderKind[],
): number {
  for (let added = 1; added <= after.length; added += 1) {
    const kept = after.slice(0, after.length - added);
    const tail = before.slice(before.length - kept.length);
    if (
      kept.length <= before.length &&
      kept.every((entry, index) => entry === tail[index])
    ) {
      return added;
    }
  }
  return after.length;
}

/**
 * Runs `edit`, landing its deferred commits, and returns how to undo exactly
 * the history it added; null when it added none.
 */
export function runTrackUndoableEdit(
  { historyOrderRef, undoManagerRef, undo }: TrackUndoableEditArgs,
  edit: () => void,
): UndoableEdit | null {
  flushCommitsAfterPaint();
  undoManagerRef.current?.stopCapturing();
  const before = [...historyOrderRef.current];
  const beforeOrder = historyOrderRef.current;
  edit();
  flushCommitsAfterPaint();
  undoManagerRef.current?.stopCapturing();
  const afterOrder = historyOrderRef.current;
  const after = [...afterOrder];
  if (
    afterOrder === beforeOrder &&
    after.length === before.length &&
    after.every((entry, index) => entry === before[index])
  ) {
    return null;
  }
  const added = addedEntries(before, after);
  return {
    undo: () => {
      const current = historyOrderRef.current;
      if (
        current !== afterOrder ||
        current.length !== after.length ||
        current.some((entry, index) => entry !== after[index])
      ) {
        return false;
      }
      for (let step = 0; step < added; step += 1) undo();
      return true;
    },
  };
}
