import { describe, expect, it } from "vitest";

import { removeUndoRedoOrderKind } from "./editor-state";
import {
  applyGeometryHistoryDiff,
  contentHistoryScopeForViewMode,
  geometryHistoryEntryTouchesFrameIds,
  getAvailableContentHistoryChanges,
  getContentHistoryChanges,
  mergeLocalContentHistoryFallback,
  pruneGeometryHistoryEntryForDeletedFiles,
} from "./history";

describe("DesignEditor undo order helpers", () => {
  it("removes stale active content entries without disturbing file content or geometry entries", () => {
    expect(
      removeUndoRedoOrderKind(
        ["content", "geometry", "file-content", "content", "geometry"],
        "content",
      ),
    ).toEqual(["geometry", "file-content", "geometry"]);
  });

  it("keeps grouped file-content history changes together", () => {
    expect(
      getContentHistoryChanges({
        changes: [
          { fileId: "screen-a", before: "<a>old</a>", after: "<a>new</a>" },
          { fileId: "screen-b", before: "<b>old</b>", after: "<b>new</b>" },
        ],
      }),
    ).toEqual([
      { fileId: "screen-a", before: "<a>old</a>", after: "<a>new</a>" },
      { fileId: "screen-b", before: "<b>old</b>", after: "<b>new</b>" },
    ]);
  });

  it("skips deleted files in grouped file-content history entries", () => {
    expect(
      getAvailableContentHistoryChanges(
        {
          changes: [
            { fileId: "screen-a", before: "<a>old</a>", after: "<a>new</a>" },
            {
              fileId: "deleted-screen",
              before: "<b>old</b>",
              after: "<b>new</b>",
            },
          ],
        },
        ["screen-a"],
        null,
      ),
    ).toEqual([
      { fileId: "screen-a", before: "<a>old</a>", after: "<a>new</a>" },
    ]);
  });

  it("does not treat a stale active file id as available after deletion", () => {
    expect(
      getAvailableContentHistoryChanges(
        { fileId: "deleted-screen", before: "<b>old</b>", after: "<b>new</b>" },
        ["screen-a"],
        "deleted-screen",
      ),
    ).toEqual([]);
  });
});

describe("U2: geometry history pruning on screen deletion", () => {
  it("keeps a grouped geometry entry when it touches an unrelated frame", () => {
    const entry = {
      before: { "screen-a": { x: 0, y: 0 }, "screen-b": { x: 10, y: 10 } },
      after: { "screen-a": { x: 5, y: 5 }, "screen-b": { x: 10, y: 10 } },
    };
    expect(
      geometryHistoryEntryTouchesFrameIds(entry, new Set(["screen-a"])),
    ).toBe(true);
    const pruned = pruneGeometryHistoryEntryForDeletedFiles(
      entry,
      new Set(["screen-b"]),
    );
    expect(pruned).toEqual({
      before: { "screen-a": { x: 0, y: 0 } },
      after: { "screen-a": { x: 5, y: 5 } },
    });
  });

  it("drops the entry once every remaining frame key is unchanged", () => {
    const entry = {
      before: { "screen-a": { x: 0, y: 0 } },
      after: { "screen-a": { x: 0, y: 0 } },
    };
    expect(
      pruneGeometryHistoryEntryForDeletedFiles(entry, new Set(["screen-b"])),
    ).toEqual(entry);
    expect(
      pruneGeometryHistoryEntryForDeletedFiles(entry, new Set(["screen-a"])),
    ).toBeNull();
  });

  it("returns the entry unchanged when it touches none of the deleted ids", () => {
    const entry = {
      before: { "screen-a": { x: 0, y: 0 } },
      after: { "screen-a": { x: 5, y: 5 } },
    };
    expect(
      pruneGeometryHistoryEntryForDeletedFiles(entry, new Set(["screen-z"])),
    ).toBe(entry);
  });

  it("preserves selectionBefore/selectionAfter through a prune that keeps the entry", () => {
    const entry = {
      before: { "screen-a": { x: 0, y: 0 }, "screen-b": { x: 10, y: 10 } },
      after: { "screen-a": { x: 5, y: 5 }, "screen-b": { x: 10, y: 10 } },
      selectionBefore: {
        overviewSelectedScreenIds: ["screen-a"],
        selectedLayerIds: [],
        activeFileId: "screen-a",
      },
      selectionAfter: {
        overviewSelectedScreenIds: ["screen-a"],
        selectedLayerIds: [],
        activeFileId: "screen-a",
      },
    };
    const pruned = pruneGeometryHistoryEntryForDeletedFiles(
      entry,
      new Set(["screen-b"]),
    );
    expect(pruned).toEqual({
      before: { "screen-a": { x: 0, y: 0 } },
      after: { "screen-a": { x: 5, y: 5 } },
      selectionBefore: entry.selectionBefore,
      selectionAfter: entry.selectionAfter,
    });
  });

  it("does not add selection keys to an entry that never carried them", () => {
    const entry = {
      before: { "screen-a": { x: 0, y: 0 }, "screen-b": { x: 10, y: 10 } },
      after: { "screen-a": { x: 5, y: 5 }, "screen-b": { x: 10, y: 10 } },
    };
    const pruned = pruneGeometryHistoryEntryForDeletedFiles(
      entry,
      new Set(["screen-b"]),
    );
    expect(pruned).not.toBeNull();
    expect(
      Object.prototype.hasOwnProperty.call(pruned, "selectionBefore"),
    ).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(pruned, "selectionAfter")).toBe(
      false,
    );
  });
});

