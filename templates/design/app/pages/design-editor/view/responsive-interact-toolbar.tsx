import type { ReactElement } from "react";

import {
  InteractDevicePanel,
  InteractScreenControls,
} from "@/components/design/editor/InteractControls";

import type { EditorActiveScreenAndGeometry } from "../domains/use-editor-active-screen-and-geometry";
import type { EditorModes } from "../domains/use-editor-modes";

interface InteractControlsArgs {
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorModes: EditorModes;
  activeScreenId: string | null;
}

export function renderInteractBrowserControls({
  editorActiveScreenAndGeometry,
  editorModes,
  activeScreenId,
}: InteractControlsArgs): ReactElement {
  const {
    interactDeviceName,
    interactFormat,
    setInteractFormat,
    handleInteractDeviceChange,
    handleInteractRotate,
    handleInteractFixedSizeChange,
  } = editorActiveScreenAndGeometry;
  const {
    interactPreviewSize,
    interactScreens,
    canGoBackInteractScreen,
    canGoForwardInteractScreen,
    handleInteractScreenSelect,
    handleInteractScreenBack,
    handleInteractScreenForward,
    handleScreenReload,
    interactPreviewTheme,
    handleInteractThemeChange,
  } = editorModes;
  return (
    <>
      <InteractScreenControls
        screens={interactScreens}
        activeScreenId={activeScreenId}
        canGoBack={canGoBackInteractScreen}
        canGoForward={canGoForwardInteractScreen}
        onSelect={handleInteractScreenSelect}
        onBack={handleInteractScreenBack}
        onForward={handleInteractScreenForward}
        onReload={handleScreenReload}
      />
      <InteractDevicePanel
        deviceName={interactDeviceName}
        format={interactFormat}
        width={interactPreviewSize.width}
        height={interactPreviewSize.height}
        onDeviceChange={handleInteractDeviceChange}
        onFormatChange={setInteractFormat}
        onRotate={handleInteractRotate}
        onFixedSizeChange={handleInteractFixedSizeChange}
        theme={
          interactPreviewTheme.pickerVisible
            ? {
                scheme: interactPreviewTheme.shownScheme,
                darkAvailable: interactPreviewTheme.darkAvailable,
                onChange: handleInteractThemeChange,
              }
            : null
        }
      />
    </>
  );
}
