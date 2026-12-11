import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { Dispatch, RefObject, SetStateAction } from "react";

import {
  browserDesignExportErrorType,
  trackBrowserDesignExported,
  type BrowserDesignExportContext,
} from "@/lib/design-export-tracking";
import type {
  LiveFigmaSvgSnapshot,
  LiveFigmaSvgSource,
} from "@/lib/figma-svg-copy";
import {
  FigmaSvgCopyError,
  canCopyFigmaSvgToClipboard,
  copyDesignAsFigmaSvg,
} from "@/lib/figma-svg-copy";
import type { DesignFile } from "@/pages/design-editor/types";

export interface CopyAsFigmaSvgArgs {
  activeFile: DesignFile | undefined;
  /** Join keys for the `design_exported` this command reports. */
  exportTracking?: BrowserDesignExportContext;
  figmaSvgExportingRef: RefObject<boolean>;
  id: string | undefined;
  resolveLiveFigmaSvgSnapshot: (
    targetFileId: string | undefined,
  ) => LiveFigmaSvgSnapshot | null;
  resolveLiveFigmaSvgSource: (
    targetFileId: string | undefined,
  ) => LiveFigmaSvgSource | null;
  selectedElementLayerId: string | null;
  selectedScreenIds: string[];
  setFigmaSvgExporting: Dispatch<SetStateAction<boolean>>;
  t: (key: string, options?: Record<string, unknown>) => string;
}

export async function runCopyAsFigmaSvg({
  activeFile,
  exportTracking,
  figmaSvgExportingRef,
  id,
  resolveLiveFigmaSvgSnapshot,
  resolveLiveFigmaSvgSource,
  selectedElementLayerId,
  selectedScreenIds,
  setFigmaSvgExporting,
  t,
}: CopyAsFigmaSvgArgs) {
  if (figmaSvgExportingRef.current) return;
  if (!canCopyFigmaSvgToClipboard()) {
    trackBrowserDesignExported("figma_copy", {
      ...exportTracking,
      status: "failed",
      errorType: "unsupported",
    });
    toast.add({
      type: "error",
      title: t("designEditor.toasts.figmaSvgUnsupported"),
    });
    return;
  }

  figmaSvgExportingRef.current = true;
  setFigmaSvgExporting(true);
  try {
    const targetFileId = activeFile?.id ?? selectedScreenIds[0] ?? undefined;
    await copyDesignAsFigmaSvg(
      {
        designId: id,
        fileId: targetFileId,
        nodeId: selectedElementLayerId ?? undefined,
      },
      {
        liveSource: resolveLiveFigmaSvgSource(targetFileId),
        liveSnapshot: resolveLiveFigmaSvgSnapshot(targetFileId),
      },
    );
    toast.add({
      type: "success",
      title: t("designEditor.toasts.figmaSvgCopied"),
    });
    trackBrowserDesignExported("figma_copy", {
      ...exportTracking,
      status: "completed",
    });
  } catch (error) {
    trackBrowserDesignExported("figma_copy", {
      ...exportTracking,
      status: "failed",
      errorType: browserDesignExportErrorType(error),
    });
    if (error instanceof FigmaSvgCopyError) {
      const key =
        error.code === "blocked"
          ? "designEditor.toasts.figmaSvgBlocked"
          : error.code === "unsupported"
            ? "designEditor.toasts.figmaSvgUnsupported"
            : error.code === "render-failed"
              ? "designEditor.toasts.figmaSvgRenderError"
              : "designEditor.toasts.figmaSvgWriteError";
      toast.add({ type: "error", title: t(key) });
    } else {
      toast.add({
        type: "error",
        title:
          error instanceof Error
            ? error.message
            : t("designEditor.toasts.figmaSvgExportError"),
      });
    }
  } finally {
    figmaSvgExportingRef.current = false;
    setFigmaSvgExporting(false);
  }
}