describe("U11: geometry undo/redo merges a per-frame diff onto the live map", () => {
  it("undo preserves frames later created or moved by another edit", () => {
    const entry = {
      before: {
        "screen-a": { x: 0, y: 0 },
        "screen-c": { x: 100, y: 200 },
      },
      after: {
        "screen-a": { x: 100, y: 100 },
        "screen-c": { x: 100, y: 200 },
      },
    };
    const currentGeometry = {
      "screen-a": { x: 100, y: 100 },
      "screen-b": { x: 500, y: 500 },
      "screen-c": { x: 200, y: 200 },
    };
    expect(applyGeometryHistoryDiff(currentGeometry, entry, "undo")).toEqual({
      "screen-a": { x: 0, y: 0 },
      "screen-b": { x: 500, y: 500 },
      "screen-c": { x: 200, y: 200 },
    });
  });

  it("redo re-applies only the entry's own frames", () => {
    const entry = {
      before: {
        "screen-a": { x: 0, y: 0 },
        "screen-c": { x: 100, y: 200 },
      },
      after: {
        "screen-a": { x: 100, y: 100 },
        "screen-c": { x: 100, y: 200 },
      },
    };
    const currentGeometry = {
      "screen-a": { x: 0, y: 0 },
      "screen-b": { x: 500, y: 500 },
      "screen-c": { x: 200, y: 200 },
    };
    expect(applyGeometryHistoryDiff(currentGeometry, entry, "redo")).toEqual({
      "screen-a": { x: 100, y: 100 },
      "screen-b": { x: 500, y: 500 },
      "screen-c": { x: 200, y: 200 },
    });
  });

  it("removes a frame key on undo when the entry introduced it (frame created by the gesture)", () => {
    const entry = {
      before: {},
      after: { "screen-new": { x: 10, y: 10 } },
    };
    const currentGeometry = {
      "screen-new": { x: 10, y: 10 },
      "screen-other": { x: 1, y: 1 },
    };
    expect(applyGeometryHistoryDiff(currentGeometry, entry, "undo")).toEqual({
      "screen-other": { x: 1, y: 1 },
    });
  });
});

describe("external content checkpoint history scope", () => {
  it("uses shared content history in overview so an agent replacement is undoable", () => {
    expect(contentHistoryScopeForViewMode("overview")).toBe("global");
  });

  it("uses the active-file fallback in single-screen mode", () => {
    expect(contentHistoryScopeForViewMode("single")).toBe("local");
  });
});

describe("U3: local content history fallback mirror", () => {
  it("appends a new entry for a different file", () => {
    const stack = [{ fileId: "a", before: "1", after: "2" }];
    const next = mergeLocalContentHistoryFallback(stack, {
      fileId: "b",
      before: "x",
      after: "y",
    });
    expect(next).toEqual([
      { fileId: "a", before: "1", after: "2" },
      { fileId: "b", before: "x", after: "y" },
    ]);
  });

  it("coalesces a continuing edit to the same file into the last entry", () => {
    const stack = [{ fileId: "a", before: "1", after: "2" }];
    const next = mergeLocalContentHistoryFallback(stack, {
      fileId: "a",
      before: "2",
      after: "3",
    });
    expect(next).toEqual([{ fileId: "a", before: "1", after: "3" }]);
  });

  it("appends rather than merges when the edit does not continue from the last entry", () => {
    const stack = [{ fileId: "a", before: "1", after: "2" }];
    const next = mergeLocalContentHistoryFallback(stack, {
      fileId: "a",
      before: "9",
      after: "10",
    });
    expect(next).toEqual([
      { fileId: "a", before: "1", after: "2" },
      { fileId: "a", before: "9", after: "10" },
    ]);
  });

  it("drops a no-op change (before === after)", () => {
    const stack = [{ fileId: "a", before: "1", after: "2" }];
    expect(
      mergeLocalContentHistoryFallback(stack, {
        fileId: "a",
        before: "same",
        after: "same",
      }),
    ).toBe(stack);
  });

  it("does NOT coalesce a user-edit mirror across an agent checkpoint (isCheckpoint guard)", () => {
    const checkpoint = {
      fileId: "a",
      before: "",
      after: "<ai-design/>",
      isCheckpoint: true,
    };
    const stack = [checkpoint];
    const next = mergeLocalContentHistoryFallback(stack, {
      fileId: "a",
      before: "<ai-design/>",
      after: "<ai-design/><user-edit/>",
    });
    expect(next).toEqual([
      checkpoint,
      {
        fileId: "a",
        before: "<ai-design/>",
        after: "<ai-design/><user-edit/>",
      },
    ]);
  });

  it("does NOT coalesce an incoming agent checkpoint into a preceding user edit (reverse ordering)", () => {
    const userEdit = {
      fileId: "a",
      before: "<design/>",
      after: "<design/><user-edit/>",
    };
    const stack = [userEdit];
    const checkpoint = {
      fileId: "a",
      before: "<design/><user-edit/>",
      after: "<design/><user-edit/><ai-edit/>",
      isCheckpoint: true,
    };
    const next = mergeLocalContentHistoryFallback(stack, checkpoint);
    expect(next).toEqual([userEdit, checkpoint]);
    expect(next[next.length - 1]?.isCheckpoint).toBe(true);
  });
});
