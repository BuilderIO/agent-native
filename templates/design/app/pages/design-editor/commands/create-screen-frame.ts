import { useActionMutation } from "@agent-native/core/client/hooks";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import type { QueryClient } from "@tanstack/react-query";
import type { RefObject } from "react";
import { toast } from "sonner";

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
    queryClient,
    recordFileCreationHistoryEntry,
    t,
    writeFrameGeometrySnapshot,
  }: CreateScreenFrameArgs,
  geometry: { x: number; y: number; width: number; height: number },
) {
  if (!id || !canEditDesign) return;
  const filename = nextBlankScreenFilename(files);
  const content = blankScreenHtml(prettyScreenName(filename));
  const nextGeometry = {
    x: Math.round(geometry.x),
    y: Math.round(geometry.y),
    width: Math.max(64, Math.round(geometry.width)),
    height: Math.max(64, Math.round(geometry.height)),
  };
  // mutate() runs its callbacks only for the latest call; the promise settles
  // for every call.
  void createFileMutation
    .mutateAsync({
      designId: id,
      filename,
      content,
      fileType: "html",
      ifNameTaken: "next-free",
      // oxlint-disable-next-line typescript/no-explicit-any -- ifNameTaken input is untyped on this hook
    } as any)
    .then(
      // oxlint-disable-next-line typescript/no-explicit-any -- create-file result is untyped on this hook
      (result: any) => {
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
        toast.error(
          error instanceof Error
            ? error.message
            : t("designEditor.toasts.screenDuplicateError"),
        );
      },
    );
}
