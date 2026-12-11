import { buildCodeLayerProjection } from "@shared/code-layer";
import { describe, expect, it, vi } from "vitest";

import { runRedo } from "@/pages/design-editor/commands/redo";
import { runUndo } from "@/pages/design-editor/commands/undo";

const CONTENT_WITH_BOX_A = `<!doctype html><html><body>
<div data-agent-native-node-id="box-a" style="position:absolute;left:10px;top:10px;width:20px;height:20px"></div>
</body></html>`;
const CONTENT_WITHOUT_BOX_A = `<!doctype html><html><body></body></html>`;

function boxANodeId(): string {
  const node = buildCodeLayerProjection(CONTENT_WITH_BOX_A, {
    source: { kind: "design-file", fileId: "file-1" },
  }).nodes.find(
    (candidate) =>
      candidate.dataAttributes["data-agent-native-node-id"] === "box-a",
  );
  if (!node) throw new Error("fixture node not found");
  return node.id;
}

function overviewArgs(overrides: Record<string, unknown> = {}) {
  return {
    activeEditorDragRef: { current: false },
    activeFile: { id: "file-1" },
    applyFileContentUpdate: vi.fn((fileId: string, content: string) => ({
      status: "accepted" as const,
      content,
      nodeIdMap: new Map(),
    })),
    applyLocalContentUpdate: vi.fn((content: string) => ({
      status: "accepted" as const,
      content,
      nodeIdMap: new Map(),
    })),
    canEditDesign: true,
    captureCurrentSelection: () => ({
      overviewSelectedScreenIds: [],
      selectedLayerIds: [],
      activeFileId: null,
    }),
    clipboardPasteRedoStackRef: { current: [] },
    clipboardPasteUndoStackRef: { current: [] },
    contentRedoSelectionStackRef: { current: [] },
    contentRedoStackRef: { current: [] },
    contentHistorySelectionAfterRef: { current: new WeakMap() },
    contentUndoSelectionStackRef: { current: [] },
    contentUndoStackRef: { current: [] },
    designDataJsonRef: { current: {} },
    fileDeletionRedoStackRef: { current: [] },
    fileDeletionUndoStackRef: { current: [] },
    fileHistoryMutationPendingRef: { current: false },
    files: [{ id: "file-1" }],
    geometryRedoStackRef: { current: [] },
    geometryUndoStackRef: { current: [] },
    getFreshActiveContent: () => CONTENT_WITHOUT_BOX_A,
    getScreenContent: () => "",
    historyOrderRef: { current: [] },
    id: "design-1",
    isSynced: true,
    lastLocalContentRef: { current: null },
    latestClipboardMutationContentRef: { current: new Map() },
    liveFrameGeometryRef: { current: {} },
    liveScreenSnapshotsById: {},
    localContentRedoStackRef: { current: [] },
    localContentUndoStackRef: { current: [] },
    markPendingLocalFileContent: vi.fn(),
    pendingLiveNonStyleEditsRef: { current: [] },
    pendingLiveNonStyleRedoStackRef: { current: [] },
    pendingLiveNonStyleUndoStackRef: { current: [] },
    pendingLocalFileContentsRef: { current: new Map() },
    pendingVisualStyleEditsRef: { current: [] },
    pendingVisualStyleRedoStackRef: { current: [] },
    pendingVisualStyleUndoStackRef: { current: [] },
    queryClient: { invalidateQueries: vi.fn(), setQueryData: vi.fn() },
    queueFileContentSave: vi.fn(),
    redoOrderRef: { current: [] },
    replacePreviewContent: vi.fn(() => "applied"),
    requestPendingLiveNonStyleRevert: vi.fn(),
    requestPendingVisualStyleRevert: vi.fn(),
    restoreSelectionSnapshot: vi.fn(),
    setActiveFileId: vi.fn(),
    setContentRenderRevision: vi.fn(),
    setHoveredElement: vi.fn(),
    setOverviewSelectedScreenIds: vi.fn(),
    setPendingLiveNonStyleEdits: vi.fn(),
    setPendingVisualStyleEdits: vi.fn(),
    setSelectedElement: vi.fn(),
    setSelectedLayerIdsState: vi.fn(),
    suppressContentHistoryRef: { current: false },
    syncLiveScreenSnapshotPreview: vi.fn(),
    syncUndoRedoState: vi.fn(),
    t: (key: string) => key,
    undoManagerRef: { current: null },
    updateLiveScreenSnapshotContent: vi.fn(),
    viewModeRef: { current: "overview" as const },
    writeFrameGeometrySnapshot: vi.fn(),
    ydoc: null,
    ...overrides,
  } as unknown as Parameters<typeof runUndo>[0];
}

