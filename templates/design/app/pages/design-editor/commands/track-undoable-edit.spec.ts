import { expect, it, vi } from "vitest";

import type { UndoRedoOrderKind } from "@/pages/design-editor/editor-state";

import { runTrackUndoableEdit } from "./track-undoable-edit";

function tracker(order: UndoRedoOrderKind[] = ["geometry"]) {
  const historyOrderRef = { current: order };
  const stopCapturing = vi.fn();
  const undoManagerRef = {
    current: { stopCapturing } as unknown as import("yjs").UndoManager,
  };
  const undo = vi.fn();
  return { historyOrderRef, undoManagerRef, undo, stopCapturing };
}

it("undoes the edit while it is still the newest history entry", () => {
  const args = tracker();
  const edit = runTrackUndoableEdit(args, () => {
    args.historyOrderRef.current = [...args.historyOrderRef.current, "content"];
  });
  expect(args.stopCapturing).toHaveBeenCalledTimes(2);
  expect(edit?.undo()).toBe(true);
  expect(args.undo).toHaveBeenCalledTimes(1);
});

it("only closes once a newer edit landed", () => {
  const args = tracker();
  const edit = runTrackUndoableEdit(args, () => {
    args.historyOrderRef.current = [...args.historyOrderRef.current, "content"];
  });
  args.historyOrderRef.current = [...args.historyOrderRef.current, "content"];
  expect(edit?.undo()).toBe(false);
  expect(args.undo).not.toHaveBeenCalled();
});

it("undoes every entry the edit added, and none when it added nothing", () => {
  const args = tracker(["content"]);
  const edit = runTrackUndoableEdit(args, () => {
    args.historyOrderRef.current = ["content", "content", "file-content"];
  });
  expect(edit?.undo()).toBe(true);
  expect(args.undo).toHaveBeenCalledTimes(2);
  expect(runTrackUndoableEdit(args, () => {})).toBeNull();
});
