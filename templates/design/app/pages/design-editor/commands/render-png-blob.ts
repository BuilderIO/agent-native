import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import { NATIVE_EFFECT_SCRIPT_TYPE } from "@shared/native-effects";

import type { ExportSettingsValue } from "@/components/design/inspector";
import { DEFAULT_EXPORT_QUALITY } from "@/components/design/inspector/export-format-settings";
import type { ElementInfo } from "@/components/design/types";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  getExportCompositeBounds,
  resolveRasterExportScale,
} from "@/pages/design-editor/export-capture";
import type { ExportCaptureTarget } from "@/pages/design-editor/export-snapshot-frame";
import { prepareExportCaptureTarget } from "@/pages/design-editor/export-snapshot-frame";
import { captureNativeCurrentFramePng } from "@/pages/design-editor/native-current-frame-png";
import type { PngCaptureScope } from "@/pages/design-editor/png-export-render";
import {
  PngCaptureError,
  renderExportDocumentCanvas,
  resolveBoardExportCropRect,
  resolveExportCropTarget,
  resolveSelectedExportElements,
  screenFrameCropRect,
} from "@/pages/design-editor/png-export-render";

export interface RenderPngBlobArgs {
  designId?: string;
  fileId?: string;
  activeCanvasSourceType: "inline" | "localhost" | "fusion";
  canEditDesign: boolean;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  overviewScreens: OverviewScreen[];
  releaseScreenFromExport?: (lease: symbol) => void;
  resolvePngCaptureTarget: (
    scope: PngCaptureScope,
    screenId?: string,
  ) =>
    | (ExportCaptureTarget & {
        cropSelection: ElementInfo | readonly ElementInfo[] | null;
      })
    | Promise<
        ExportCaptureTarget & {
          cropSelection: ElementInfo | readonly ElementInfo[] | null;
        }
      >;
  selectedScreenIds: string[];
  viewMode: "single" | "overview";
}

export interface SelectedScreenExportFrame {
  screenId: string;
  order: number;
  z: number;
  frame: {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
  };
}

export function resolveSelectedScreenExportFrames(args: {
  selectedScreenIds: string[];
  overviewScreens: OverviewScreen[];
  canvasFrameGeometryById: CanvasFrameGeometryById;
  iframeSizeById?: ReadonlyMap<string, { width: number; height: number }>;
}): SelectedScreenExportFrame[] {
  return args.selectedScreenIds.map((screenId, order) => {
    const screen = args.overviewScreens.find(
      (candidate) => candidate.id === screenId,
    );
    const geometry = args.canvasFrameGeometryById[screenId] ?? {};
    const iframeSize = args.iframeSizeById?.get(screenId);
    return {
      screenId,
      order,
      z: geometry.z ?? order,
      frame: {
        x: geometry.x ?? order * ((screen?.width ?? 1440) + 80),
        y: geometry.y ?? 0,
        width: Math.max(
          1,
          geometry.width ?? screen?.width ?? iframeSize?.width ?? 0,
        ),
        height: Math.max(
          1,
          geometry.height ?? screen?.height ?? iframeSize?.height ?? 0,
        ),
        rotation: geometry.rotation ?? 0,
      },
    };
  });
}

export interface PngCaptureResult {
  blob: Blob;
  width: number;
  height: number;
  scale: number;
}

export interface PngRenderOptions {
  scope: PngCaptureScope;
  settings?: Partial<ExportSettingsValue>;
  format?: "png" | "jpg" | "webp";
}

export async function runRenderPngBlob(
  args: RenderPngBlobArgs,
  options: PngRenderOptions,
): Promise<Blob> {
  return (await runRenderPngCapture(args, options)).blob;
}