describe("runUndo — overview content-undo restores an ElementInfo, not just the layer id", () => {
  it("derives selectedElement from the restored content + captured layer id", () => {
    const nodeId = boxANodeId();
    const setSelectedElement = vi.fn();
    const setSelectedLayerIdsState = vi.fn();

    runUndo(
      overviewArgs({
        historyOrderRef: { current: ["file-content"] },
        contentUndoStackRef: {
          current: [
            {
              fileId: "file-1",
              before: CONTENT_WITH_BOX_A,
              after: CONTENT_WITHOUT_BOX_A,
            },
          ],
        },
        contentUndoSelectionStackRef: {
          current: [
            {
              overviewSelectedScreenIds: [],
              selectedLayerIds: [nodeId],
              activeFileId: "file-1",
            },
          ],
        },
        setSelectedElement,
        setSelectedLayerIdsState,
      }),
    );

    const directRestoreCall = setSelectedElement.mock.calls.find(
      ([arg]) => typeof arg !== "function",
    );
    expect(directRestoreCall).toBeDefined();
    const restored = directRestoreCall![0];
    expect(restored).toMatchObject({
      sourceLayerIdentity: { screenId: "file-1", nodeId },
    });
  });

  it("does not touch selectedElement when nothing was selected for the entry", () => {
    const setSelectedElement = vi.fn();

    runUndo(
      overviewArgs({
        historyOrderRef: { current: ["file-content"] },
        contentUndoStackRef: {
          current: [
            {
              fileId: "file-1",
              before: CONTENT_WITH_BOX_A,
              after: CONTENT_WITHOUT_BOX_A,
            },
          ],
        },
        contentUndoSelectionStackRef: { current: [undefined] },
        setSelectedElement,
      }),
    );

    expect(
      setSelectedElement.mock.calls.every(([arg]) => typeof arg === "function"),
    ).toBe(true);
  });
});

describe("runUndo — the selection a content redo restores", () => {
  function undoDelete(
    overrides: (
      entry: object,
      afterMap: WeakMap<object, unknown>,
    ) => Record<string, unknown>,
  ) {
    const contentRedoStackRef = { current: [] as object[] };
    const contentHistorySelectionAfterRef = {
      current: new WeakMap<object, unknown>(),
    };
    const entry = {
      fileId: "file-1",
      before: CONTENT_WITH_BOX_A,
      after: CONTENT_WITHOUT_BOX_A,
    };
    runUndo(
      overviewArgs({
        historyOrderRef: { current: ["file-content"] },
        contentUndoStackRef: { current: [entry] },
        contentUndoSelectionStackRef: {
          current: [
            {
              overviewSelectedScreenIds: [],
              selectedLayerIds: [boxANodeId()],
              activeFileId: "file-1",
            },
          ],
        },
        contentRedoStackRef,
        contentHistorySelectionAfterRef,
        ...overrides(entry, contentHistorySelectionAfterRef.current),
      }),
    );
    expect(contentRedoStackRef.current).toHaveLength(1);
    return contentHistorySelectionAfterRef.current.get(
      contentRedoStackRef.current[0]!,
    );
  }

  it("is the selection live at undo time when the edit stamped none", () => {
    const live = {
      overviewSelectedScreenIds: [],
      selectedLayerIds: ["html:after-edit"],
      activeFileId: "file-1",
    };

    expect(undoDelete(() => ({ captureCurrentSelection: () => live }))).toBe(
      live,
    );
  });

  it("is the selection the edit stamped when it stamped one", () => {
    const stamped = {
      overviewSelectedScreenIds: [],
      selectedLayerIds: ["html:stamped"],
      activeFileId: "file-1",
    };
    const captureCurrentSelection = vi.fn();

    expect(
      undoDelete((entry, afterMap) => {
        afterMap.set(entry, stamped);
        return { captureCurrentSelection };
      }),
    ).toBe(stamped);
    expect(captureCurrentSelection).not.toHaveBeenCalled();
  });
});

