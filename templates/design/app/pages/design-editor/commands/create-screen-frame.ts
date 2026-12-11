import { useActionMutation } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type { QueryClient } from "@tanstack/react-query";
import type { RefObject } from "react";

import { trace } from "@/components/design/design-trace";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import { prettyScreenName } from "@/lib/screen-names";
import {
  blankScreenHtml,
  nextBlankScreenFilename,
} from "@/pages/design-editor/canvas-primitive-insert";
import { savedFilenameFromResult } from "@/pages/design-editor/commands/file-creation-recovery";
import { getCanvasFrameGeometry } from "@/pages/design-editor/design-data-geometry-utils";
import type { FileCreationHistoryEntry } from "@/pages/design-editor/history";
import type { DesignFile } from "@/pages/design-editor/types";

export interface CreateScreenFrameArgs {
  canEditDesign: boolean;
  createFileMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "create-file">
  >;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  files: DesignFile[];
  focusCreatedScreen: (screenId: string, geometry: FrameGeometry) => void;
  id: string | undefined;
  locallyPinnedHeightIdsRef: RefObject<Set<string>>;
  pendingBlankScreenFilenamesRef: RefObject<Set<string>>;
  optimisticallyInsertCreatedFile: (args: {
    fileId: string;
    filename: string;
    fileType: DesignFile["fileType"];
    content: string;
    result?: Record<string, unknown> | null;
  }) => void;
  queryClient: QueryClient;
  recordFileCreationHistoryEntry: (entry: FileCreationHistoryEntry) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  writeFrameGeometrySnapshot: (
    geometryById: CanvasFrameGeometryById,
    options?: { syncViewportFrameIds?: string[]; pinHeightFrameIds?: string[] },
  ) => void;
}

export function runCreateScreenFrame(
  {
    canEditDesign,
    createFileMutation,
    designDataJsonRef,
    files,
    focusCreatedScreen,
    id,
    locallyPinnedHeightIdsRef,
    optimisticallyInsertCreatedFile,
    pendingBlankScreenFilenamesRef,
    queryClient,
    recordFileCreationHistoryEntry,
    t,
    writeFrameGeometrySnapshot,
  }: CreateScreenFrameArgs,
  geometry: { x: number; y: number; width: number; height: number },
) {
  if (!id || !canEditDesign) return;
  const pendingFilenames = pendingBlankScreenFilenamesRef.current;
  const filename = nextBlankScreenFilename(files, pendingFilenames);
  pendingFilenames.add(filename);
  const content = blankScreenHtml(prettyScreenName(filename));
  const nextGeometry = {
    x: Math.round(geometry.x),
    y: Math.round(geometry.y),
    width: Math.max(64, Math.round(geometry.width)),
    height: Math.max(64, Math.round(geometry.height)),
  };
  void createFileMutation
    .mutateAsync({
      designId: id,
      filename,
      content,
      fileType: "html",
      ifNameTaken: "next-free",
    } as Parameters<typeof createFileMutation.mutateAsync>[0])
    .then(
      (response: unknown) => {
        const result = response as Record<string, unknown> | null | undefined;
        const nextId = typeof result?.id === "string" ? result.id : null;
        const savedFilename = savedFilenameFromResult(result, filename);
        if (nextId) {
          optimisticallyInsertCreatedFile({
            fileId: nextId,
            filename: savedFilename,
            fileType: "html",
            content,
            result,
          });
          locallyPinnedHeightIdsRef.current.add(nextId);
          trace("screen", "pin-drawn-height", {
            fileId: nextId,
            height: nextGeometry.height,
            why: "a drawn size is deliberate; without this the device floor and content-fit pass override it",
          });
          writeFrameGeometrySnapshot(
            {
              ...getCanvasFrameGeometry(designDataJsonRef.current),
              [nextId]: nextGeometry,
            },
            {
              syncViewportFrameIds: [nextId],
              pinHeightFrameIds: [nextId],
            },
          );
          focusCreatedScreen(nextId, nextGeometry);
          recordFileCreationHistoryEntry({
            filename: savedFilename,
            createdFileId: nextId,
            content,
            fileType: "html",
            geometry: nextGeometry,
          });
        }
        if (!nextId) {
          void queryClient.invalidateQueries({
            queryKey: ["action", "get-design"],
          });
        }
      },
      (error: unknown) => {
        toast.add({
          type: "error",
          title:
            error instanceof Error
              ? error.message
              : t("designEditor.toasts.screenDuplicateError"),
        });
      },
    )
    .finally(() => {
      pendingFilenames.delete(filename);
    });
}