export async function runRenderPngCapture(
  {
    activeCanvasSourceType,
    designId,
    fileId,
    canvasFrameGeometryById,
    overviewScreens,
    releaseScreenFromExport,
    resolvePngCaptureTarget,
    selectedScreenIds,
    viewMode,
  }: RenderPngBlobArgs,
  { scope, settings, format = "png" }: PngRenderOptions,
): Promise<PngCaptureResult> {
  const requestedExportScale =
    settings?.scale ?? Math.max(2, window.devicePixelRatio || 1);
  let outputCanvas: HTMLCanvasElement;
  let width: number;
  let height: number;
  let scale: number;

  if (
    scope === "screens" &&
    viewMode === "overview" &&
    selectedScreenIds.length > 0
  ) {
    const preparedTargets: Array<{ dispose: () => void }> = [];
    const screenLeases: NonNullable<ExportCaptureTarget["screenLease"]>[] = [];
    try {
      const captureSources: Array<{
        doc: Document;
        iframe: HTMLIFrameElement;
        screenId: string;
        native: boolean;
      }> = [];
      for (const screenId of selectedScreenIds) {
        const target = await resolvePngCaptureTarget(scope, screenId);
        if (target.screenLease) screenLeases.push(target.screenLease);
        const nativeDoc = target.doc?.querySelector(
          `script[type="${NATIVE_EFFECT_SCRIPT_TYPE}"]`,
        )
          ? target.doc
          : null;
        if (nativeDoc) {
          if (
            format !== "png" ||
            !designId ||
            !overviewScreens.some((screen) => screen.id === screenId)
          )
            throw new PngCaptureError(
              "blob-failed",
              "native still needs a saved current scene",
            );
          captureSources.push({
            screenId,
            doc: nativeDoc,
            iframe: target.iframe,
            native: true,
          });
        } else {
          const prepared = await prepareExportCaptureTarget(target);
          preparedTargets.push(prepared);
          captureSources.push({
            screenId,
            doc: prepared.doc,
            iframe: prepared.iframe,
            native: false,
          });
        }
      }
      const exportFrames = resolveSelectedScreenExportFrames({
        selectedScreenIds,
        overviewScreens,
        canvasFrameGeometryById,
        iframeSizeById: new Map(
          captureSources.map(({ screenId, iframe }) => [
            screenId,
            { width: iframe.clientWidth, height: iframe.clientHeight },
          ]),
        ),
      });
      const captures = exportFrames
        .map(({ order, ...frameInfo }) => ({
          ...captureSources[order]!,
          ...frameInfo,
          order,
        }))
        .sort((left, right) => left.z - right.z || left.order - right.order);
      const bounds = getExportCompositeBounds(
        captures.map((capture) => capture.frame),
      );
      if (!bounds) throw new PngCaptureError("no-preview");
      const exportScale = resolveRasterExportScale({
        width: bounds.width,
        height: bounds.height,
        requestedScale: requestedExportScale,
      });
      width = bounds.width;
      height = bounds.height;
      scale = exportScale;
      outputCanvas = document.createElement("canvas");
      outputCanvas.width = Math.max(1, Math.ceil(bounds.width * exportScale));
      outputCanvas.height = Math.max(1, Math.ceil(bounds.height * exportScale));
      const context = outputCanvas.getContext("2d");
      if (!context) throw new PngCaptureError("blob-failed");

      for (const capture of captures) {
        const cropRect = screenFrameCropRect(
          capture.doc,
          capture.iframe,
          capture.frame,
        );
        const bitmap = capture.native
          ? await createImageBitmap(
              await captureNativeCurrentFramePng({
                designId: designId!,
                fileId: capture.screenId,
                iframe: capture.iframe,
                pixelRatio: exportScale,
                cropRect,
              }),
            )
          : null;
        try {
          const image =
            bitmap ??
            (
              await renderExportDocumentCanvas({
                doc: capture.doc,
                iframe: capture.iframe,
                exportScale,
                cropRect,
              })
            ).canvas;
          const frame = capture.frame;
          context.save();
          try {
            context.translate(
              (frame.x + frame.width / 2 - bounds.x) * exportScale,
              (frame.y + frame.height / 2 - bounds.y) * exportScale,
            );
            context.rotate(((frame.rotation ?? 0) * Math.PI) / 180);
            context.drawImage(
              image,
              (-frame.width / 2) * exportScale,
              (-frame.height / 2) * exportScale,
              frame.width * exportScale,
              frame.height * exportScale,
            );
          } finally {
            context.restore();
          }
        } finally {
          bitmap?.close();
        }
      }
    } finally {
      try {
        for (const target of preparedTargets) target.dispose();
      } finally {
        for (const lease of screenLeases) releaseScreenFromExport?.(lease);
      }
    }
  } else {
    let prepared: Awaited<
      ReturnType<typeof prepareExportCaptureTarget>
    > | null = null;
    let screenLease: ExportCaptureTarget["screenLease"];
    try {
      const target = await resolvePngCaptureTarget(scope);
      screenLease = target.screenLease;
      if (
        target.doc?.querySelector(`script[type="${NATIVE_EFFECT_SCRIPT_TYPE}"]`)
      ) {
        if (
          (scope !== "document" && scope !== "element") ||
          format !== "png" ||
          activeCanvasSourceType !== "inline" ||
          !designId ||
          !fileId
        )
          throw new PngCaptureError(
            "blob-failed",
            "native still needs a saved current scene",
          );
        const cropTarget = resolveExportCropTarget(
          target.doc!,
          target.cropSelection,
        );
        if (
          cropTarget.kind === "unresolved" ||
          (scope === "element" && cropTarget.kind !== "rect")
        )
          throw new PngCaptureError("selection-unresolved");
        const cropRect =
          cropTarget.kind === "rect"
            ? cropTarget.rect
            : resolveBoardExportCropRect(target.doc!, target.iframe);
        const selectedNodeIds =
          scope === "element"
            ? resolveSelectedExportElements(
                target.doc!,
                target.cropSelection,
              ).map((element) => {
                const id = element.getAttribute("data-agent-native-node-id");
                if (!id) throw new PngCaptureError("selection-unresolved");
                return id;
              })
            : undefined;
        if (selectedNodeIds && selectedNodeIds.length === 0)
          throw new PngCaptureError("selection-unresolved");
        const blob = await captureNativeCurrentFramePng({
          designId,
          fileId,
          iframe: target.iframe,
          pixelRatio: requestedExportScale,
          ...(cropRect ? { cropRect } : {}),
          ...(selectedNodeIds ? { selectedNodeIds } : {}),
        });
        return {
          blob,
          width: cropRect?.width ?? target.iframe.clientWidth,
          height: cropRect?.height ?? target.iframe.clientHeight,
          scale: requestedExportScale,
        };
      }
      prepared = await prepareExportCaptureTarget(target);
      const { cropSelection, doc, iframe } = {
        ...target,
        doc: prepared.doc,
        iframe: prepared.iframe,
      };
      const selections = Array.isArray(cropSelection)
        ? cropSelection
        : cropSelection
          ? [cropSelection]
          : [];
      if (scope === "element" && selections.length === 0) {
        throw new PngCaptureError("selection-unresolved");
      }
      const cropTarget = resolveExportCropTarget(doc, cropSelection);
      if (cropTarget.kind === "unresolved") {
        throw new PngCaptureError("selection-unresolved");
      }
      const selectionCropRect =
        cropTarget.kind === "rect" ? cropTarget.rect : null;
      const boardCropRect =
        scope === "document" &&
        activeCanvasSourceType === "inline" &&
        !selectionCropRect
          ? resolveBoardExportCropRect(doc, iframe)
          : null;
      const screenId = iframe.getAttribute("data-screen-iframe-id");
      const screenFrame =
        scope === "document" &&
        screenId &&
        overviewScreens.some((screen) => screen.id === screenId)
          ? resolveSelectedScreenExportFrames({
              selectedScreenIds: [screenId],
              overviewScreens,
              canvasFrameGeometryById,
            })[0]!.frame
          : null;
      const rendered = await renderExportDocumentCanvas({
        doc,
        iframe,
        exportScale: requestedExportScale,
        cropRect:
          selectionCropRect ??
          boardCropRect ??
          (screenFrame ? screenFrameCropRect(doc, iframe, screenFrame) : null),
        isolateSelectedElements: selectionCropRect
          ? resolveSelectedExportElements(doc, cropSelection)
          : [],
      });
      outputCanvas = rendered.canvas;
      width = rendered.width;
      height = rendered.height;
      scale = rendered.scale;
    } finally {
      prepared?.dispose();
      if (screenLease) releaseScreenFromExport?.(screenLease);
    }
  }
  const mimeType =
    format === "jpg"
      ? "image/jpeg"
      : format === "webp"
        ? "image/webp"
        : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) => {
    outputCanvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new PngCaptureError("blob-failed"));
      },
      mimeType,
      mimeType === "image/png"
        ? undefined
        : (settings?.quality ?? DEFAULT_EXPORT_QUALITY) / 100,
    );
  });
  return { blob, width, height, scale };
}
