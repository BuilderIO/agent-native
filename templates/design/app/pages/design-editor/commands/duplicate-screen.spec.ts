import { beforeEach, describe, expect, it, vi } from "vitest";

import { recordedToast as toast } from "@/test-support/sonner-shaped-toast";

const sourceRead = vi.hoisted(() => ({
  get: () => ({ files: [] as unknown[] }),
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction: async (_name: string, params: { fileId?: string }) => {
    const result = sourceRead.get();
    return params.fileId
      ? {
          files: result.files.filter(
            (file: unknown) =>
              typeof file === "object" &&
              file !== null &&
              "id" in file &&
              file.id === params.fileId,
          ),
        }
      : result;
  },
}));

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

import { getDuplicateScreenGeometry } from "@shared/duplicate-screen-geometry";

import type { FrameGeometry } from "@/components/design/multi-screen/types";

import {
  applyDesignDataOperations,
  type DesignDataOperation,
} from "../data-operations";
import {
  applyDuplicateStackHistoryChange,
  insertFileCreationHistoryEntry,
  type FileCreationHistoryEntry,
  remapFileCreationHistoryEntryIds,
} from "../history";
import {
  runDuplicateScreen,
  type DuplicateScreenArgs,
} from "./duplicate-screen";
import { runUndo } from "./undo";
import { runWriteFrameGeometrySnapshot } from "./write-frame-geometry-snapshot";

// Keep screen copies spaced consistently across the board.
const DESIGN_SCREEN_GAP = 56;

const ref = <T>(current: T) => ({ current });

function duplicateArgs(
  overrides: Partial<DuplicateScreenArgs> = {},
): DuplicateScreenArgs {
  const source = {
    id: "source",
    filename: "index.html",
    fileType: "html",
    content: "<main></main>",
    createdAt: "",
    updatedAt: "",
  };
  const args = {
    canEditDesign: true,
    widgetEmbed: false,
    createFileAsync: vi.fn().mockResolvedValue({ id: "copy" }),
    deleteFileAsync: vi.fn().mockResolvedValue({ deleted: true }),
    designDataJsonRef: {
      current: {
        canvasFrames: {
          source: { x: 0, y: 0, width: 640, height: 480 },
        },
      },
    },
    duplicateRecoveryRef: { current: new Map() },
    files: [source],
    focusCreatedScreen: vi.fn(),
    id: "design-1",
    liveFrameGeometryRef: {
      current: {
        source: { x: 0, y: 0, width: 640, height: 480 },
      },
    },
    optimisticallyInsertCreatedFile: vi.fn(),
    overviewScreens: [],
    pendingDuplicateGeometriesRef: { current: new Map() },
    pendingDuplicateFilenamesRef: { current: new Set() },
    duplicateInFlightRef: { current: new Set() },
    queryClient: {
      getQueryData: vi.fn().mockReturnValue(undefined),
      invalidateQueries: vi.fn(),
      setQueryData: vi.fn(),
    },
    recordFileCreationHistoryEntry: vi.fn(),
    t: (key: string) => key,
    updateDesignAsync: vi.fn().mockResolvedValue({}),
    writeFrameGeometrySnapshot: vi.fn(),
    ...overrides,
  } as DuplicateScreenArgs;
  sourceRead.get = () =>
    (args.queryClient.getQueryData([
      "action",
      "get-design",
      { id: args.id, includeFileContent: false },
    ]) as { files: unknown[] }) ?? { files: [] };
  return args;
}

