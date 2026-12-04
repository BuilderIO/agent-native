import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { ShortcutTooltipContent } from "@/components/design/editor/shortcut-tooltip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuItem,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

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
  const item = (
    <DropdownMenuItem onClick={onSelect} disabled={disabled ?? false}>
      <span className="flex size-4 shrink-0 items-center justify-center">
        {checked ? <IconCheck className="size-3.5" /> : null}
      </span>
      <span className="flex-1">{label}</span>
      {shortcut ? (
        <DropdownMenuShortcut className="tracking-normal">
          {shortcut}
        </DropdownMenuShortcut>
      ) : null}
    </DropdownMenuItem>
  );
  if (!disabled || !disabledReason) return item;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="block">{item}</span>
      </TooltipTrigger>
      <TooltipContent side="left">{disabledReason}</TooltipContent>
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
    <DropdownMenu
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
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="xs"
              className="cursor-pointer gap-0.5 tabular-nums text-muted-foreground hover:text-foreground"
            >
              {zoomLabel}
              <IconChevronDown className="size-2.5 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <ShortcutTooltipContent label={t("designEditor.zoom")} />
      </Tooltip>
      <DropdownMenuContent
        align="end"
        className="design-editor-app-menu-content w-52 bg-[var(--design-editor-panel-bg)]"
      >
        <div className="px-1 pb-1 pt-0.5">
          <div className="flex h-7 items-center rounded-[5px] border border-[var(--design-editor-accent-color)] bg-[var(--design-editor-control-bg)] px-2 text-[12px] font-medium tabular-nums text-foreground focus-within:ring-1 focus-within:ring-[var(--design-editor-accent-color)]">
            <Input
              autoFocus
              inputMode="numeric"
              value={zoomInputValue}
              onChange={(event) =>
                setZoomInputValue(
                  event.target.value.split(/[.,]/)[0].replace(/\D/g, ""),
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
              style={{ width: `${Math.max(zoomInputValue.length, 1)}ch` }}
              className="h-auto min-w-0 rounded-none border-0 bg-transparent p-0 text-[12px] font-medium shadow-none focus-visible:ring-0"
              aria-label={"Zoom percentage" /* i18n-ignore zoom field */}
            />
            <span aria-hidden="true">%</span>
          </div>
        </div>
        <DropdownMenuSeparator />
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
        <DropdownMenuSeparator />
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
        <DropdownMenuSeparator />
        <ZoomMenuRow
          label={"Comments" /* i18n-ignore */}
          checked={!commentsHidden}
          shortcut={shortcut("shift+c")}
          onSelect={handleToggleComments}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
