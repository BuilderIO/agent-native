import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ToolbarButton } from "@agent-native/toolkit/ui/base-ui/toolbar";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";

import type { EditorActiveScreenAndGeometry } from "../domains/use-editor-active-screen-and-geometry";
import type { EditorCanvasAndScreens } from "../domains/use-editor-canvas-and-screens";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import type { EditorLayoutAndStructure } from "../domains/use-editor-layout-and-structure";
import type { EditorModes } from "../domains/use-editor-modes";
import type { EditorScreenRendering } from "../domains/use-editor-screen-rendering";
import type { EditorSourceAndSync } from "../domains/use-editor-source-and-sync";

function ZoomMenuRow({
  label,
  checked,
  shortcut,
  disabled,
  disabledReason,
  onSelect,
}: {
  label: ReactNode;
  checked?: boolean;
  shortcut?: string;
  disabled?: boolean;
  disabledReason?: string;
  onSelect: () => void;
}) {
  const trailing = shortcut ? <MenuShortcut>{shortcut}</MenuShortcut> : null;
  const item =
    checked === undefined ? (
      <MenuItem
        onClick={onSelect}
        disabled={disabled ?? false}
        trailing={trailing}
      >
        {label}
      </MenuItem>
    ) : (
      <MenuCheckboxItem
        checked={checked}
        closeOnClick
        onClick={onSelect}
        disabled={disabled ?? false}
        trailing={trailing}
      >
        {label}
      </MenuCheckboxItem>
    );
  if (!disabled || !disabledReason) return item;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="block" />}>
        {item}
      </TooltipTrigger>
      <TooltipPopup side="left">{disabledReason}</TooltipPopup>
    </Tooltip>
  );
}