function duplicateArgsWithOccupiedFrame(
  occupiedGeometry: {
    x: number;
    y: number;
    width: number;
    height: number;
    z?: number;
  },
  sourceGeometry: {
    x: number;
    y: number;
    width: number;
    height: number;
    z?: number;
  } = { x: 0, y: 0, width: 640, height: 480, z: 0 },
): DuplicateScreenArgs {
  return duplicateArgs({
    files: [
      {
        id: "source",
        filename: "index.html",
        fileType: "html",
        content: "<main></main>",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "occupied",
        filename: "occupied.html",
        fileType: "html",
        content: "<main>occupied</main>",
        createdAt: "",
        updatedAt: "",
      },
    ],
    overviewScreens: [{ id: "occupied" } as any],
    designDataJsonRef: {
      current: {
        canvasFrames: { source: sourceGeometry, occupied: occupiedGeometry },
      },
    },
    liveFrameGeometryRef: {
      current: { source: sourceGeometry, occupied: occupiedGeometry },
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getDuplicateScreenGeometry", () => {
  it("uses the first unoccupied slot to the right and leaves stacking to the command", () => {
    const source = { x: 200, y: 720, width: 320, height: 240, z: 4 };

    expect(getDuplicateScreenGeometry(source, [])).toMatchObject({
      x: source.x + source.width + DESIGN_SCREEN_GAP,
      y: 720,
      width: 320,
      height: 240,
    });
  });

  it("uses the next free slot instead of jumping past farther screens", () => {
    const source = { x: 200, y: 720, width: 320, height: 240, z: 4 };
    const firstSlotX = source.x + source.width + DESIGN_SCREEN_GAP;
    const occupied = [
      { x: firstSlotX, y: 720, width: 320, height: 240, z: 90 },
      { x: 1800, y: 720, width: 320, height: 240, z: 100 },
      { x: firstSlotX, y: 1200, width: 320, height: 240, z: 200 },
    ];

    expect(getDuplicateScreenGeometry(source, occupied)).toMatchObject({
      x: firstSlotX + source.width + DESIGN_SCREEN_GAP,
      y: 720,
      width: 320,
      height: 240,
    });
  });

  it("uses a moved source and skips occupied frames in the same row", () => {
    const source = { x: 1000, y: 240, width: 800, height: 600, z: 4 };
    const firstSlotX = source.x + source.width + DESIGN_SCREEN_GAP;
    const occupied = [
      { x: firstSlotX, y: 240, width: 800, height: 600, z: 5 },
      { x: 400, y: 1200, width: 800, height: 600, z: 9 },
    ];

    expect(getDuplicateScreenGeometry(source, occupied)).toMatchObject({
      x: firstSlotX + source.width + DESIGN_SCREEN_GAP,
      y: 240,
      width: 800,
      height: 600,
    });
  });
});

describe("runDuplicateScreen", () => {
  it("duplicates the freshest screen content instead of a stale file snapshot", async () => {
    const createFileAsync = vi.fn().mockResolvedValue({ id: "copy" });
    const args = duplicateArgs({
      files: [
        {
          id: "source",
          filename: "index.html",
          fileType: "html",
          content: '<main data-version="stale"><span>Old</span></main>',
          createdAt: "",
          updatedAt: "",
        },
      ],
      createFileAsync,
      getCurrentScreenContentForDuplicate: () =>
        '<main data-version="live"><span data-agent-native-node-id="live-link">Link</span></main>',
    });

    await runDuplicateScreen(args, "source");

    expect(createFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('data-version="live"'),
      }),
    );
    expect(createFileAsync.mock.calls[0]?.[0].content).not.toContain(
      'data-version="stale"',
    );
  });

  it("falls back to the selected file when current content is unavailable", async () => {
    const createFileAsync = vi.fn().mockResolvedValue({ id: "copy" });
    const args = duplicateArgs({
      files: [
        {
          id: "source",
          filename: "index.html",
          fileType: "html",
          content: '<main data-version="saved"><span>Saved</span></main>',
          createdAt: "",
          updatedAt: "",
        },
      ],
      createFileAsync,
      getCurrentScreenContentForDuplicate: () => undefined,
    });

    await runDuplicateScreen(args, "source");

    expect(createFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining('data-version="saved"'),
      }),
    );
  });

  it("copies existing connection metadata through the server-created duplicate", async () => {
    const args = duplicateArgs({
      designDataJsonRef: {
        current: {
          canvasFrames: {
            source: { x: 0, y: 0, width: 640, height: 480 },
          },
          screenMetadata: {
            source: {
              sourceType: "localhost",
              width: 640,
              height: 480,
              connectionId: "owner-connection",
            },
          },
          localhostScreens: {
            source: {
              url: "http://localhost:5173/library",
              connectionId: "owner-connection",
            },
          },
        },
      },
    });

    await runDuplicateScreen(args, "source");

    expect(args.createFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        designId: "design-1",
        duplicateSourceFileId: "source",
      }),
    );
    const updateInput = (args.updateDesignAsync as any).mock.calls[0]?.[0];
    expect(updateInput).not.toHaveProperty("duplicateSourceFileId");
    expect(updateInput.dataOperations).toEqual(
      expect.arrayContaining([
        {
          op: "set",
          path: ["screenMetadata", "copy", "sourceType"],
          value: "localhost",
        },
        {
          op: "set",
          path: ["localhostScreens", "copy", "url"],
          value: "http://localhost:5173/library",
        },
      ]),
    );
    expect(
      updateInput.dataOperations.some(
        (operation: { value?: unknown }) =>
          operation.value &&
          typeof operation.value === "object" &&
          "connectionId" in operation.value,
      ),
    ).toBe(false);
  });

  it("copies only widget-safe screen layout metadata", async () => {
    const args = duplicateArgs({
      widgetEmbed: true,
      designDataJsonRef: {
        current: {
          canvasFrames: {
            source: { x: 0, y: 0, width: 640, height: 480 },
          },
          screenMetadata: {
            source: {
              sourceType: "localhost",
              width: 640,
              height: 480,
              heightPinned: true,
              heightMode: "fixed",
              breakpointHeights: { "390": 820 },
              connectionId: "connection-1",
              bridgeUrl: "https://example.test/bridge",
            },
          },
          localhostScreens: {
            source: {
              width: 640,
              height: 480,
              connectionId: "connection-1",
              bridgeToken: "not-copied",
            },
          },
        },
      },
    });

    await runDuplicateScreen(args, "source");

    expect((args.createFileAsync as any).mock.calls[0]?.[0]).not.toHaveProperty(
      "duplicateSourceFileId",
    );
    const operations = (args.updateDesignAsync as any).mock.calls[0][0]
      .dataOperations as Array<{
      op: string;
      path: string[];
      value?: unknown;
    }>;
    expect(operations).toEqual(
      expect.arrayContaining([
        { op: "set", path: ["screenMetadata", "copy", "width"], value: 640 },
        { op: "set", path: ["screenMetadata", "copy", "height"], value: 480 },
        {
          op: "set",
          path: ["screenMetadata", "copy", "heightPinned"],
          value: true,
        },
        {
          op: "set",
          path: ["screenMetadata", "copy", "heightMode"],
          value: "fixed",
        },
        {
          op: "set",
          path: ["screenMetadata", "copy", "breakpointHeights"],
          value: { "390": 820 },
        },
      ]),
    );
    expect(
      operations.some((operation) => operation.path[0] === "localhostScreens"),
    ).toBe(false);
  });

  it.each([
    ["widget", "hubspot-email"],
    ["editor", "hubspot-email"],
    ["widget", "web"],
    ["editor", "web"],
  ])(
    "keeps a stored frame type on a %s duplicate (%s)",
    async (surface, frameType) => {
      const args = duplicateArgs({
        widgetEmbed: surface === "widget",
        designDataJsonRef: {
          current: {
            canvasFrames: {
              source: { x: 0, y: 0, width: 600, height: 800 },
            },
            screenMetadata: {
              source: { width: 600, height: 800, frameType },
            },
          },
        },
      });

      await runDuplicateScreen(args, "source");

      expect((args.createFileAsync as any).mock.calls[0]?.[0]).toMatchObject({
        frameType,
      });
      await vi.waitFor(() =>
        expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledTimes(1),
      );
      expect(
        vi.mocked(args.recordFileCreationHistoryEntry).mock.calls[0]?.[0]
          .screenMetadata,
      ).toMatchObject({ frameType });
    },
  );

  it("does not mark a duplicate of an ordinary screen as an email", async () => {
    const args = duplicateArgs({
      designDataJsonRef: {
        current: {
          canvasFrames: { source: { x: 0, y: 0, width: 640, height: 480 } },
          screenMetadata: { source: { width: 640, height: 480 } },
        },
      },
    });

    await runDuplicateScreen(args, "source");

    expect((args.createFileAsync as any).mock.calls[0]?.[0]).not.toHaveProperty(
      "frameType",
    );
  });

  it("keeps ordinary editor duplication metadata unchanged", async () => {
    const args = duplicateArgs({
      designDataJsonRef: {
        current: {
          canvasFrames: {
            source: { x: 0, y: 0, width: 640, height: 480 },
          },
          screenMetadata: {
            source: {
              sourceType: "inline",
              width: 640,
              height: 480,
              breakpointHeights: { "390": 820 },
            },
          },
        },
      },
    });

    await runDuplicateScreen(args, "source");

    const operations = (args.updateDesignAsync as any).mock.calls[0][0]
      .dataOperations as Array<{
      op: string;
      path: string[];
      value?: unknown;
    }>;
    expect(operations).toEqual(
      expect.arrayContaining([
        {
          op: "set",
          path: ["screenMetadata", "copy", "sourceType"],
          value: "inline",
        },
        { op: "set", path: ["screenMetadata", "copy", "width"], value: 640 },
        { op: "set", path: ["screenMetadata", "copy", "height"], value: 480 },
        {
          op: "set",
          path: ["screenMetadata", "copy", "breakpointHeights"],
          value: { "390": 820 },
        },
      ]),
    );
  });

  it("keeps Cmd+D duplicates on the board's 56px spacing", async () => {
    const sourceGeometry = { x: 200, y: 720, width: 320, height: 240, z: 4 };
    const args = duplicateArgs({
      designDataJsonRef: {
        current: { canvasFrames: { source: sourceGeometry } },
      },
      liveFrameGeometryRef: { current: { source: sourceGeometry } },
    });

    await runDuplicateScreen(args, "source", { mode: "cmd-d" });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({
        x: sourceGeometry.x + sourceGeometry.width + DESIGN_SCREEN_GAP,
        y: 720,
      }),
      expect.any(Object),
    );
  });

  it("keeps callers without a duplicate mode on the board's 56px spacing", async () => {
    const sourceGeometry = { x: 200, y: 720, width: 320, height: 240, z: 4 };
    const args = duplicateArgs({
      designDataJsonRef: {
        current: { canvasFrames: { source: sourceGeometry } },
      },
      liveFrameGeometryRef: { current: { source: sourceGeometry } },
    });

    await runDuplicateScreen(args, "source");

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({
        x: sourceGeometry.x + sourceGeometry.width + DESIGN_SCREEN_GAP,
        y: 720,
      }),
      expect.any(Object),
    );
  });

  it("keeps Alt-click duplicates on the board's 56px spacing", async () => {
    const sourceGeometry = { x: 200, y: 720, width: 320, height: 240, z: 4 };
    const args = duplicateArgs({
      designDataJsonRef: {
        current: { canvasFrames: { source: sourceGeometry } },
      },
      liveFrameGeometryRef: { current: { source: sourceGeometry } },
    });

    await runDuplicateScreen(args, "source", { mode: "alt-click" });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({
        x: sourceGeometry.x + sourceGeometry.width + DESIGN_SCREEN_GAP,
        y: 720,
      }),
      expect.any(Object),
    );
  });

  it("places Alt-click duplicates in the first free slot", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 696,
      y: 0,
      width: 640,
      height: 480,
    });

    await runDuplicateScreen(args, "source", {
      mode: "alt-click",
      canvasPosition: { x: 696, y: 0 },
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 1392, y: 0 }),
      expect.any(Object),
    );
  });

  it("rechecks persisted frames after a pending duplicate moves its slot", async () => {
    const args = duplicateArgsWithOccupiedFrame(
      { x: 1112, y: 0, width: 500, height: 500 },
      { x: 0, y: 0, width: 500, height: 500 },
    );
    args.pendingDuplicateGeometriesRef.current.set("pending.html", {
      x: 556,
      y: 0,
      width: 100,
      height: 500,
    });
    args.pendingDuplicateFilenamesRef.current.add("pending.html");
    args.duplicateInFlightRef.current.add("pending.html");

    await runDuplicateScreen(args, "source", {
      mode: "alt-click",
      canvasPosition: { x: 556, y: 0 },
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 1668, y: 0 }),
      expect.any(Object),
    );
  });

  it("releases a placement reservation when undo removes its screen", async () => {
    const screens = [
      {
        id: "source",
        filename: "index.html",
        fileType: "html",
        content: "<main>source</main>",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "neighbor",
        filename: "neighbor.html",
        fileType: "html",
        content: "<main>neighbor</main>",
        createdAt: "",
        updatedAt: "",
      },
    ];
    const geometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      neighbor: { x: 376, y: 0, width: 320, height: 240, z: 1 },
    };
    const args = duplicateArgs({
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy" })
        .mockResolvedValueOnce({ id: "copy-after-undo" }),
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    await runDuplicateScreen(args, "source", { mode: "alt-click" });
    expect(args.focusCreatedScreen).toHaveBeenNthCalledWith(
      1,
      "copy",
      expect.objectContaining({ x: 752 }),
      expect.any(Object),
    );

    const copyGeometry =
      args.pendingDuplicateGeometriesRef.current.get("index-copy.html");
    if (!copyGeometry) throw new Error("duplicate geometry was not reserved");
    args.files = [
      ...screens,
      {
        id: "copy",
        filename: "index-copy.html",
        fileType: "html",
        content: "<main>copy</main>",
        createdAt: "",
        updatedAt: "",
      },
    ];
    args.overviewScreens = [...args.overviewScreens, { id: "copy" } as any];
    args.designDataJsonRef.current = {
      canvasFrames: { ...geometry, copy: copyGeometry },
    };
    args.liveFrameGeometryRef.current = { ...geometry, copy: copyGeometry };

    args.files = screens;
    args.overviewScreens = screens.map(({ id }) => ({ id })) as any;
    args.designDataJsonRef.current = { canvasFrames: geometry };
    args.liveFrameGeometryRef.current = geometry;
    await runDuplicateScreen(args, "neighbor", { mode: "alt-click" });

    expect(args.focusCreatedScreen).toHaveBeenNthCalledWith(
      2,
      "copy-after-undo",
      expect.objectContaining({ x: 752 }),
      expect.any(Object),
    );
  });

  it("keeps a successful copy reserved until its geometry reaches canvas state", async () => {
    const files = ["source", "neighbor", "farther"].map((id) => ({
      id,
      filename: id === "source" ? "index.html" : `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      neighbor: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      farther: { x: 1128, y: 0, width: 320, height: 240, z: 2 },
    };
    const args = duplicateArgs({
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy" })
        .mockResolvedValueOnce({ id: "copy-2" }),
      files,
      overviewScreens: files.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    await runDuplicateScreen(args, "source", { mode: "alt-click" });
    args.files = [
      ...files,
      {
        id: "copy",
        filename: "index-copy.html",
        fileType: "html",
        content: "<main>copy</main>",
        createdAt: "",
        updatedAt: "",
      },
    ];
    args.overviewScreens = [...args.overviewScreens, { id: "copy" } as any];
    args.designDataJsonRef.current = { canvasFrames: geometry };
    args.liveFrameGeometryRef.current = geometry;

    await runDuplicateScreen(args, "source", { mode: "alt-click" });

    expect(args.focusCreatedScreen).toHaveBeenNthCalledWith(
      1,
      "copy",
      expect.objectContaining({ x: 752 }),
      expect.any(Object),
    );
    expect(args.focusCreatedScreen).toHaveBeenNthCalledWith(
      2,
      "copy-2",
      expect.objectContaining({ x: 1504 }),
      expect.any(Object),
    );
  });

  it("preserves an explicit Alt-drag drop position", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 696,
      y: 0,
      width: 640,
      height: 480,
    });

    await runDuplicateScreen(args, "source", {
      mode: "alt-drag",
      canvasPosition: { x: 696, y: 0 },
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 696, y: 0 }),
      expect.any(Object),
    );
  });

  it("preserves overlapping positions within one Alt-drag screen group", async () => {
    const files = ["a", "b"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 0, y: 0, width: 320, height: 240, z: 1 },
    };
    const focusCreatedScreen = vi.fn();
    const args = duplicateArgs({
      files,
      overviewScreens: [{ id: "a" }, { id: "b" }] as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
      focusCreatedScreen,
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy-a" })
        .mockResolvedValueOnce({ id: "copy-b" }),
    });
    const request = {
      mode: "alt-drag" as const,
      canvasPosition: { x: 500, y: 100 },
      historyBatchId: "overlapping-group",
      duplicateStackSourceIds: ["a", "b"],
    };

    await Promise.all([
      runDuplicateScreen(args, "a", request),
      runDuplicateScreen(args, "b", request),
    ]);

    expect(focusCreatedScreen).toHaveBeenCalledTimes(2);
    expect(
      focusCreatedScreen.mock.calls.map(([, frame]) => [frame.x, frame.y]),
    ).toEqual([
      [500, 100],
      [500, 100],
    ]);
  });

  it("avoids committed screens when a pending Alt-drag forces relocation", async () => {
    const committed = {
      id: "committed",
      filename: "committed.html",
      fileType: "html",
      content: "<main>committed</main>",
      createdAt: "",
      updatedAt: "",
    };
    const geometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      committed: { x: 876, y: 0, width: 320, height: 240, z: 1 },
    };
    const args = duplicateArgs({
      files: [
        {
          id: "source",
          filename: "index.html",
          fileType: "html",
          content: "<main>source</main>",
          createdAt: "",
          updatedAt: "",
        },
        committed,
      ],
      overviewScreens: [{ id: "source" }, { id: "committed" }] as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });
    args.pendingDuplicateGeometriesRef.current.set("pending.html", {
      x: 500,
      y: 100,
      width: 320,
      height: 240,
    });
    args.pendingDuplicateFilenamesRef.current.add("pending.html");
    args.duplicateInFlightRef.current.add("pending.html");

    await runDuplicateScreen(args, "source", {
      mode: "alt-drag",
      canvasPosition: { x: 500, y: 100 },
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 1252, y: 100 }),
      expect.any(Object),
    );
  });

  it("stacks an Alt-drag copy above overlapping screens", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 600,
      y: 0,
      width: 640,
      height: 480,
      z: 90,
    });

    await runDuplicateScreen(args, "source", {
      mode: "alt-drag",
      canvasPosition: { x: 696, y: 0 },
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 696, y: 0, z: 91 }),
      expect.any(Object),
    );
  });

  it("loads a selected frame before duplicating its content", async () => {
    const args = duplicateArgs();
    const [source] = args.files;
    args.fileMetadata = [
      ...args.files,
      { id: "other", filename: "index-copy.html" },
    ];
    args.files = [];
    args.loadSource = vi.fn().mockResolvedValue(source);

    const copy = runDuplicateScreen(args, "source", { mode: "cmd-d" });
    // oracle-change: reserve against unloaded names before the read settles.
    expect(
      args.pendingDuplicateGeometriesRef.current.has("index-copy-2.html"),
    ).toBe(true);
    await copy;

    // oracle-change: a selected frame still loading must produce a real copy.
    expect(args.createFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        duplicateSourceFileId: "source",
        content: "<main></main>",
      }),
    );
  });

  it("releases reservations quietly when the design closes", async () => {
    const args = duplicateArgs();
    const controller = new AbortController();
    args.fileMetadata = args.files;
    args.files = [];
    args.sourceSignal = controller.signal;
    args.loadSource = vi.fn().mockRejectedValue(new Error("Loader closed"));

    const copy = runDuplicateScreen(args, "source");
    controller.abort();
    await copy;

    // oracle-change: a retired editor must not notify the next design.
    expect(toast.error).not.toHaveBeenCalled();
    expect(args.pendingDuplicateGeometriesRef.current.size).toBe(0);
    expect(args.pendingDuplicateFilenamesRef.current.size).toBe(0);
    expect(args.duplicateInFlightRef.current.size).toBe(0);
  });

  it("focuses only the first successful copy of a Cmd+D group", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 700,
      y: 0,
      width: 640,
      height: 480,
    });
    const request = {
      mode: "cmd-d" as const,
      historyBatchId: "group",
      duplicateStackSourceIds: ["source", "occupied"],
    };
    args.createFileAsync = vi
      .fn()
      .mockResolvedValueOnce({ id: "first" })
      .mockResolvedValueOnce({ id: "second" });

    const first = await runDuplicateScreen(args, "source", request);
    const second = await runDuplicateScreen(args, "occupied", request);

    // oracle-change: both IDs reach group selection without a second focus.
    expect([first, second]).toEqual(["first", "second"]);
    expect(args.focusCreatedScreen).toHaveBeenCalledTimes(1);
    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      first,
      expect.any(Object),
      expect.any(Object),
    );
  });

  it("keeps a placed copy if the editor fails to display it", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 700,
      y: 0,
      width: 640,
      height: 480,
    });
    const request = {
      historyBatchId: "display",
      duplicateStackSourceIds: ["source", "occupied"],
    };
    vi.mocked(args.focusCreatedScreen).mockImplementationOnce(() => {
      throw new Error("Display failed");
    });
    args.createFileAsync = vi
      .fn()
      .mockResolvedValueOnce({ id: "first" })
      .mockResolvedValueOnce({ id: "second" });

    const copy = await runDuplicateScreen(args, "source", request);
    await runDuplicateScreen(args, "occupied", request);

    // oracle-change: a saved copy survives and a sibling cannot mask the error.
    expect(copy).toBe("first");
    expect(toast.success).not.toHaveBeenCalled();
    expect(args.deleteFileAsync).not.toHaveBeenCalled();
    expect(args.queryClient.invalidateQueries).toHaveBeenCalled();
  });

  it("groups only confirmed missing copies in the batch notification", async () => {
    const args = duplicateArgsWithOccupiedFrame({
      x: 700,
      y: 0,
      width: 640,
      height: 480,
    });
    const request = {
      mode: "cmd-d" as const,
      historyBatchId: "refused",
      duplicateStackSourceIds: ["source", "occupied"],
    };
    const refused = Object.assign(new Error("Conflict"), { status: 409 });
    vi.mocked(args.createFileAsync).mockRejectedValue(refused);
    toast.error.mockReturnValueOnce("notice");
    await runDuplicateScreen(args, "source", request);
    await runDuplicateScreen(args, "occupied", request);

    // oracle-change: a second refusal updates the first notice with both names.
    expect(toast.error).toHaveBeenLastCalledWith(
      "designEditor.toasts.screenDuplicateError (2/2)",
      { id: "notice", description: "index-copy.html, occupied-copy.html" },
    );
    expect(args.focusCreatedScreen).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("cleans up a partial create so the same duplicate can be retried", async () => {
    let activeFilename: string | undefined;
    let sequence = 0;
    const createFileAsync = vi.fn().mockImplementation(async ({ filename }) => {
      if (activeFilename === filename) throw new Error("filename collision");
      activeFilename = filename;
      sequence += 1;
      return { id: `copy-${sequence}` };
    });
    const deleteFileAsync = vi.fn().mockImplementation(async ({ id }) => {
      expect(id).toBe("copy-1");
      activeFilename = undefined;
      return { id, deleted: true };
    });
    const updateDesignAsync = vi
      .fn()
      .mockRejectedValueOnce(new Error("metadata failed"))
      .mockResolvedValueOnce({});
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as unknown as DuplicateScreenArgs["createFileAsync"],
      deleteFileAsync:
        deleteFileAsync as DuplicateScreenArgs["deleteFileAsync"],
      updateDesignAsync:
        updateDesignAsync as DuplicateScreenArgs["updateDesignAsync"],
    });

    // A single keyboard duplicate also has a batch id. Keep its specific error.
    void runDuplicateScreen(args, "source", {
      mode: "cmd-d",
      historyBatchId: "single",
      duplicateStackSourceIds: ["source"],
    });
    await vi.waitFor(() => expect(deleteFileAsync).toHaveBeenCalledTimes(1));
    expect(args.focusCreatedScreen).not.toHaveBeenCalled();

    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy-2",
        expect.any(Object),
        expect.any(Object),
      ),
    );

    expect(createFileAsync).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledWith("metadata failed");
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it("treats a create response without an id as a failed duplicate", async () => {
    const createFileAsync = vi.fn().mockResolvedValue({});
    const args = duplicateArgs({
      createFileAsync,
      queryClient: {
        getQueryData: vi.fn().mockReturnValue({
          files: [
            {
              id: "stale-copy",
              filename: "index-copy.html",
              fileType: "html",
              content: "<main></main>",
            },
          ],
        }),
        invalidateQueries: vi.fn(),
        setQueryData: vi.fn(),
      } as unknown as DuplicateScreenArgs["queryClient"],
    });

    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("create-file returned no id"),
      ),
    );

    expect(toast.success).not.toHaveBeenCalled();
    expect(args.optimisticallyInsertCreatedFile).not.toHaveBeenCalled();
    expect(args.focusCreatedScreen).not.toHaveBeenCalled();

    runDuplicateScreen(args, "source");
    await vi.waitFor(() => expect(createFileAsync).toHaveBeenCalledTimes(2));
  });

  it("preserves source stacking order across a multi-screen duplicate", async () => {
    const first = {
      id: "first",
      filename: "first.html",
      fileType: "html",
      content: "<main>first</main>",
      createdAt: "",
      updatedAt: "",
    };
    const second = {
      id: "second",
      filename: "second.html",
      fileType: "html",
      content: "<main>second</main>",
      createdAt: "",
      updatedAt: "",
    };
    const args = duplicateArgs({
      files: [first, second],
      overviewScreens: [
        { id: "first", width: 640, height: 480 },
        { id: "second", width: 640, height: 480 },
      ] as any,
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy-first" })
        .mockResolvedValueOnce({ id: "copy-second" }),
      designDataJsonRef: {
        current: {
          canvasFrames: {
            first: { x: 0, y: 0, width: 640, height: 480, z: 0 },
            second: { x: 800, y: 0, width: 640, height: 480, z: 1 },
          },
        },
      },
      liveFrameGeometryRef: {
        current: {
          first: { x: 0, y: 0, width: 640, height: 480, z: 0 },
          second: { x: 800, y: 0, width: 640, height: 480, z: 1 },
        },
      },
    });
    const historyBatchId = "duplicate-test";

    const duplicateStackSourceIds = ["first", "second"];
    runDuplicateScreen(args, "first", {
      canvasPosition: { x: 0, y: 600 },
      duplicateStackSourceIds,
      historyBatchId,
    });
    runDuplicateScreen(args, "second", {
      canvasPosition: { x: 800, y: 600 },
      duplicateStackSourceIds,
      historyBatchId,
    });

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledTimes(2),
    );
    const zById = Object.fromEntries(
      (args.focusCreatedScreen as any).mock.calls.map(
        ([id, geometry]: [string, { z?: number }]) => [id, geometry.z],
      ),
    );
    expect(zById).toEqual({ "copy-first": 1, "copy-second": 3 });
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      first: { z: 0 },
      second: { z: 2 },
    });
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        duplicateStack: {
          before: { second: 1 },
          after: { second: 2 },
        },
      }),
    );
  });

  it("keeps multi-screen Cmd+D placements stable when creates finish out of order", async () => {
    const files = ["source", "neighbor", "farther"].map((id) => ({
      id,
      filename: id === "source" ? "index.html" : `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      source: { x: 0, y: 120, width: 320, height: 240, z: 0 },
      neighbor: { x: 376, y: 120, width: 320, height: 240, z: 1 },
      farther: { x: 1128, y: 120, width: 320, height: 240, z: 2 },
    };
    let resolveSource!: (value: { id: string }) => void;
    let resolveNeighbor!: (value: { id: string }) => void;
    const sourceCreate = new Promise<{ id: string }>((resolve) => {
      resolveSource = resolve;
    });
    const neighborCreate = new Promise<{ id: string }>((resolve) => {
      resolveNeighbor = resolve;
    });
    const args = duplicateArgs({
      createFileAsync: vi
        .fn()
        .mockReturnValueOnce(sourceCreate)
        .mockReturnValueOnce(neighborCreate),
      files,
      overviewScreens: files.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });
    const request = {
      mode: "alt-click" as const,
      duplicateStackSourceIds: ["source", "neighbor"],
      historyBatchId: "parallel-cmd-d",
    };

    const sourceDuplicate = runDuplicateScreen(args, "source", request);
    const neighborDuplicate = runDuplicateScreen(args, "neighbor", request);
    resolveNeighbor({ id: "neighbor-copy" });
    await neighborDuplicate;
    resolveSource({ id: "source-copy" });
    await sourceDuplicate;

    const geometryByCopyId = Object.fromEntries(
      (args.focusCreatedScreen as any).mock.calls.map(
        ([id, frame]: [string, FrameGeometry]) => [id, frame],
      ),
    );
    expect(geometryByCopyId).toMatchObject({
      "source-copy": { x: 752, y: 120 },
      "neighbor-copy": { x: 1504, y: 120 },
    });
  });

  it("undoes a multi-screen duplicate when update responses settle out of order", async () => {
    const files = ["source", "neighbor", "farther"].map((id) => ({
      id,
      filename: id === "source" ? "index.html" : `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const initialGeometry = {
      source: { x: 0, y: 120, width: 320, height: 240, z: 0 },
      neighbor: { x: 376, y: 120, width: 320, height: 240, z: 1 },
      farther: { x: 1128, y: 120, width: 320, height: 240, z: 2 },
    };
    const designDataJsonRef = ref<Record<string, unknown>>({
      canvasFrames: initialGeometry,
    });
    let persistedDesignData: Record<string, unknown> = {
      canvasFrames: initialGeometry,
    };
    const updateSettlements: Array<() => void> = [];
    const recordedEntries: FileCreationHistoryEntry[] = [];
    const updateDesignAsync = vi.fn(({ dataOperations }: any) => {
      persistedDesignData = applyDesignDataOperations(
        persistedDesignData,
        dataOperations,
      );
      return new Promise<{
        id: string;
        updated: true;
        changed: true;
      }>((resolve) =>
        updateSettlements.push(() =>
          resolve({ id: "design-1", updated: true, changed: true }),
        ),
      );
    });
    const args = duplicateArgs({
      files,
      overviewScreens: files.map(({ id }) => ({ id })) as any,
      designDataJsonRef,
      liveFrameGeometryRef: ref(initialGeometry),
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "source-copy" })
        .mockResolvedValueOnce({ id: "neighbor-copy" })
        .mockResolvedValueOnce({ id: "farther-copy" }),
      updateDesignAsync,
      recordFileCreationHistoryEntry: vi.fn((entry) => {
        recordedEntries.push(entry);
      }),
    });
    const request = {
      mode: "cmd-d" as const,
      duplicateStackSourceIds: files.map(({ id }) => id),
      historyBatchId: "multi-screen-out-of-order-updates",
    };
    const duplicates = files.map(({ id }) =>
      runDuplicateScreen(args, id, request),
    );

    await vi.waitFor(() => expect(updateDesignAsync).toHaveBeenCalledTimes(3));
    const postDuplicateFrames = persistedDesignData.canvasFrames as Record<
      string,
      FrameGeometry
    >;
    expect(
      Object.fromEntries(
        Object.keys(initialGeometry).map((id) => [id, postDuplicateFrames[id]]),
      ),
    ).toEqual({
      source: initialGeometry.source,
      neighbor: { ...initialGeometry.neighbor, z: 2 },
      farther: { ...initialGeometry.farther, z: 4 },
    });

    updateSettlements.reverse().forEach((resolve) => resolve());
    await Promise.all(duplicates);

    expect(recordedEntries).toHaveLength(3);
    expect(recordedEntries.map((entry) => entry.createdFileId)).toEqual([
      "farther-copy",
      "neighbor-copy",
      "source-copy",
    ]);
    expect(recordedEntries.filter((entry) => entry.duplicateStack)).toEqual([
      expect.objectContaining({
        createdFileId: "source-copy",
        duplicateStack: {
          before: { neighbor: 1, farther: 2 },
          after: { neighbor: 2, farther: 4 },
        },
      }),
    ]);
    const fileCreationUndoStackRef = ref<FileCreationHistoryEntry[]>([]);
    const historyOrderRef = ref<string[]>([]);
    for (const entry of recordedEntries) {
      const inserted = insertFileCreationHistoryEntry(
        fileCreationUndoStackRef.current,
        entry,
      );
      fileCreationUndoStackRef.current = inserted.stack;
      if (!inserted.continuesBatch) {
        historyOrderRef.current.push("file-created");
      }
      files.push({
        id: entry.createdFileId!,
        filename: entry.filename,
        fileType: entry.fileType,
        content: entry.content,
        createdAt: "",
        updatedAt: "",
      });
    }

    designDataJsonRef.current = persistedDesignData;
    const fileCreationRedoStackRef = ref<FileCreationHistoryEntry[]>([]);
    const redoOrderRef = ref<string[]>([]);
    const deletedFiles: Array<{
      files: typeof files;
      onMutationSettled: (deleted: typeof files, failed: typeof files) => void;
    }> = [];
    const queuedGeometrySaves: DesignDataOperation[][] = [];
    const enqueueFrameGeometryDataSave = vi.fn(
      (operations: DesignDataOperation[]) => {
        queuedGeometrySaves.push(operations);
        return true;
      },
    );
    const undoArgs = {
      activeEditorDragRef: ref(false),
      activeFile: null,
      canEditDesign: true,
      designDataJsonRef,
      fileCreationRedoStackRef,
      fileCreationUndoStackRef,
      fileHistoryMutationPendingRef: ref(false),
      files,
      historyOrderRef,
      id: "design-1",
      liveFrameGeometryRef: ref(initialGeometry),
      pendingLiveNonStyleUndoStackRef: ref([]),
      pendingVisualStyleUndoStackRef: ref([]),
      performDeleteFiles: vi.fn((created: typeof files, options: any) => {
        deletedFiles.push({
          files: created,
          onMutationSettled: options.onMutationSettled,
        });
      }),
      redoOrderRef,
      syncUndoRedoState: vi.fn(),
      t: (key: string) => key,
      undoManagerRef: ref(null),
      viewModeRef: ref("overview"),
      writeFrameGeometrySnapshot: vi.fn((geometry) =>
        runWriteFrameGeometrySnapshot(
          {
            boardFileId: undefined,
            canEditDesignRef: ref(true),
            designDataJsonRef,
            enqueueFrameGeometryDataSave,
            frameGeometrySaveTimerRef: ref(null),
            id: "design-1",
            liveFrameGeometryRef: ref(initialGeometry),
            pendingFrameGeometrySaveRef: ref(null),
            queryClient: args.queryClient,
          },
          geometry,
        ),
      ),
    };

    runUndo(undoArgs as any);
    expect(deletedFiles).toHaveLength(1);
    deletedFiles[0]!.onMutationSettled(deletedFiles[0]!.files, []);
    const restoredFrames = designDataJsonRef.current.canvasFrames as Record<
      string,
      FrameGeometry
    >;
    expect(restoredFrames).toEqual(initialGeometry);
    expect(enqueueFrameGeometryDataSave).toHaveBeenCalledTimes(1);
    const undoGeometryOperations = queuedGeometrySaves.flat();
    expect(undoGeometryOperations).toContainEqual({
      op: "set",
      path: ["canvasFrames", "neighbor"],
      value: initialGeometry.neighbor,
    });
    expect(undoGeometryOperations).toContainEqual({
      op: "set",
      path: ["canvasFrames", "farther"],
      value: initialGeometry.farther,
    });
    for (const operations of queuedGeometrySaves) {
      persistedDesignData = applyDesignDataOperations(
        persistedDesignData,
        operations,
      );
    }
    expect(persistedDesignData.canvasFrames).toEqual(initialGeometry);
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("inserts a Cmd+D copy directly above its source and shifts higher screens", async () => {
    const screens = ["a", "b", "c"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      c: { x: 752, y: 0, width: 320, height: 240, z: 2 },
    };
    const args = duplicateArgs({
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    runDuplicateScreen(args, "a", {
      mode: "alt-click",
      canvasPosition: { x: 376, y: 0 },
      duplicateStackSourceIds: ["a"],
    });

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy",
        expect.objectContaining({ x: 1128, z: 1 }),
        expect.any(Object),
      ),
    );
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      a: { z: 0 },
      b: { z: 2 },
      c: { z: 3 },
      copy: { z: 1 },
    });
  });

  it("reserves repeated Cmd+D copies against a committed copy while screen props catch up", async () => {
    const screens = ["a", "b", "c"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      c: { x: 1128, y: 0, width: 320, height: 240, z: 2 },
    };
    const args = duplicateArgs({
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy" })
        .mockResolvedValueOnce({ id: "copy-2" }),
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    const duplicateSource = () =>
      runDuplicateScreen(args, "a", {
        mode: "alt-click",
        canvasPosition: { x: 376, y: 0 },
        duplicateStackSourceIds: ["a"],
      });
    await duplicateSource();
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      a: { z: 0 },
      copy: { x: 752, z: 1 },
      b: { z: 2 },
      c: { z: 3 },
    });
    await duplicateSource();

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledTimes(2),
    );
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      a: { x: 0, z: 0 },
      copy: { x: 752, z: 2 },
      b: { x: 376, z: 3 },
      c: { x: 1128, z: 4 },
      "copy-2": { x: 1504, z: 1 },
    });
  });

  it("uses visible canvas occupancy when design geometry is stale during Cmd+D", async () => {
    const screens = ["a", "b", "c", "copy"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const staleGeometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 2 },
      c: { x: 1128, y: 0, width: 320, height: 240, z: 3 },
    };
    const visibleGeometry = {
      ...staleGeometry,
      copy: { x: 752, y: 0, width: 320, height: 240, z: 1 },
    };
    const args = duplicateArgs({
      createFileAsync: vi.fn().mockResolvedValue({ id: "copy-2" }),
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: staleGeometry } },
      liveFrameGeometryRef: { current: staleGeometry },
    });

    await runDuplicateScreen(args, "a", {
      mode: "alt-click",
      canvasPosition: { x: 376, y: 0 },
      canvasFrameGeometryById: visibleGeometry,
      duplicateStackSourceIds: ["a"],
    });

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy-2",
      expect.objectContaining({ x: 1504, y: 0 }),
      expect.any(Object),
    );
  });

  it("keeps the dispatched canvas position when saved geometry is stale", async () => {
    type CreatedFile = Awaited<
      ReturnType<DuplicateScreenArgs["createFileAsync"]>
    >;
    let resolveCreate!: (value: CreatedFile) => void;
    const screens = ["source", "neighbor", "moved"].map((id) => ({
      id,
      filename: id === "source" ? "index.html" : `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const staleGeometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      neighbor: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      moved: { x: 1856, y: 360, width: 320, height: 240, z: 2 },
    };
    const visibleGeometry = {
      ...staleGeometry,
      source: { ...staleGeometry.source, x: 1500, y: 360 },
      moved: { ...staleGeometry.moved, x: 3000 },
    };
    const createFileAsync = vi.fn(
      () =>
        new Promise<CreatedFile>((resolve) => {
          resolveCreate = resolve;
        }),
    ) as unknown as DuplicateScreenArgs["createFileAsync"];
    const args = duplicateArgs({
      createFileAsync,
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: staleGeometry } },
      liveFrameGeometryRef: { current: staleGeometry },
    });

    const duplicate = runDuplicateScreen(args, "source", {
      mode: "alt-click",
      canvasFrameGeometryById: visibleGeometry,
    });
    resolveCreate({
      id: "copy",
      designId: "design-1",
      filename: "index-copy.html",
      fileType: "html",
      frameType: null,
      createdAt: "2026-10-14T00:00:00.000Z",
      renderable: true,
      _receipt: {
        changed: true,
        verified: true,
        summary: "Design output: 1 files saved.",
        subject: "design-1",
      },
      urlPath: null,
    });
    await duplicate;

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 1876, y: 360 }),
      expect.any(Object),
    );
  });

  it("uses displayed frame geometry when choosing a duplicate slot", async () => {
    const files = ["source", "occupied"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const persisted = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      occupied: { x: 376, y: 0, width: 320, height: 240, z: 1 },
    };
    const displayed = {
      source: { ...persisted.source, x: 1200, y: 400 },
      occupied: { ...persisted.occupied, x: 1576, y: 400 },
    };
    const args = duplicateArgs({
      files,
      overviewScreens: files.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: persisted } },
      liveFrameGeometryRef: { current: persisted },
      displayedCanvasFrameGeometryById: displayed,
    });

    await runDuplicateScreen(args, "source");

    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "copy",
      expect.objectContaining({ x: 1952, y: 400 }),
      expect.any(Object),
    );
  });

  it("keeps Cmd+D directly above its source when frame z values have gaps", async () => {
    const files = [
      {
        id: "source",
        filename: "index.html",
        fileType: "html",
        content: "<main>source</main>",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "neighbor",
        filename: "neighbor.html",
        fileType: "html",
        content: "<main>neighbor</main>",
        createdAt: "",
        updatedAt: "",
      },
    ];
    const geometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 4 },
      neighbor: { x: 376, y: 0, width: 320, height: 240, z: 5 },
    };
    const args = duplicateArgs({
      files,
      overviewScreens: [{ id: "source" }, { id: "neighbor" }] as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    await runDuplicateScreen(args, "source", { mode: "alt-click" });

    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      source: { z: 0 },
      copy: { x: 752, z: 1 },
      neighbor: { z: 2 },
    });
  });

  it("keeps persisted occupancy when a committed copy has only a live z value", async () => {
    const screens = ["a", "b", "copy", "c"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      copy: { x: 752, y: 0, width: 320, height: 240, z: 2 },
      c: { x: 1128, y: 0, width: 320, height: 240, z: 3 },
    };
    const args = duplicateArgs({
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      createFileAsync: vi.fn().mockResolvedValue({ id: "copy-2" }),
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: {
        current: {
          a: geometry.a,
          b: geometry.b,
          copy: { z: 4 },
          c: geometry.c,
        },
      },
    });

    runDuplicateScreen(args, "a", {
      mode: "alt-click",
      duplicateStackSourceIds: ["a"],
    });

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy-2",
        expect.objectContaining({ x: 1504, z: 1 }),
        expect.any(Object),
      ),
    );
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      a: { z: 0 },
      copy: { x: 752, z: 3 },
      b: { x: 376, z: 2 },
      c: { z: 4 },
      "copy-2": { x: 1504, z: 1 },
    });
  });

  it("keeps an Alt-drag copy above overlapping screens at the requested point", async () => {
    const source = {
      id: "source",
      filename: "source.html",
      fileType: "html",
      content: "<main>source</main>",
      createdAt: "",
      updatedAt: "",
    };
    const overlay = {
      id: "overlay",
      filename: "overlay.html",
      fileType: "html",
      content: "<main>overlay</main>",
      createdAt: "",
      updatedAt: "",
    };
    const geometry = {
      source: { x: 0, y: 0, width: 500, height: 500, z: 0 },
      overlay: { x: 180, y: 120, width: 500, height: 500, z: 9 },
    };
    const args = duplicateArgs({
      files: [source, overlay],
      overviewScreens: [{ id: "source" }, { id: "overlay" }] as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });

    runDuplicateScreen(args, "source", {
      mode: "alt-drag",
      canvasPosition: { x: 200, y: 140 },
    });

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy",
        expect.objectContaining({ x: 200, y: 140, z: 10 }),
        expect.any(Object),
      ),
    );
    expect(args.designDataJsonRef.current.canvasFrames).toMatchObject({
      source: { z: 0 },
      overlay: { z: 9 },
      copy: { x: 200, y: 140, z: 10 },
    });
  });

  it("reserves first-free multi-select copies against screens and earlier copies", async () => {
    const screens = [
      { id: "a", filename: "a.html", x: 0 },
      { id: "b", filename: "b.html", x: 376 },
      { id: "d", filename: "d.html", x: 1128 },
    ].map(({ id, filename }) => ({
      id,
      filename,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      d: { x: 1128, y: 0, width: 320, height: 240, z: 2 },
    };
    const args = duplicateArgs({
      files: screens,
      overviewScreens: screens.map(({ id }) => ({ id })) as any,
      createFileAsync: vi
        .fn()
        .mockResolvedValueOnce({ id: "copy-a" })
        .mockResolvedValueOnce({ id: "copy-b" }),
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
    });
    const duplicateStackSourceIds = ["a", "b"];
    runDuplicateScreen(args, "a", {
      mode: "alt-click",
      canvasPosition: { x: 376, y: 0 },
      duplicateStackSourceIds,
      historyBatchId: "multi-copy",
    });
    runDuplicateScreen(args, "b", {
      mode: "alt-click",
      canvasPosition: { x: 752, y: 0 },
      duplicateStackSourceIds,
      historyBatchId: "multi-copy",
    });

    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledTimes(2),
    );
    const copiesById = Object.fromEntries(
      (args.focusCreatedScreen as any).mock.calls.map(
        ([id, frame]: [string, { x: number }]) => [id, frame],
      ),
    );
    expect(copiesById).toMatchObject({
      "copy-a": { x: 752 },
      "copy-b": { x: 1504 },
    });
    expect(copiesById["copy-b"].x).toBeGreaterThan(1128);
  });

  it("rechecks persisted frames after pending copies push a duplicate to the right", async () => {
    const source = {
      id: "source",
      filename: "index.html",
      fileType: "html",
      content: "<main>source</main>",
      createdAt: "",
      updatedAt: "",
    };
    const occupied = {
      id: "occupied",
      filename: "occupied.html",
      fileType: "html",
      content: "<main>occupied</main>",
      createdAt: "",
      updatedAt: "",
    };
    const occupiedGeometry = { x: 1200, y: 0, width: 500, height: 100 };
    const args = duplicateArgs({
      files: [source, occupied],
      overviewScreens: [
        {
          id: "source",
          filename: "index.html",
          content: source.content,
          updatedAt: "",
          heightPinned: false,
          width: 500,
          height: 100,
        },
        {
          id: "occupied",
          filename: "occupied.html",
          content: occupied.content,
          updatedAt: "",
          heightPinned: false,
          width: 500,
          height: 100,
        },
      ],
      designDataJsonRef: {
        current: {
          canvasFrames: {
            source: { x: 288, y: 0, width: 500, height: 100 },
            occupied: occupiedGeometry,
          },
        },
      },
      liveFrameGeometryRef: {
        current: {
          source: { x: 288, y: 0, width: 500, height: 100 },
          occupied: occupiedGeometry,
        },
      },
      pendingDuplicateGeometriesRef: {
        current: new Map([
          ["pending-one.html", { x: 844, y: 0, width: 100, height: 100 }],
          ["pending-two.html", { x: 1000, y: 0, width: 100, height: 100 }],
        ]),
      },
    });

    runDuplicateScreen(args, "source", { canvasPosition: { x: 844, y: 0 } });

    expect(
      args.pendingDuplicateGeometriesRef.current.get("index-copy.html"),
    ).toMatchObject({ x: 1756 });
    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy",
        expect.objectContaining({ x: 1756 }),
        expect.any(Object),
      ),
    );
  });

  it("does not retain a recovery id when cleanup rejected after deleting the row", async () => {
    const createFileAsync = vi
      .fn()
      .mockResolvedValueOnce({ id: "copy-1" })
      .mockResolvedValueOnce({ id: "copy-2" });
    const geometry = {
      source: { x: 0, y: 0, width: 640, height: 480, z: 0 },
    };
    const args = duplicateArgs({
      createFileAsync,
      deleteFileAsync: vi
        .fn()
        .mockRejectedValue(new Error("metadata prune failed")),
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef: { current: geometry },
      updateDesignAsync: vi
        .fn()
        .mockRejectedValueOnce(new Error("metadata failed"))
        .mockResolvedValueOnce({}),
      queryClient: {
        getQueryData: vi.fn().mockReturnValue({ files: [] }),
        invalidateQueries: vi.fn(),
        setQueryData: vi.fn(),
      } as unknown as DuplicateScreenArgs["queryClient"],
    });

    runDuplicateScreen(args, "source");
    await vi.waitFor(() => expect(createFileAsync).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(args.duplicateRecoveryRef.current.has("index-copy.html")).toBe(
        true,
      ),
    );
    expect(
      args.duplicateRecoveryRef.current.get("index-copy.html"),
    ).not.toEqual(expect.objectContaining({ fileId: "copy-1" }));
    expect(
      args.duplicateRecoveryRef.current.get("index-copy.html"),
    ).not.toHaveProperty("geometry");
    expect(
      args.pendingDuplicateGeometriesRef.current.has("index-copy.html"),
    ).toBe(false);
    expect(args.writeFrameGeometrySnapshot).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ "copy-1": expect.anything() }),
    );

    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy-2",
        expect.any(Object),
        expect.any(Object),
      ),
    );
    expect(createFileAsync).toHaveBeenCalledTimes(2);
  });

  it("preserves geometry and reservation when cleanup presence is unknown", async () => {
    const writeFrameGeometrySnapshot = vi.fn();
    const args = duplicateArgs({
      updateDesignAsync: vi
        .fn()
        .mockRejectedValue(new Error("metadata failed")),
      deleteFileAsync: vi.fn().mockRejectedValue(new Error("cleanup failed")),
      writeFrameGeometrySnapshot,
    });

    sourceRead.get = () => {
      throw new Error("metadata unavailable");
    };
    await runDuplicateScreen(args, "source");

    expect(args.duplicateRecoveryRef.current.get("index-copy.html")).toEqual(
      expect.objectContaining({
        fileId: "copy",
        geometry: expect.objectContaining({ x: 696, y: 0 }),
      }),
    );
    expect(
      args.pendingDuplicateGeometriesRef.current.get("index-copy.html"),
    ).toEqual(expect.objectContaining({ x: 696, y: 0 }));
    expect(writeFrameGeometrySnapshot).toHaveBeenCalledTimes(1);
    expect(writeFrameGeometrySnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({ copy: expect.objectContaining({ x: 696 }) }),
    );
  });

  it("coalesces concurrent retries of one recovery entry", async () => {
    let resolveUpdate: (() => void) | undefined;
    const args = duplicateArgs({
      createFileAsync: vi.fn(),
      updateDesignAsync: vi.fn(
        () =>
          new Promise<{ id: string; updated: boolean; changed: boolean }>(
            (resolve) => {
              resolveUpdate = () =>
                resolve({ id: "design-1", updated: true, changed: true });
            },
          ),
      ) as unknown as DuplicateScreenArgs["updateDesignAsync"],
      queryClient: {
        getQueryData: vi.fn().mockReturnValue({
          files: [
            {
              id: "copy-1",
              filename: "index-copy.html",
              fileType: "html",
              content: "<main></main>",
            },
          ],
        }),
        invalidateQueries: vi.fn(),
        setQueryData: vi.fn(),
      } as unknown as DuplicateScreenArgs["queryClient"],
    });
    args.duplicateRecoveryRef.current.set("index-copy.html", {
      sourceScreenId: "source",
      fileId: "copy-1",
      content: "<main></main>",
      fileType: "html",
      geometry: { x: 696, y: 0, width: 640, height: 480 },
    });

    const first = runDuplicateScreen(args, "source");
    const second = runDuplicateScreen(args, "source");
    expect(args.createFileAsync).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(args.updateDesignAsync).toHaveBeenCalledTimes(1),
    );
    resolveUpdate?.();
    await first;
    await second;
    expect(args.focusCreatedScreen).toHaveBeenCalledTimes(1);
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledTimes(1);
  });

  it("reuses a created row when cleanup fails", async () => {
    const source = {
      id: "source",
      filename: "index.html",
      fileType: "html",
      content: '<main data-version="one"></main>',
      createdAt: "",
      updatedAt: "",
    };
    const createFileAsync = vi.fn().mockResolvedValue({ id: "copy-1" });
    const deleteFileAsync = vi
      .fn()
      .mockRejectedValueOnce(new Error("cleanup failed"));
    const updateDesignAsync = vi
      .fn()
      .mockRejectedValueOnce(new Error("metadata failed"))
      .mockResolvedValueOnce({});
    const queryClient = {
      getQueryData: vi.fn().mockReturnValue({
        files: [
          {
            id: "copy-1",
            filename: "index-copy.html",
            fileType: "html",
            content: source.content,
          },
        ],
      }),
      invalidateQueries: vi.fn(),
      setQueryData: vi.fn(),
    };
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
      deleteFileAsync:
        deleteFileAsync as DuplicateScreenArgs["deleteFileAsync"],
      files: [source],
      queryClient: queryClient as unknown as DuplicateScreenArgs["queryClient"],
      updateDesignAsync:
        updateDesignAsync as DuplicateScreenArgs["updateDesignAsync"],
    });

    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(deleteFileAsync).toHaveBeenCalledWith(
        expect.objectContaining({ id: "copy-1" }),
      ),
    );

    expect(args.duplicateRecoveryRef.current.get("index-copy.html")).toEqual(
      expect.objectContaining({
        sourceScreenId: "source",
        fileId: "copy-1",
        content: '<main data-version="one"></main>',
      }),
    );

    source.content = '<main data-version="two"></main>';
    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy-1",
        expect.any(Object),
        expect.any(Object),
      ),
    );

    expect(createFileAsync).toHaveBeenCalledTimes(1);
    expect(deleteFileAsync).toHaveBeenCalledTimes(1);
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledTimes(1);
    expect(args.optimisticallyInsertCreatedFile).toHaveBeenCalledWith(
      expect.objectContaining({
        content: '<main data-version="one"></main>',
      }),
    );
    expect(args.duplicateRecoveryRef.current.size).toBe(0);
  });

  it("reconciles a delayed persisted row without creating a second copy", async () => {
    let cached: unknown;
    let invalidationCount = 0;
    let requestedContent = "";
    let visibleOnServer = false;
    const queryClient = {
      getQueryData: vi.fn(() => cached),
      invalidateQueries: vi.fn().mockImplementation(async () => {
        invalidationCount += 1;
        if (invalidationCount === 2) {
          cached = {
            files: [
              {
                id: "copy-1",
                filename: "index-copy.html",
                fileType: "html",
                content: requestedContent,
              },
            ],
          };
        }
      }),
      setQueryData: vi.fn(),
    };
    const createFileAsync = vi
      .fn()
      .mockImplementation(async ({ content }: { content: string }) => {
        requestedContent = content;
        return {};
      });
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
      queryClient: queryClient as unknown as DuplicateScreenArgs["queryClient"],
    });

    sourceRead.get = () => ({
      files: visibleOnServer
        ? [
            {
              id: "copy-1",
              filename: "index-copy.html",
              fileType: "html",
              content: requestedContent,
            },
          ]
        : [],
    });
    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining("no persisted file could be reconciled"),
      ),
    );
    expect(args.duplicateRecoveryRef.current.get("index-copy.html")).toEqual(
      expect.objectContaining({ sourceScreenId: "source" }),
    );

    visibleOnServer = true;
    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(args.focusCreatedScreen).toHaveBeenCalledWith(
        "copy-1",
        expect.any(Object),
        expect.any(Object),
      ),
    );

    expect(createFileAsync).toHaveBeenCalledTimes(1);
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledTimes(1);
  });

  it("reserves distinct filenames while duplicate creates are in flight", async () => {
    const resolvers: Array<(value: { id: string }) => void> = [];
    const createFileAsync = vi.fn().mockImplementation(
      ({ filename }: { filename: string }) =>
        new Promise<{ id: string }>((resolve) => {
          resolvers.push(() => resolve({ id: filename }));
        }),
    );
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
    });

    runDuplicateScreen(args, "source");
    runDuplicateScreen(args, "source");

    expect(createFileAsync).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ filename: "index-copy.html" }),
    );
    expect(createFileAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ filename: "index-copy-2.html" }),
    );

    resolvers.reverse().forEach((resolve) => resolve({ id: "copy" }));
    await vi.waitFor(() =>
      expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledTimes(2),
    );
    expect(
      (args.focusCreatedScreen as any).mock.calls
        .map(([, geometry]: [string, { z?: number }]) => geometry.z)
        .sort((left: number, right: number) => left - right),
    ).toEqual([1, 2]);
    const geometries = (args.writeFrameGeometrySnapshot as any).mock.calls.map(
      ([geometry]: [Record<string, { x: number }>]) =>
        Object.values(geometry)
          .filter((value) => value.x !== 0)
          .slice(-1)[0],
    );
    expect(
      geometries
        .map((geometry: { x: number }) => geometry.x)
        .sort((left: number, right: number) => left - right),
    ).toEqual([696, 1392]);
    const frames = (args.designDataJsonRef.current as any).canvasFrames;
    expect([
      frames["index-copy.html"].z,
      frames["index-copy-2.html"].z,
    ]).toEqual([1, 2]);
  });

  it("merges the latest screen movement when create-file settles", async () => {
    let resolveCreate!: (value: { id: string }) => void;
    const createFileAsync = vi.fn(
      () =>
        new Promise<{ id: string }>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const files = [
      {
        id: "source",
        filename: "source.html",
        fileType: "html",
        content: "<main>source</main>",
        createdAt: "",
        updatedAt: "",
      },
      {
        id: "other",
        filename: "other.html",
        fileType: "html",
        content: "<main>other</main>",
        createdAt: "",
        updatedAt: "",
      },
    ];
    const initial = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      other: { x: 376, y: 0, width: 320, height: 240, z: 1 },
    };
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as unknown as DuplicateScreenArgs["createFileAsync"],
      files,
      overviewScreens: [{ id: "source" }, { id: "other" }] as any,
      designDataJsonRef: { current: { canvasFrames: initial } },
      liveFrameGeometryRef: { current: initial },
    });

    const duplicate = runDuplicateScreen(args, "source");
    const movedOther = { ...initial.other, x: 1500, y: 360 };
    args.designDataJsonRef.current = {
      canvasFrames: { ...initial, other: movedOther },
    };
    args.liveFrameGeometryRef.current = {
      ...initial,
      other: movedOther,
    };
    resolveCreate({ id: "copy" });
    await duplicate;

    expect(args.writeFrameGeometrySnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({ other: { ...movedOther, z: 2 } }),
    );
    const operations = (args.updateDesignAsync as any).mock.calls.at(-1)?.[0]
      .dataOperations as Array<{ path: string[] }>;
    expect(
      operations.find((operation) => operation.path[1] === "other")?.path,
    ).toEqual(["canvasFrames", "other", "z"]);
  });

  it("does not report success when metadata persistence fails", async () => {
    const args = duplicateArgs({
      updateDesignAsync: vi
        .fn()
        .mockRejectedValue(new Error("metadata write failed")),
    });

    runDuplicateScreen(args, "source");
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("metadata write failed"),
    );
    expect(args.optimisticallyInsertCreatedFile).not.toHaveBeenCalled();
    expect(args.focusCreatedScreen).not.toHaveBeenCalled();
    expect(args.recordFileCreationHistoryEntry).not.toHaveBeenCalled();
  });

  it("restores existing screen stacking when duplicate metadata fails", async () => {
    const files = ["a", "b", "c"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: `<main>${id}</main>`,
      createdAt: "",
      updatedAt: "",
    }));
    const geometry = {
      a: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      b: { x: 376, y: 0, width: 320, height: 240, z: 1 },
      c: { x: 752, y: 0, width: 320, height: 240, z: 2 },
    };
    const liveFrameGeometryRef = { current: geometry };
    const writeFrameGeometrySnapshot = vi.fn();
    let args: DuplicateScreenArgs;
    args = duplicateArgs({
      files,
      overviewScreens: files.map(({ id }) => ({ id })) as any,
      designDataJsonRef: { current: { canvasFrames: geometry } },
      liveFrameGeometryRef,
      writeFrameGeometrySnapshot,
      updateDesignAsync: vi.fn(async () => {
        const current = args.designDataJsonRef.current
          .canvasFrames as typeof geometry;
        const movedC = { ...current.c, x: 1500, y: 360 };
        args.designDataJsonRef.current = {
          canvasFrames: { ...current, c: movedC },
        };
        liveFrameGeometryRef.current = {
          ...liveFrameGeometryRef.current,
          c: movedC,
        };
        throw new Error("metadata write failed");
      }),
    });

    await runDuplicateScreen(args, "a");

    expect(writeFrameGeometrySnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({
        a: expect.objectContaining({ z: 0 }),
        b: expect.objectContaining({ z: 1 }),
        c: expect.objectContaining({ x: 1500, y: 360, z: 2 }),
      }),
    );
    expect(writeFrameGeometrySnapshot.mock.lastCall).toHaveLength(1);
    expect(writeFrameGeometrySnapshot.mock.lastCall?.[0]).not.toHaveProperty(
      "copy",
    );
    expect(args.recordFileCreationHistoryEntry).not.toHaveBeenCalled();
  });

  it("looks for a copy whose create response was lost before making another, and records the name it was saved under", async () => {
    let savedContent = "";
    let saved = false;
    const createFileAsync = vi
      .fn()
      .mockImplementation(async ({ content }: { content: string }) => {
        // Another tab took index-copy.html first, so the server saved this
        // copy under the next free name, then the response was lost.
        savedContent = content;
        saved = true;
        throw new TypeError("Failed to fetch");
      });
    const args = duplicateArgs({
      files: [
        {
          id: "source",
          filename: "index.html",
          fileType: "html",
          content: '<main data-agent-native-node-id="source-root"></main>',
          createdAt: "",
          updatedAt: "",
        },
      ],
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
    });
    sourceRead.get = () => ({
      files: saved
        ? [
            {
              id: "theirs",
              filename: "index-copy.html",
              fileType: "html",
              content: '<main data-agent-native-node-id="their-root"></main>',
            },
            {
              id: "mine",
              filename: "index-copy-2.html",
              fileType: "html",
              content: savedContent,
            },
          ]
        : [],
    });

    await runDuplicateScreen(args, "source");

    expect(toast.error).not.toHaveBeenCalled();
    expect(createFileAsync).toHaveBeenCalledTimes(1);
    expect(args.duplicateRecoveryRef.current.size).toBe(0);
    expect(args.focusCreatedScreen).toHaveBeenCalledWith(
      "mine",
      expect.any(Object),
      expect.any(Object),
    );
    expect(args.optimisticallyInsertCreatedFile).toHaveBeenCalledWith(
      expect.objectContaining({
        fileId: "mine",
        filename: "index-copy-2.html",
      }),
    );
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        createdFileId: "mine",
        filename: "index-copy-2.html",
      }),
    );
  });

  it("reports a lost create of a screen without node ids and copies current markup next time", async () => {
    const sent: string[] = [];
    const createFileAsync = vi
      .fn()
      .mockImplementationOnce(async ({ content }: { content: string }) => {
        sent.push(content);
        throw new TypeError("Failed to fetch");
      })
      .mockImplementationOnce(async ({ content }: { content: string }) => {
        sent.push(content);
        return { id: "copy", filename: "index-copy.html" };
      });
    let current = "<main>old</main>";
    const args = duplicateArgs({
      files: [
        {
          id: "source",
          filename: "index.html",
          fileType: "html",
          content: current,
          createdAt: "",
          updatedAt: "",
        },
      ],
      getCurrentScreenContentForDuplicate: () => current,
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
    });
    // Another tab's copy made at the same moment has the same markup, so
    // the lost copy can't be told from it and isn't looked for.
    sourceRead.get = () => ({
      files: [
        {
          id: "theirs",
          filename: "index-copy.html",
          fileType: "html",
          content: "<main>old</main>",
        },
      ],
    });

    await runDuplicateScreen(args, "source", {
      mode: "cmd-d",
      historyBatchId: "uncertain",
      duplicateStackSourceIds: ["source", "neighbor"],
    });
    expect(toast.error).toHaveBeenCalledWith("Failed to fetch");
    expect(args.duplicateRecoveryRef.current.size).toBe(0);
    expect(args.pendingDuplicateFilenamesRef.current.size).toBe(0);

    current = "<main>NEW</main>";
    await runDuplicateScreen(args, "source");

    expect(sent).toEqual(["<main>old</main>", "<main>NEW</main>"]);
  });

  it("records the saved name when a retry finds the copy it already made", async () => {
    const createFileAsync = vi.fn();
    const args = duplicateArgs({
      createFileAsync:
        createFileAsync as DuplicateScreenArgs["createFileAsync"],
      duplicateRecoveryRef: {
        current: new Map([
          [
            "index-copy.html",
            {
              sourceScreenId: "source",
              fileId: "mine",
              content: "<main></main>",
              fileType: "html",
              knownFileIds: ["source"],
            },
          ],
        ]),
      },
      pendingDuplicateFilenamesRef: { current: new Set(["index-copy.html"]) },
    });
    sourceRead.get = () => ({
      files: [
        { id: "source", filename: "index.html", fileType: "html" },
        { id: "mine", filename: "index-copy-2.html", fileType: "html" },
      ],
    });

    await runDuplicateScreen(args, "source");

    expect(createFileAsync).not.toHaveBeenCalled();
    expect(args.recordFileCreationHistoryEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        createdFileId: "mine",
        filename: "index-copy-2.html",
      }),
    );
  });
});