describe("overview history order after a concurrent geometry edit", () => {
  it.each([
    { direction: "undo", hasOrder: true },
    { direction: "redo", hasOrder: true },
    { direction: "undo", hasOrder: false },
    { direction: "redo", hasOrder: false },
  ] as const)(
    "$direction skips stale geometry and replays the next edit (order tracked: $hasOrder)",
    ({ direction, hasOrder }) => {
      const earlierGeometry = {
        before: { "screen-a": { x: 0, y: 0, width: 100, height: 100 } },
        after: { "screen-a": { x: 10, y: 0, width: 100, height: 100 } },
      };
      const staleMoves = [
        {
          before: { "screen-b": { x: 20, y: 0, width: 100, height: 100 } },
          after: { "screen-b": { x: 30, y: 0, width: 100, height: 100 } },
        },
        {
          before: { "screen-b": { x: 30, y: 0, width: 100, height: 100 } },
          after: { "screen-b": { x: 40, y: 0, width: 100, height: 100 } },
        },
      ];
      const contentChange = {
        fileId: "file-1",
        before: CONTENT_WITH_BOX_A,
        after: CONTENT_WITHOUT_BOX_A,
      };
      const undoing = direction === "undo";
      const currentSide = undoing ? "after" : "before";
      const targetSide = undoing ? "before" : "after";
      const concurrentFrame = { x: 50, y: 0, width: 100, height: 100 };
      const canvasFrames = {
        ...earlierGeometry[currentSide],
        "screen-b": concurrentFrame,
      };
      const applyLocalContentUpdate = vi.fn((content: string) => ({
        status: "accepted" as const,
        content,
        nodeIdMap: new Map(),
      }));
      const writeFrameGeometrySnapshot = vi.fn();
      const order = {
        current: hasOrder
          ? ["geometry", "file-content", "geometry", "geometry"]
          : [],
      };
      const geometry = {
        current: [
          earlierGeometry,
          ...(undoing ? staleMoves : [...staleMoves].reverse()),
        ],
      };
      const content = { current: hasOrder ? [contentChange] : [] };
      const args = overviewArgs({
        ...(undoing
          ? {
              historyOrderRef: order,
              geometryUndoStackRef: geometry,
              contentUndoStackRef: content,
            }
          : {
              redoOrderRef: order,
              geometryRedoStackRef: geometry,
              contentRedoStackRef: content,
            }),
        designDataJsonRef: { current: { canvasFrames } },
        liveFrameGeometryRef: { current: canvasFrames },
        getFreshActiveContent: () => contentChange[currentSide],
        applyLocalContentUpdate,
        writeFrameGeometrySnapshot,
      });
      const replay = () => {
        if (undoing) runUndo(args);
        else runRedo(args as unknown as Parameters<typeof runRedo>[0]);
      };

      replay();
      const contentCall = [contentChange[targetSide], expect.anything()];
      expect(applyLocalContentUpdate.mock.calls).toEqual(
        hasOrder ? [contentCall] : [],
      );
      expect(writeFrameGeometrySnapshot).toHaveBeenCalledTimes(
        hasOrder ? 0 : 1,
      );

      if (hasOrder) replay();
      expect(writeFrameGeometrySnapshot).toHaveBeenCalledExactlyOnceWith(
        { ...earlierGeometry[targetSide], "screen-b": concurrentFrame },
        expect.anything(),
      );
    },
  );
});

describe("runUndo — screen history entries", () => {
  const olderEdit = {
    fileId: "file-1",
    before: CONTENT_WITH_BOX_A,
    after: CONTENT_WITHOUT_BOX_A,
  };

  it("drops a screen deletion a version restore already reversed and undoes the edit before it", () => {
    const createFileMutation = { mutateAsync: vi.fn() };
    const args = overviewArgs({
      createFileMutation,
      files: [
        { id: "file-1" },
        { id: "restored", updatedAt: "2026-11-30T00:00:02.000Z" },
      ],
      historyOrderRef: { current: ["file-content", "file-deleted"] },
      contentUndoStackRef: { current: [olderEdit] },
      contentUndoSelectionStackRef: { current: [undefined] },
      fileDeletionUndoStackRef: {
        current: [
          {
            files: [{ id: "restored", updatedAt: "2026-11-30T00:00:01.000Z" }],
          },
        ],
      },
    });

    runUndo(args);

    expect(createFileMutation.mutateAsync).not.toHaveBeenCalled();
    expect(args.fileDeletionUndoStackRef.current).toEqual([]);
    expect(args.contentUndoStackRef.current).toEqual([]);
  });

  it("removes a renamed new screen and keeps the edits waiting to be redone", () => {
    const performDeleteFiles = vi.fn();
    const renamed = { id: "file-2", filename: "pricing.html" };
    const args = overviewArgs({
      performDeleteFiles,
      files: [{ id: "file-1", filename: "index.html" }, renamed],
      historyOrderRef: { current: ["file-content", "file-created"] },
      contentUndoStackRef: { current: [olderEdit] },
      contentUndoSelectionStackRef: { current: [undefined] },
      fileCreationUndoStackRef: {
        current: [
          {
            filename: "screen-2.html",
            content: "<main></main>",
            fileType: "html",
            createdFileId: "file-2",
          },
        ],
      },
      fileCreationRedoStackRef: { current: [] },
    });

    runUndo(args);

    expect(performDeleteFiles).toHaveBeenCalledWith(
      [renamed],
      expect.objectContaining({ preserveHistory: true }),
    );
    expect(args.fileCreationRedoStackRef.current).toEqual([
      expect.objectContaining({ filename: "pricing.html" }),
    ]);
    expect(args.contentUndoStackRef.current).toEqual([olderEdit]);
  });
});
