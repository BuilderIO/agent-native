import { ChevronDownIcon } from "@radix-ui/react-icons";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorLayerModels } from "../domains/use-editor-layer-models";
import type { EditorModes } from "../domains/use-editor-modes";

export function renderMinimalPageSwitcher({
  editorCore,
  editorModes,
  editorLayerModels,
}: {
  editorCore: EditorCore;
  editorModes: EditorModes;
  editorLayerModels: EditorLayerModels;
}) {
  const { t, activeFileId } = editorCore;
  const { handleSidebarScreenSelect } = editorModes;
  const { layerPanelFiles } = editorLayerModels;
  const activePage = layerPanelFiles.find((file) => file.id === activeFileId);
  if (!activePage) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-design-minimal-page-switcher
          aria-label={t("designEditor.columnHead.switchPage")}
          className="flex max-w-full cursor-pointer items-center gap-0.5 rounded px-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate">{activePage.name}</span>
          <ChevronDownIcon className="size-3 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-40">
        <DropdownMenuRadioGroup
          value={activePage.id}
          onValueChange={(pageId) => handleSidebarScreenSelect(pageId)}
        >
          {layerPanelFiles.map((page) => (
            <DropdownMenuRadioItem key={page.id} value={page.id}>
              <span className="truncate">{page.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