describe("duplicate stack history", () => {
  it("changes only z while preserving concurrent frame movement", () => {
    const current = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      other: { x: 1600, y: 360, width: 320, height: 240, z: 1 },
    };
    const replayed = applyDuplicateStackHistoryChange(
      current,
      { before: { other: 1 }, after: { other: 2 } },
      "redo",
    );

    expect(replayed.staleFrameIds).toEqual([]);
    expect(replayed.geometryById.other).toEqual({
      x: 1600,
      y: 360,
      width: 320,
      height: 240,
      z: 2,
    });
    expect(replayed.geometryById.source).toBe(current.source);
  });

  it("skips a deleted stack id without recreating a ghost frame", () => {
    const current = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
    };
    const replayed = applyDuplicateStackHistoryChange(
      current,
      { before: { deleted: 0 }, after: { deleted: 1 } },
      "redo",
    );

    expect(replayed.staleFrameIds).toEqual(["deleted"]);
    expect(replayed.geometryById).toBe(current);
    expect(replayed.geometryById).not.toHaveProperty("deleted");
  });

  it("skips a stack rewrite after a concurrent z-order change", () => {
    const current = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      other: { x: 376, y: 0, width: 320, height: 240, z: 8 },
    };
    const replayed = applyDuplicateStackHistoryChange(
      current,
      { before: { other: 1 }, after: { other: 2 } },
      "undo",
    );

    expect(replayed.staleFrameIds).toEqual(["other"]);
    expect(replayed.geometryById).toBe(current);
  });

  it("remaps duplicate history keys when a deleted screen is recreated", () => {
    const remapped = remapFileCreationHistoryEntryIds(
      {
        filename: "copy.html",
        content: "",
        fileType: "html",
        createdFileId: "old-copy",
        duplicateStack: {
          before: { "old-copy": 1, other: 2 },
          after: { "old-copy": 2, other: 3 },
        },
      },
      new Map([["old-copy", "restored-copy"]]),
    );

    expect(remapped.createdFileId).toBe("restored-copy");
    expect(remapped.duplicateStack).toEqual({
      before: { "restored-copy": 1, other: 2 },
      after: { "restored-copy": 2, other: 3 },
    });
  });

  it("reconciles rapid duplicate undos and trusts persisted z over a stale live ref", () => {
    const deletedFiles: Array<{
      files: any[];
      onMutationSettled: (deleted: any[], failed: any[]) => void;
    }> = [];
    const copy1 = {
      id: "copy1",
      filename: "copy1.html",
      fileType: "html",
      content: "",
    };
    const copy2 = {
      id: "copy2",
      filename: "copy2.html",
      fileType: "html",
      content: "",
    };
    const entry1 = {
      filename: copy1.filename,
      content: copy1.content,
      fileType: copy1.fileType,
      createdFileId: copy1.id,
      duplicateStack: { before: { other: 1 }, after: { other: 2 } },
    };
    const entry2 = {
      filename: copy2.filename,
      content: copy2.content,
      fileType: copy2.fileType,
      createdFileId: copy2.id,
      duplicateStack: {
        before: { copy1: 1, other: 2 },
        after: { copy1: 2, other: 3 },
      },
    };
    const geometry = {
      source: { x: 0, y: 0, width: 320, height: 240, z: 0 },
      other: { x: 376, y: 0, width: 320, height: 240, z: 3 },
    };
    const fileCreationUndoStackRef = { current: [entry1, entry2] };
    const fileCreationRedoStackRef = { current: [] as (typeof entry1)[] };
    const historyOrderRef = {
      current: ["file-created", "file-created"],
    };
    const designDataJsonRef: { current: Record<string, unknown> } = {
      current: { canvasFrames: geometry },
    };
    const liveFrameGeometryRef: { current: Record<string, FrameGeometry> } = {
      current: {
        ...geometry,
        copy1: { x: 696, y: 0, width: 320, height: 240, z: 2 },
        copy2: { x: 1392, y: 0, width: 320, height: 240, z: 3 },
      },
    };
    const writeFrameGeometrySnapshot = vi.fn();
    const ref = <T>(current: T) => ({ current });
    const args = {
      activeEditorDragRef: ref(false),
      activeFile: { id: "source", filename: "source.html", content: "" },
      canEditDesign: true,
      designDataJsonRef,
      fileCreationUndoStackRef,
      fileCreationRedoStackRef,
      fileHistoryMutationPendingRef: ref(false),
      files: [copy1, copy2],
      historyOrderRef,
      id: "design-1",
      liveFrameGeometryRef,
      pendingLiveNonStyleUndoStackRef: ref([]),
      pendingVisualStyleUndoStackRef: ref([]),
      performDeleteFiles: vi.fn((files: any[], options: any) => {
        deletedFiles.push({
          files,
          onMutationSettled: options.onMutationSettled,
        });
      }),
      redoOrderRef: ref([]),
      syncUndoRedoState: vi.fn(),
      t: (key: string) => key,
      undoManagerRef: ref(null),
      viewModeRef: ref("overview"),
      writeFrameGeometrySnapshot,
    };

    runUndo(args as any);
    runUndo(args as any);
    expect(deletedFiles).toHaveLength(1);
    const movedOther = { ...geometry.other, x: 1600, y: 360 };
    designDataJsonRef.current = {
      canvasFrames: { ...geometry, other: movedOther },
    };
    liveFrameGeometryRef.current = {
      ...liveFrameGeometryRef.current,
      other: movedOther,
    };

    deletedFiles[0]!.onMutationSettled(deletedFiles[0]!.files, []);
    expect(writeFrameGeometrySnapshot).toHaveBeenCalledTimes(1);
    expect(writeFrameGeometrySnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({ other: { ...movedOther, z: 2 } }),
    );
    expect(writeFrameGeometrySnapshot.mock.lastCall?.[0]).not.toHaveProperty(
      "copy2",
    );

    designDataJsonRef.current = {
      canvasFrames: {
        source: geometry.source,
        other: { ...movedOther, z: 2 },
        copy1: { x: 696, y: 0, width: 320, height: 240, z: 1 },
      },
    };
    liveFrameGeometryRef.current = {
      source: geometry.source,
      other: { ...movedOther, z: 2 },
      copy1: { x: 696, y: 0, width: 320, height: 240, z: 1 },
    };

    runUndo(args as any);
    expect(deletedFiles).toHaveLength(2);
    deletedFiles[1]!.onMutationSettled(deletedFiles[1]!.files, []);

    expect(writeFrameGeometrySnapshot).toHaveBeenCalledTimes(2);
    expect(writeFrameGeometrySnapshot.mock.lastCall?.[0]).toMatchObject({
      other: { ...movedOther, z: 1 },
    });
  });

  it("restores a screen-creation undo when its async delete fails", () => {
    const file = {
      id: "copy",
      filename: "copy.html",
      fileType: "html",
      content: "",
    };
    const entry = {
      filename: file.filename,
      content: file.content,
      fileType: file.fileType,
      createdFileId: file.id,
    };
    const fileCreationUndoStackRef = { current: [entry] };
    const fileCreationRedoStackRef = { current: [] as (typeof entry)[] };
    const historyOrderRef = { current: ["file-created"] };
    const redoOrderRef = { current: [] as string[] };
    const fileHistoryMutationPendingRef = { current: false };
    const deleteSettlements: Array<(deleted: any[], failed: any[]) => void> =
      [];
    const args = {
      activeEditorDragRef: ref(false),
      activeFile: null,
      canEditDesign: true,
      designDataJsonRef: ref({}),
      fileCreationRedoStackRef,
      fileCreationUndoStackRef,
      fileHistoryMutationPendingRef,
      files: [file],
      historyOrderRef,
      id: "design-1",
      liveFrameGeometryRef: ref({}),
      pendingLiveNonStyleUndoStackRef: ref([]),
      pendingVisualStyleUndoStackRef: ref([]),
      performDeleteFiles: vi.fn((_files: any[], options: any) => {
        deleteSettlements.push(options.onMutationSettled);
      }),
      redoOrderRef,
      syncUndoRedoState: vi.fn(),
      t: (key: string) => key,
      undoManagerRef: ref(null),
      viewModeRef: ref("overview"),
      writeFrameGeometrySnapshot: vi.fn(),
    };

    runUndo(args as any);
    expect(fileCreationUndoStackRef.current).toEqual([]);
    expect(fileCreationRedoStackRef.current).toEqual([entry]);
    expect(fileHistoryMutationPendingRef.current).toBe(true);

    deleteSettlements[0]!([], [file]);

    expect(fileCreationUndoStackRef.current).toEqual([entry]);
    expect(fileCreationRedoStackRef.current).toEqual([]);
    expect(historyOrderRef.current).toEqual(["file-created"]);
    expect(redoOrderRef.current).toEqual([]);
    expect(fileHistoryMutationPendingRef.current).toBe(false);

    runUndo(args as any);
    expect(args.performDeleteFiles).toHaveBeenCalledTimes(2);
  });

  it("serializes async creation undo before recording and undoing a newer create", () => {
    const files = ["a1", "a2", "b", "c"].map((id) => ({
      id,
      filename: `${id}.html`,
      fileType: "html",
      content: "",
    }));
    const [a1, a2, b, c] = files;
    const entries: FileCreationHistoryEntry[] = files.map((file) => ({
      filename: file!.filename,
      content: file!.content,
      fileType: file!.fileType,
      createdFileId: file!.id,
      ...(file!.id.startsWith("a") ? { historyBatchId: "batch-a" } : {}),
    }));
    const [a1Entry, a2Entry, bEntry, cEntry] = entries;
    const fileCreationUndoStackRef = {
      current: [a1Entry!, a2Entry!, bEntry!],
    };
    const fileCreationRedoStackRef = {
      current: [] as FileCreationHistoryEntry[],
    };
    const historyOrderRef = { current: ["file-created", "file-created"] };
    const redoOrderRef = { current: [] as string[] };
    const fileHistoryMutationPendingRef = { current: false };
    const settlements: Array<(deleted: any[], failed: any[]) => void> = [];
    const deleteCalls: any[][] = [];
    const pendingNewEntries = [cEntry!];
    const args = {
      activeEditorDragRef: ref(false),
      activeFile: null,
      canEditDesign: true,
      designDataJsonRef: ref({}),
      fileCreationRedoStackRef,
      fileCreationUndoStackRef,
      fileHistoryMutationPendingRef,
      files,
      historyOrderRef,
      id: "design-1",
      liveFrameGeometryRef: ref({}),
      onFileHistoryMutationSettled: () => {
        for (const entry of pendingNewEntries.splice(0)) {
          const inserted = insertFileCreationHistoryEntry(
            fileCreationUndoStackRef.current,
            entry,
          );
          fileCreationUndoStackRef.current = inserted.stack;
          if (!inserted.continuesBatch) {
            fileCreationRedoStackRef.current = [];
            redoOrderRef.current = [];
            historyOrderRef.current = [
              ...historyOrderRef.current,
              "file-created",
            ];
          }
        }
      },
      pendingLiveNonStyleUndoStackRef: ref([]),
      pendingVisualStyleUndoStackRef: ref([]),
      performDeleteFiles: vi.fn((deleted: any[], options: any) => {
        deleteCalls.push(deleted);
        settlements.push(options.onMutationSettled);
      }),
      redoOrderRef,
      syncUndoRedoState: vi.fn(),
      t: (key: string) => key,
      undoManagerRef: ref(null),
      viewModeRef: ref("overview"),
      writeFrameGeometrySnapshot: vi.fn(),
    };

    runUndo(args as any);
    expect(fileHistoryMutationPendingRef.current).toBe(true);
    expect(fileCreationUndoStackRef.current).toEqual([a1Entry, a2Entry]);
    runUndo(args as any);
    expect(args.performDeleteFiles).toHaveBeenCalledTimes(1);

    settlements[0]!([], [b]);
    expect(fileCreationUndoStackRef.current).toEqual([
      a1Entry,
      a2Entry,
      bEntry,
      cEntry,
    ]);
    expect(historyOrderRef.current).toEqual([
      "file-created",
      "file-created",
      "file-created",
    ]);
    expect(fileHistoryMutationPendingRef.current).toBe(false);

    runUndo(args as any);
    expect(args.performDeleteFiles).toHaveBeenLastCalledWith(
      [c],
      expect.any(Object),
    );
    settlements[1]!([c], []);
    runUndo(args as any);
    expect(args.performDeleteFiles).toHaveBeenLastCalledWith(
      [b],
      expect.any(Object),
    );
    settlements[2]!([b], []);
    runUndo(args as any);
    expect(args.performDeleteFiles).toHaveBeenLastCalledWith(
      [a1, a2],
      expect.any(Object),
    );
    settlements[3]!([a1, a2], []);
  });

  it("retries a partial batch undo without losing sequential stack deltas", () => {
    const first = {
      id: "copy-1",
      filename: "copy-1.html",
      fileType: "html",
      content: "",
    };
    const second = {
      id: "copy-2",
      filename: "copy-2.html",
      fileType: "html",
      content: "",
    };
    const firstEntry = {
      filename: first.filename,
      content: first.content,
      fileType: first.fileType,
      createdFileId: first.id,
      historyBatchId: "duplicate-1",
      duplicateStack: { before: { peer: 1 }, after: { peer: 2 } },
    };
    const secondEntry = {
      filename: second.filename,
      content: second.content,
      fileType: second.fileType,
      createdFileId: second.id,
      historyBatchId: "duplicate-1",
      duplicateStack: {
        before: { [first.id]: 2, peer: 2 },
        after: { [first.id]: 3, peer: 3 },
      },
    };
    const geometry = {
      peer: { x: 752, y: 0, width: 320, height: 240, z: 3 },
      [first.id]: { x: 0, y: 0, width: 320, height: 240, z: 2 },
      [second.id]: { x: 376, y: 0, width: 320, height: 240, z: 3 },
    };
    const designDataJsonRef = ref({ canvasFrames: geometry });
    const writeFrameGeometrySnapshot = vi.fn();
    const fileCreationUndoStackRef = {
      current: [firstEntry, secondEntry],
    };
    const fileCreationRedoStackRef = { current: [] as (typeof firstEntry)[] };
    const historyOrderRef = { current: ["file-created"] };
    const redoOrderRef = { current: [] as string[] };
    const fileHistoryMutationPendingRef = { current: false };
    const settleDeletes: Array<(deleted: any[], failed: any[]) => void> = [];
    const args = {
      activeEditorDragRef: ref(false),
      activeFile: null,
      canEditDesign: true,
      designDataJsonRef,
      fileCreationRedoStackRef,
      fileCreationUndoStackRef,
      fileHistoryMutationPendingRef,
      files: [first, second],
      historyOrderRef,
      id: "design-1",
      liveFrameGeometryRef: ref({}),
      pendingLiveNonStyleUndoStackRef: ref([]),
      pendingVisualStyleUndoStackRef: ref([]),
      performDeleteFiles: vi.fn((_files: any[], options: any) => {
        settleDeletes.push(options.onMutationSettled);
      }),
      redoOrderRef,
      syncUndoRedoState: vi.fn(),
      t: (key: string) => key,
      undoManagerRef: ref(null),
      viewModeRef: ref("overview"),
      writeFrameGeometrySnapshot,
    };

    runUndo(args as any);
    settleDeletes[0]!([first], [second]);

    expect(fileCreationUndoStackRef.current).toEqual([
      expect.objectContaining({ filename: secondEntry.filename }),
    ]);
    expect(fileCreationUndoStackRef.current[0]).not.toHaveProperty(
      "historyBatchId",
    );
    expect(fileCreationRedoStackRef.current).toEqual([
      { ...firstEntry, duplicateStackUndoSettled: true },
    ]);
    expect(historyOrderRef.current).toEqual(["file-created"]);
    expect(redoOrderRef.current).toEqual(["file-created"]);
    expect(writeFrameGeometrySnapshot).toHaveBeenLastCalledWith({
      peer: geometry.peer,
      [second.id]: geometry[second.id],
    });
    expect(fileHistoryMutationPendingRef.current).toBe(false);

    designDataJsonRef.current = {
      canvasFrames: writeFrameGeometrySnapshot.mock.lastCall?.[0],
    };
    runUndo(args as any);
    expect(settleDeletes).toHaveLength(2);
    settleDeletes[1]!([second], []);

    expect(writeFrameGeometrySnapshot).toHaveBeenLastCalledWith({
      peer: { ...geometry.peer, z: 1 },
    });
    const { historyBatchId: _batchId, ...separateSecondEntry } = secondEntry;
    expect(fileCreationRedoStackRef.current).toEqual([
      {
        ...firstEntry,
        duplicateStackUndoSettled: true,
        duplicateStackUndoApplied: true,
      },
      {
        ...separateSecondEntry,
        duplicateStackUndoSettled: true,
        duplicateStackUndoApplied: true,
      },
    ]);
  });
});
