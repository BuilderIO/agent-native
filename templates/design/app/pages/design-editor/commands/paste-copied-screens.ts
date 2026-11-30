import { useActionMutation } from "@agent-native/core/client/hooks";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { toast } from "sonner";

import type { VisibleCanvasRect } from "@/components/design/multi-screen/types";
import type { ElementInfo } from "@/components/design/types";
import type { DesignClipboardScreenEntry } from "@/lib/design-import";
import {
  nextDuplicatedFilename,
  normalizedDesignFileType,
  reassignDuplicatedNodeIds,
} from "@/pages/design-editor/canvas-primitive-insert";
import { savedFilenameFromResult } from "@/pages/design-editor/commands/file-creation-recovery";
import {
  resolveCopiedScreenSourceFrame,
  resolveScreenViewPastePositions,
} from "@/pages/design-editor/commands/paste-view-position";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import { getCanvasFrameGeometry } from "@/pages/design-editor/design-data-geometry-utils";
import type { FileCreationHistoryEntry } from "@/pages/design-editor/history";
import { getAllScreenFrameEntries } from "@/pages/design-editor/overview-camera";
import type { DesignFile, DesignTool } from "@/pages/design-editor/types";

let pasteScreensBatchSequence = 0;

export interface PasteCopiedScreensArgs {
  canEditDesign: boolean;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  createFileMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "create-file">
  >;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  files: DesignFile[];
  getVisibleCanvasRect: () => VisibleCanvasRect | null;
  id: string | undefined;
  overviewScreens: OverviewScreen[];
  pasteCascadeRef: RefObject<number>;
  queryClient: QueryClient;
  queueFrameGeometrySave: (geometryById: CanvasFrameGeometryById) => void;
  recordFileCreationHistoryEntry: (entry: FileCreationHistoryEntry) => void;
  setActiveFileId: Dispatch<SetStateAction<string | null>>;
  setActiveTool: Dispatch<SetStateAction<DesignTool>>;
  setOverviewSelectedScreenIds: Dispatch<SetStateAction<string[]>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  setViewMode: Dispatch<SetStateAction<"single" | "overview">>;
  t: (key: string, options?: Record<string, unknown>) => string;
  viewModeRef: RefObject<"single" | "overview">;
}

export function runPasteCopiedScreens(
  {
    canEditDesign,
    canvasFrameGeometryById,
    createFileMutation,
    designDataJsonRef,
    files,
    getVisibleCanvasRect,
    id,
    overviewScreens,
    pasteCascadeRef,
    queryClient,
    queueFrameGeometrySave,
    recordFileCreationHistoryEntry,
    setActiveFileId,
    setActiveTool,
    setOverviewSelectedScreenIds,
    setSelectedElement,
    setSelectedLayerIdsState,
    setViewMode,
    t,
    viewModeRef,
  }: PasteCopiedScreensArgs,
  screens: DesignClipboardScreenEntry[],
  position?: { x: number; y: number },
) {
  if (!id || !canEditDesign || screens.length === 0) return;
  const pasteOffset = 32 + pasteCascadeRef.current * 16;
  const currentFrames = getAllScreenFrameEntries({
    overviewScreens,
    canvasFrameGeometryById,
  });
  const sourceFrames = screens.map((screen) =>
    resolveCopiedScreenSourceFrame(screen, currentFrames),
  );
  const viewPositions = position
    ? null
    : resolveScreenViewPastePositions({
        visibleRect:
          viewModeRef.current === "overview" ? getVisibleCanvasRect() : null,
        sourceFrames,
        cascadeOffset: pasteCascadeRef.current * 16,
      });
  pasteCascadeRef.current += 1;
  pasteScreensBatchSequence += 1;
  const historyBatchId = `paste-screens-${pasteScreensBatchSequence}`;
  const pastedFrames: CanvasFrameGeometryById = {};
  // `mutate()` runs its callbacks for the latest call only, so each screen
  // needs its own `mutateAsync` promise.
  const creations = screens.map(async (screen, index) => {
    const filename = nextDuplicatedFilename(files, screen.filename);
    const content = reassignDuplicatedNodeIds(screen.content);
    const fileType = normalizedDesignFileType(screen.fileType ?? "html");
    const sourceFrame = sourceFrames[index];
    try {
      const result = (await createFileMutation.mutateAsync({
        designId: id,
        filename,
        content,
        fileType,
        ...(screen.frameType ? { frameType: screen.frameType } : {}),
        ifNameTaken: "next-free",
      } as Parameters<typeof createFileMutation.mutateAsync>[0])) as unknown as
        | Record<string, unknown>
        | null
        | undefined;
      void queryClient.invalidateQueries({
        queryKey: ["action", "get-design"],
      });
      const nextId = typeof result?.id === "string" ? result.id : null;
      if (!nextId) return null;
      const geometry = {
        ...screen.canvasFrame,
        x: position
          ? position.x + index * 16
          : viewPositions
            ? viewPositions[index]!.x
            : (sourceFrame?.x ?? 0) + pasteOffset,
        y: position
          ? position.y + index * 16
          : viewPositions
            ? viewPositions[index]!.y
            : (sourceFrame?.y ?? 0) + pasteOffset,
      };
      pastedFrames[nextId] = geometry;
      queueFrameGeometrySave({
        ...getCanvasFrameGeometry(designDataJsonRef.current),
        ...pastedFrames,
      });
      recordFileCreationHistoryEntry({
        filename: savedFilenameFromResult(result, filename),
        content,
        fileType,
        createdFileId: nextId,
        geometry,
        historyBatchId,
      });
      return nextId;
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("designEditor.toasts.screenDuplicateError"),
      );
      return null;
    }
  });
  return Promise.all(creations).then((createdIds) => {
    const pastedIds = createdIds.filter((nextId) => nextId !== null);
    const lastId = pastedIds[pastedIds.length - 1];
    if (!lastId) return;
    setActiveFileId(lastId);
    setActiveTool("move");
    setSelectedElement(null);
    setSelectedLayerIdsState(pastedIds);
    viewModeRef.current = "overview";
    setViewMode("overview");
    setOverviewSelectedScreenIds(pastedIds);
  });
}