export function renderZoomMenu({
  editorCore,
  editorActiveScreenAndGeometry,
  editorCanvasAndScreens,
  editorFilesAndSaving,
  editorGenerationAndAccess,
  editorLayoutAndStructure,
  editorModes,
  editorScreenRendering,
  editorSourceAndSync,
  controlId,
}: {
  editorCore: EditorCore;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorCanvasAndScreens: EditorCanvasAndScreens;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorLayoutAndStructure: EditorLayoutAndStructure;
  editorModes: EditorModes;
  editorScreenRendering: EditorScreenRendering;
  editorSourceAndSync: EditorSourceAndSync;
  controlId: "toolbar" | "inspector";
}) {
  const { t, shortcut, viewMode } = editorCore;
  const { handleZoomIn, handleZoomOut, setZoom } =
    editorActiveScreenAndGeometry;
  const { handleZoomToFit } = editorCanvasAndScreens;
  const { handleZoomToSelection } = editorSourceAndSync;
  const { suppressOverviewPopForExplicitZoomRef } = editorModes;
  const { layoutGrids, handleToggleLayoutGrids } = editorFilesAndSaving;
  const { canEditDesign } = editorGenerationAndAccess;
  const layoutGridList = Object.values(layoutGrids);
  const {
    viewSettings: {
      pixelGrid,
      snapToPixelGrid,
      rulers,
      multiplayerCursors,
      commentsHidden,
    },
    toggleViewSetting,
    handleToggleComments,
  } = editorLayoutAndStructure;
  const {
    openZoomControl,
    setZoomInputValue,
    zoomLabel,
    zoomInputDigits,
    setOpenZoomControl,
    zoomInputValue,
    commitZoomInput,
  } = editorScreenRendering;

  return (
    <Menu
      open={openZoomControl === controlId}
      onOpenChange={(open) => {
        if (open) {
          setZoomInputValue(zoomInputDigits);
          setOpenZoomControl(controlId);
          return;
        }
        setOpenZoomControl((current) =>
          current === controlId ? null : current,
        );
      }}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                controlId === "toolbar" ? (
                  <ToolbarButton
                    render={<Button variant="soft" color="gray" highContrast />}
                  />
                ) : (
                  <Button variant="ghost" size="sm" color="gray" />
                )
              }
            />
          }
        >
          {zoomLabel}
          <IconChevronDown />
        </TooltipTrigger>
        <ShortcutTooltipContent
          label={t("designEditor.zoom")}
          description={t("designEditor.toolHelp.zoom")}
        />
      </Tooltip>
      <MenuPopup size="sm" align="end">
        <div>
          <Input
            autoFocus
            inputMode="numeric"
            value={zoomInputValue}
            onChange={(event) =>
              setZoomInputValue(
                event.target.value.replace(/[.,].*$/, "").replace(/\D/g, ""),
              )
            }
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") {
                event.preventDefault();
                commitZoomInput();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setZoomInputValue(zoomInputDigits);
                setOpenZoomControl(null);
              }
            }}
            aria-label={t("designEditor.zoomPercentage")}
          >
            <InputSlot side="right" aria-hidden="true">
              %
            </InputSlot>
          </Input>
        </div>
        <MenuSeparator />
        <ZoomMenuRow
          label={"Zoom in" /* i18n-ignore */}
          shortcut={shortcut("$mod+=")}
          onSelect={handleZoomIn}
        />
        <ZoomMenuRow
          label={"Zoom out" /* i18n-ignore */}
          shortcut={shortcut("$mod+-")}
          onSelect={handleZoomOut}
        />
        <ZoomMenuRow
          label={"Zoom to fit" /* i18n-ignore */}
          shortcut={shortcut("shift+1")}
          onSelect={handleZoomToFit}
        />
        <ZoomMenuRow
          label={t("designEditor.keyboardShortcuts.commands.zoomSelection")}
          shortcut={shortcut("shift+2")}
          onSelect={handleZoomToSelection}
        />
        {[50, 100, 200].map((preset) => (
          <ZoomMenuRow
            key={preset}
            label={
              <>
                {"Zoom to " /* i18n-ignore */}
                {preset}%
              </>
            }
            shortcut={preset === 100 ? shortcut("shift+0") : undefined}
            onSelect={() => {
              suppressOverviewPopForExplicitZoomRef.current = true;
              setZoom(preset);
            }}
          />
        ))}
        <MenuSeparator />
        <ZoomMenuRow
          label={"Pixel grid" /* i18n-ignore */}
          checked={pixelGrid}
          onSelect={() => toggleViewSetting("pixelGrid")}
        />
        <ZoomMenuRow
          label={"Snap to pixel grid" /* i18n-ignore */}
          checked={snapToPixelGrid}
          disabled={viewMode !== "overview"}
          disabledReason={t("designEditor.viewSettingOverviewOnly")}
          onSelect={() => toggleViewSetting("snapToPixelGrid")}
        />
        <ZoomMenuRow
          label={t("designEditor.layoutGrids")}
          checked={layoutGridList.some((grid) => grid.visible)}
          shortcut={shortcut("ctrl+g")}
          disabled={!canEditDesign || layoutGridList.length === 0}
          onSelect={handleToggleLayoutGrids}
        />
        <ZoomMenuRow
          label={"Rulers" /* i18n-ignore */}
          checked={rulers}
          shortcut={shortcut("shift+r")}
          disabled={viewMode !== "overview"}
          disabledReason={t("designEditor.viewSettingOverviewOnly")}
          onSelect={() => toggleViewSetting("rulers")}
        />
        <ZoomMenuRow
          label={"Multiplayer cursors" /* i18n-ignore */}
          checked={multiplayerCursors}
          disabled={viewMode === "overview"}
          disabledReason={t("designEditor.viewSettingPageOnly")}
          onSelect={() => toggleViewSetting("multiplayerCursors")}
        />
        <MenuSeparator />
        <ZoomMenuRow
          label={"Comments" /* i18n-ignore */}
          checked={!commentsHidden}
          shortcut={shortcut("shift+c")}
          onSelect={handleToggleComments}
        />
      </MenuPopup>
    </Menu>
  );
}
