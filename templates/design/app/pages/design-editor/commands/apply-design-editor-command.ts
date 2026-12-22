import type { CanvasFrameGeometryById } from "@shared/canvas-frames";
import { findSelectableInteractDevicePreset } from "@shared/interact-device-presets";
import {
  normalizeInteractThemeMode,
  type InteractThemeMode,
} from "@shared/preview-color-scheme";
import { getResponsiveBreakpointHeightPx } from "@shared/responsive-frame-layout";
import type { Dispatch, RefObject, SetStateAction } from "react";

import {
  getResponsiveScreenCullGeometry,
  resolveFrameGeometrySync,
} from "@/components/design/multi-screen/frame-geometry";
import type { ElementInfo } from "@/components/design/types";
import type { DesignEditorCommand } from "@/hooks/use-navigation-state";
import {
  clearOverviewInteractTarget,
  getCreatedScreenNavigationPlan,
  type CreatedScreenNavigationPlan,
} from "@/pages/design-editor/created-screen-navigation";
import type { OverviewScreen } from "@/pages/design-editor/derive/overview-screens";
import {
  clampZoom,
  shouldDeferOverviewZoomCommand,
} from "@/pages/design-editor/overview-camera";
import {
  canRotateInteractDevice,
  isInteractFormat,
  rotateInteractDevice,
  type InteractFormat,
} from "@/pages/design-editor/responsive-interact";
import { findDesignFileByScreenTarget } from "@/pages/design-editor/screen-command-utils";
import {
  getDesignToolActivationState,
  isSingleScreenAnnotationTool,
  normalizeDesignLeftPanel,
  normalizeDesignTool,
} from "@/pages/design-editor/tool-state";
import type {
  DesignFile,
  DesignLeftPanel,
  DesignTool,
  EditorMode,
} from "@/pages/design-editor/types";

export interface ApplyDesignEditorCommandArgs {
  canEditDesign: boolean;
  canvasFrameGeometryById: CanvasFrameGeometryById;
  files: DesignFile[];
  id: string | undefined;
  overviewScreens: OverviewScreen[];
  setActiveFileId: Dispatch<SetStateAction<string | null>>;
  setActiveLeftPanel: Dispatch<SetStateAction<DesignLeftPanel | null>>;
  setActiveTool: Dispatch<SetStateAction<DesignTool>>;
  setInteractDeviceName: Dispatch<SetStateAction<string>>;
  setInteractDeviceSize: Dispatch<
    SetStateAction<{ width: number; height: number }>
  >;
  setInteractTheme: Dispatch<SetStateAction<InteractThemeMode>>;
  setInteractFormat?: Dispatch<SetStateAction<InteractFormat>>;
  setMode: Dispatch<SetStateAction<EditorMode>>;
  setPinMode: Dispatch<SetStateAction<boolean>>;
  setOverviewSelectedScreenIds: Dispatch<SetStateAction<string[]>>;
  setOverviewInteractScreenId?: Dispatch<SetStateAction<string | null>>;
  overviewInteractScreenIdRef?: RefObject<string | null>;
  setScreenZoom: Dispatch<SetStateAction<number>>;
  setSelectedElement: Dispatch<SetStateAction<ElementInfo | null>>;
  setSelectedLayerIdsState: Dispatch<SetStateAction<string[]>>;
  setViewMode: Dispatch<SetStateAction<"single" | "overview">>;
  pendingOverviewScreenSelectionRef?: RefObject<string | null>;
  setExplicitOverviewScreenSelection?: (screenIds: string[]) => void;
  setZoomForView: (
    targetView: "single" | "overview",
    update: SetStateAction<number>,
  ) => void;
  overviewDataReady?: boolean;
  viewModeRef: RefObject<"single" | "overview">;
  requestCameraFit?: (
    camera: CreatedScreenNavigationPlan["camera"],
    zoomRequest?: { screenId: string; displayZoom: number },
  ) => void;
  /** False frames the named screen without selecting it. Defaults to true. */
  selectTargetScreen?: boolean;
  requestLiveFrameCopy?: () => void;
}

