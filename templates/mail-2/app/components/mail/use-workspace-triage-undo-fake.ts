import { expect, type Mock } from "vitest";

import type { WorkspaceArchiveUndo } from "./use-workspace-bulk-actions";

type UndoUpdate =
  | WorkspaceArchiveUndo
  | null
  | ((current: WorkspaceArchiveUndo | null) => WorkspaceArchiveUndo | null);

export function statefulArchiveUndo(record: Mock) {
  let current: WorkspaceArchiveUndo | null = null;
  return (next: UndoUpdate) => {
    current = typeof next === "function" ? next(current) : next;
    record(current);
  };
}

export function expectOfferThenRetract(record: Mock, mutationId: string) {
  expect(record.mock.calls).toEqual([
    [null],
    [expect.objectContaining({ mutationIds: [mutationId] })],
    [null],
  ]);
}
