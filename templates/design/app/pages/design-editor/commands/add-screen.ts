import { useActionMutation } from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import { getFrameGroupBounds } from "@shared/canvas-math";
import type { QueryClient } from "@tanstack/react-query";
import type { RefObject } from "react";

import { getInitialFrameGeometry } from "@/components/design/multi-screen/frame-geometry";
import type { FrameGeometry } from "@/components/design/multi-screen/types";
import { prettyScreenName } from "@/lib/screen-names";
import {
  blankScreenHtml,
  nextBlankScreenFilename,
} from "@/pages/design-editor/canvas-primitive-insert";
import { savedFilenameFromResult } from "@/pages/design-editor/commands/file-creation-recovery";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import { getCanvasFrameGeometry } from "@/pages/design-editor/design-data-geometry-utils";
import type { FileCreationHistoryEntry } from "@/pages/design-editor/history";
import type { DesignFile } from "@/pages/design-editor/types";

import { getAllScreenFrameEntries } from "../overview-camera";

export interface AddScreenArgs {
  canEditDesign: boolean;
  boardContentBounds?: FrameGeometry | null;
  boardFileId?: string | null;
  createFileMutation: ReturnType<
    typeof useActionMutation<undefined, undefined, "create-file">
  >;
  designDataJsonRef: RefObject<Record<string, unknown>>;
  files: DesignFile[];
  focusCreatedScreen: (screenId: string, geometry: FrameGeometry) => void;
  id: string | undefined;
  optimisticallyInsertCreatedFile: (args: {
    fileId: string;
    filename: string;
    fileType: DesignFile["fileType"];
    content: string;
    pageId?: string | undefined;
    result?: Record<string, unknown> | null;
  }) => void;
  overviewScreens: OverviewScreen[];
  pendingBlankScreenFilenamesRef: RefObject<Set<string>>;
  pageId?: string | undefined;
  queryClient: QueryClient;
  recordFileCreationHistoryEntry: (entry: FileCreationHistoryEntry) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
  writeFrameGeometrySnapshot: (
    geometryById: CanvasFrameGeometryById,
    options?: { syncViewportFrameIds?: string[]; pinHeightFrameIds?: string[] },
  ) => void;
}

export function runAddScreen({
  canEditDesign,
  boardContentBounds,
  boardFileId,
  createFileMutation,
  designDataJsonRef,
  files,
  focusCreatedScreen,
  id,
  optimisticallyInsertCreatedFile,
  overviewScreens,
  pendingBlankScreenFilenamesRef,
  pageId,
  queryClient,
  recordFileCreationHistoryEntry,
  t,
  writeFrameGeometrySnapshot,
}: AddScreenArgs) {
  if (!id || !canEditDesign) return;
  const pendingFilenames = pendingBlankScreenFilenamesRef.current;
  const filename = nextBlankScreenFilename(files, pendingFilenames);
  pendingFilenames.add(filename);
  const content = blankScreenHtml(prettyScreenName(filename));
  const defaultGeometry = getInitialFrameGeometry(overviewScreens.length, {
    width: 1280,
    height: 2560,
  });
  const bounds = getFrameGroupBounds(
    getAllScreenFrameEntries({
      overviewScreens,
      canvasFrameGeometryById: getCanvasFrameGeometry(
        designDataJsonRef.current,
      ),
      boardContentBounds,
      boardFileId,
      includeResponsivePreviews: true,
    }),
  );
  const nextGeometry =
    bounds && !pageId
      ? {
          x: bounds.right + 56,
          y: bounds.top,
          width: defaultGeometry.width,
          height: defaultGeometry.height,
        }
      : defaultGeometry;
  const framesAtRequest = getCanvasFrameGeometry(designDataJsonRef.current);
  void createFileMutation
    .mutateAsync({
      designId: id,
      filename,
      content,
      fileType: "html",
      ifNameTaken: "next-free",
      ...(pageId ? { pageId } : {}),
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
            pageId,
            result,
          });
          const frames = getCanvasFrameGeometry(designDataJsonRef.current);
          const x = Object.entries(frames)
            .filter(([frameId]) => !(frameId in framesAtRequest))
            .reduce(
              (right, [, { x: left, width }]) =>
                left === undefined || width === undefined
                  ? right
                  : Math.max(right, left + width + 56),
              nextGeometry.x,
            );
          const geometry = { ...nextGeometry, x };
          writeFrameGeometrySnapshot({ ...frames, [nextId]: geometry });
          focusCreatedScreen(nextId, geometry);
          recordFileCreationHistoryEntry({
            filename: savedFilename,
            createdFileId: nextId,
            content,
            fileType: "html",
            geometry,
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