export function runApplyDesignEditorCommand(
  {
    canEditDesign,
    canvasFrameGeometryById,
    files,
    id,
    overviewScreens,
    setActiveFileId,
    setActiveLeftPanel,
    setActiveTool,
    setInteractDeviceName,
    setInteractDeviceSize,
    setInteractTheme,
    setInteractFormat,
    setMode,
    setOverviewSelectedScreenIds,
    setPinMode,
    setOverviewInteractScreenId,
    overviewInteractScreenIdRef,
    setSelectedElement,
    setSelectedLayerIdsState,
    setViewMode,
    setZoomForView,
    pendingOverviewScreenSelectionRef,
    setExplicitOverviewScreenSelection,
    overviewDataReady = true,
    viewModeRef,
    requestCameraFit,
    selectTargetScreen = true,
    requestLiveFrameCopy,
  }: ApplyDesignEditorCommandArgs,
  command: DesignEditorCommand | Record<string, unknown>,
) {
  if (!id || command.designId !== id) return true;
  const commandRecord = command as Record<string, unknown>;
  const requestedEditorView =
    command.editorView === "overview" || command.editorView === "single"
      ? command.editorView
      : command.viewMode === "overview" || command.viewMode === "single"
        ? command.viewMode
        : undefined;
  const target =
    typeof command.fileId === "string"
      ? command.fileId
      : typeof command.screenId === "string"
        ? command.screenId
        : typeof command.filename === "string"
          ? command.filename
          : typeof command.screen === "string"
            ? command.screen
            : null;
  const selectionId =
    typeof command.selection === "string"
      ? command.selection
      : typeof commandRecord.nodeId === "string"
        ? commandRecord.nodeId
        : typeof commandRecord.layerId === "string"
          ? commandRecord.layerId
          : null;
  const targetFile = findDesignFileByScreenTarget(overviewScreens, target);
  if (target && !targetFile) return false;
  const editorView =
    requestedEditorView === "single"
      ? targetFile
        ? "single"
        : "overview"
      : targetFile
        ? "overview"
        : requestedEditorView;

  const targetView = editorView ?? viewModeRef.current;
  if (commandRecord.copyLiveFrame === true && canEditDesign) {
    requestLiveFrameCopy?.();
  }

  const leftPanel =
    normalizeDesignLeftPanel(command.leftPanel) ??
    normalizeDesignLeftPanel(command.panel);
  if (leftPanel) setActiveLeftPanel(leftPanel);

  // A command that names no theme leaves the user's choice alone; one that
  // names something unrecognised reads as the default, System.
  if (commandRecord.interactTheme != null) {
    setInteractTheme(normalizeInteractThemeMode(commandRecord.interactTheme));
  }
  const requestedInteractDevice = findSelectableInteractDevicePreset(
    commandRecord.interactDevice,
  );

  const commandTool = normalizeDesignTool(command.tool);
  const effectiveCommandTool =
    editorView === "overview" &&
    commandTool &&
    isSingleScreenAnnotationTool(commandTool)
      ? "move"
      : commandTool;
  const applyCommandTool = (fallback: DesignTool) => {
    if (!canEditDesign) return;
    const nextTool = effectiveCommandTool ?? fallback;
    const activation = getDesignToolActivationState(nextTool);
    setActiveTool(nextTool);
    setMode(activation.mode);
    setPinMode(activation.pinMode);
  };

  if (targetFile) {
    setActiveFileId(targetFile.id);
    if (targetView === "overview" && (selectTargetScreen || selectionId)) {
      if (pendingOverviewScreenSelectionRef) {
        pendingOverviewScreenSelectionRef.current = targetFile.id;
      }
      setOverviewSelectedScreenIds([targetFile.id]);
      setSelectedLayerIdsState([selectionId ?? targetFile.id]);
    }
  } else if (selectionId) {
    setSelectedLayerIdsState([selectionId]);
  }

  const commandZoom =
    typeof command.zoom === "number" && Number.isFinite(command.zoom)
      ? clampZoom(command.zoom)
      : null;
  if (
    shouldDeferOverviewZoomCommand({
      hasZoomCommand: commandZoom !== null,
      targetView,
      filesLoaded:
        overviewScreens.length > 0 &&
        (targetView !== "overview" || overviewDataReady),
    })
  ) {
    return false;
  }
  const targetScreen =
    targetView === "overview" && targetFile
      ? overviewScreens.find((screen) => screen.id === targetFile.id)
      : undefined;
  const shouldFitTargetScreen = Boolean(targetScreen && requestCameraFit);
  if (commandZoom !== null && !shouldFitTargetScreen) {
    setZoomForView(targetView, commandZoom);
  }

  if (editorView === "overview") {
    viewModeRef.current = "overview";
    if (!selectionId) setSelectedElement(null);
    if (setOverviewInteractScreenId && overviewInteractScreenIdRef) {
      clearOverviewInteractTarget({
        setOverviewInteractScreenId,
        overviewInteractScreenIdRef,
      });
    }
    setMode("edit");
    setPinMode(false);
    applyCommandTool("move");
    setViewMode("overview");
    if (targetScreen && requestCameraFit) {
      const geometry = resolveFrameGeometrySync({
        screens: overviewScreens.map((screen) => ({
          id: screen.id,
          metadata: {
            width: screen.width ?? 1280,
            height: screen.height ?? 2560,
          },
          breakpointWidths: screen.breakpointWidths,
          layoutGroupId: screen.layoutGroupId,
        })),
        currentGeometryById: {},
        persistedGeometryById: canvasFrameGeometryById,
      }).next[targetScreen.id];
      if (
        !geometry ||
        !Number.isFinite(geometry.x) ||
        !Number.isFinite(geometry.y) ||
        !Number.isFinite(geometry.width) ||
        !Number.isFinite(geometry.height)
      ) {
        return false;
      }
      // The screen's breakpoint frames sit beside it; frame them together.
      const group = getResponsiveScreenCullGeometry(
        {
          id: targetScreen.id,
          metadata: {
            width: targetScreen.width ?? 1280,
            height: targetScreen.height ?? 2560,
          },
          breakpointWidths: targetScreen.breakpointWidths,
        },
        geometry,
        (widthPx) =>
          getResponsiveBreakpointHeightPx(
            { breakpointHeights: targetScreen.breakpointHeights },
            widthPx,
          ),
      );
      requestCameraFit(
        getCreatedScreenNavigationPlan({
          screenId: targetScreen.id,
          geometry: {
            x: group.x,
            y: group.y,
            width: group.width,
            height: group.height,
          },
        }).camera,
        commandZoom !== null
          ? { screenId: targetScreen.id, displayZoom: commandZoom }
          : undefined,
      );
    }
  } else if (editorView === "single") {
    viewModeRef.current = "single";
    setMode("edit");
    setPinMode(false);
    setSelectedElement(null);
    applyCommandTool("move");
    setViewMode("single");
  } else if (effectiveCommandTool) {
    applyCommandTool("move");
  }

  if (targetView === "overview") {
    if (selectionId) {
      const normalizedSelectionId = selectionId.replace(/^code:/, "");
      const selectedScreen = files.find(
        (file) => file.id === normalizedSelectionId,
      );
      setExplicitOverviewScreenSelection?.(
        selectedScreen ? [selectedScreen.id] : [],
      );
    } else if (targetFile && selectTargetScreen) {
      setExplicitOverviewScreenSelection?.([targetFile.id]);
    }
  }

  // An explicit device wins over the one derived from the screen above.
  if (requestedInteractDevice) {
    const landscape =
      commandRecord.interactOrientation === "landscape" &&
      canRotateInteractDevice(requestedInteractDevice.category);
    const device = landscape
      ? rotateInteractDevice(requestedInteractDevice)
      : requestedInteractDevice;
    setInteractDeviceName(device.name);
    setInteractDeviceSize({ width: device.width, height: device.height });
  }
  const requestedInteractFormat = isInteractFormat(commandRecord.interactFormat)
    ? commandRecord.interactFormat
    : requestedInteractDevice
      ? "fixed"
      : null;
  if (requestedInteractFormat) setInteractFormat?.(requestedInteractFormat);

  return true;
}
