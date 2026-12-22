import { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import {
  runDeleteFiles,
  type DeleteFilesArgs,
} from "@/pages/design-editor/commands/delete-files";
import type { UndoArgs } from "@/pages/design-editor/commands/undo";
import { runUndo } from "@/pages/design-editor/commands/undo";
import { applyDesignDataOperations } from "@/pages/design-editor/data-operations";
import { designMetadataQueryKey } from "@/pages/design-editor/design-query-key";
import type {
  ContentHistoryChange,
  FileDeletionHistoryEntry,
  FileDeletionHistorySnapshot,
} from "@/pages/design-editor/history";
import type { DesignFile } from "@/pages/design-editor/types";

vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({ toast: { info: vi.fn(), error: vi.fn() } }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

const ref = <T>(current: T) => ({ current });

it("restores both deleted screens into the surviving variant set", async () => {
  const screens = [
    { id: "a", variantId: "desktop", label: "A" },
    { id: "b", variantId: "tablet", label: "B" },
    { id: "c", variantId: "mobile", label: "C" },
  ];
  const file = (id: string): DesignFile => ({
    id,
    filename: `${id}.html`,
    content: `<main>${id}</main>`,
    fileType: "html",
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
  });
  const snapshot = (
    id: string,
    membershipScreens: typeof screens,
  ): FileDeletionHistorySnapshot => {
    const screen = screens.find((member) => member.id === id)!;
    return {
      ...file(id),
      screenMetadata: { title: `Screen ${id}` },
      variantMemberships: [
        {
          setId: "set",
          set: {
            id: "set",
            screenCount: membershipScreens.length,
            screens: membershipScreens,
          },
          screen,
          index: membershipScreens.findIndex((member) => member.id === id),
          originalScreenIds: membershipScreens.map((member) => member.id),
        },
      ],
    };
  };
  const deletionUndoStackRef = ref<FileDeletionHistoryEntry[]>([]);
  const deletionRedoStackRef = ref<FileDeletionHistoryEntry[]>([]);
  const fileHistoryMutationPendingRef = ref(false);
  const designDataJsonRef = ref<Record<string, unknown>>({
    canvasFrames: { b: { x: 400, y: 0, width: 800, height: 600 } },
    screenMetadata: { b: { title: "Surviving B" } },
    localhostScreens: {},
    designVariantSets: { set: { id: "set", screens } },
  });
  const createFileMutation = {
    mutateAsync: vi
      .fn()
      .mockResolvedValueOnce({ id: "restored-c" })
      .mockResolvedValueOnce({ id: "restored-a" }),
  };
  const queryClient = new QueryClient();
  const queryKey = designMetadataQueryKey("design");
  const cached = {
    files: screens.map((member) => file(member.id)),
    data: JSON.stringify({ ...designDataJsonRef.current, title: "Peer title" }),
  };
  queryClient.setQueryData(queryKey, cached);
  const historyOrderRef = ref<string[]>([]);
  const redoOrderRef = ref<string[]>([]);
  const args = {
    activeEditorDragRef: ref(false),
    activeFile: file("b"),
    applyDesignDataHistoryChanges: (
      changes: readonly ContentHistoryChange[],
      direction: "undo" | "redo",
    ) => {
      const operations = changes.flatMap(
        (change) => change.designDataChange?.[direction] ?? [],
      );
      designDataJsonRef.current = applyDesignDataOperations(
        designDataJsonRef.current,
        operations,
      );
      return true;
    },
    canEditDesign: true,
    clipboardPasteRedoStackRef: ref([]),
    clipboardPasteUndoStackRef: ref([]),
    contentHistorySelectionAfterRef: ref(new WeakMap()),
    contentRedoSelectionStackRef: ref([]),
    contentRedoStackRef: ref([]),
    contentUndoSelectionStackRef: ref([]),
    contentUndoStackRef: ref([]),
    createFileMutation,
    deleteFileMutation: { mutateAsync: vi.fn() },
    designDataJsonRef,
    fileCreationRedoStackRef: ref([]),
    fileCreationUndoStackRef: ref([]),
    fileDeletionRedoStackRef: deletionRedoStackRef,
    fileDeletionUndoStackRef: deletionUndoStackRef,
    fileHistoryMutationPendingRef,
    files: [file("b")],
    geometryRedoStackRef: ref([]),
    geometryUndoStackRef: ref([]),
    historyOrderRef,
    id: "design",
    localContentRedoStackRef: ref([]),
    localContentUndoStackRef: ref([]),
    pendingLiveNonStyleUndoStackRef: ref([]),
    pendingVisualStyleUndoStackRef: ref([]),
    queryClient,
    redoOrderRef,
    setActiveFileId: vi.fn(),
    setOverviewSelectedScreenIds: vi.fn(),
    setSelectedLayerIdsState: vi.fn(),
    syncUndoRedoState: vi.fn(),
    t: (key: string) => key,
    undoManagerRef: ref(null),
    viewModeRef: ref("overview"),
    writeFrameGeometrySnapshot: (geometryById: Record<string, unknown>) => {
      designDataJsonRef.current = {
        ...designDataJsonRef.current,
        canvasFrames: geometryById,
      };
    },
  } as unknown as UndoArgs;

  const variantMemberIds = () =>
    (
      designDataJsonRef.current as {
        designVariantSets: Record<string, { screens: { id: string }[] }>;
      }
    ).designVariantSets.set?.screens.map((screen) => screen.id);

  const removeScreen = async (id: string, members: typeof screens) => {
    const deletion = {
      ...args,
      files: members.map((member) => file(member.id)),
      canvasFrameGeometryById: {},
      clearRedoStacks: vi.fn(),
      latestClipboardMutationContentRef: ref(new Map()),
      setSelectedElement: vi.fn(),
      deleteFileMutation: {
        mutateAsync: vi.fn(async () => ({
          id,
          deleted: true,
          deletedFiles: [snapshot(id, members)],
        })),
      },
    } as unknown as DeleteFilesArgs;
    await runDeleteFiles(deletion, [file(id)], { recordDeletionHistory: true });
  };
  await removeScreen("a", screens);
  let finishRead: (() => void) | undefined;
  const pendingRead = queryClient.fetchQuery({
    queryKey,
    queryFn: () =>
      new Promise<typeof cached>((resolve) => {
        finishRead = () => resolve(cached);
      }),
  });
  await removeScreen("c", screens.slice(1));
  finishRead?.();
  await pendingRead;
  const current = queryClient.getQueryData<typeof cached>(queryKey);
  const cachedData = current && JSON.parse(current.data);
  expect(cachedData?.designVariantSets).toEqual({});
  expect(cachedData?.title).toBe("Peer title");

  runUndo(args);
  await vi.waitFor(() => expect(deletionRedoStackRef.current).toHaveLength(1));
  expect(variantMemberIds()).toEqual(["b", "restored-c"]);

  runUndo(args);
  await vi.waitFor(() => expect(deletionRedoStackRef.current).toHaveLength(2));

  const data = designDataJsonRef.current as {
    screenMetadata: Record<string, unknown>;
  };
  expect(data.screenMetadata).toMatchObject({
    b: { title: "Surviving B" },
    "restored-a": { title: "Screen a" },
    "restored-c": { title: "Screen c" },
  });
  expect(variantMemberIds()).toEqual(["restored-a", "b", "restored-c"]);
});
