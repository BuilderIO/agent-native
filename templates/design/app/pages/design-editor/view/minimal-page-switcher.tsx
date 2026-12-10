import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ChevronDownIcon } from "@radix-ui/react-icons";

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
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            color="gray"
            size="sm"
            data-design-minimal-page-switcher
            aria-label={t("designEditor.columnHead.switchPage")}
            className="max-w-full"
          />
        }
      >
        <span className="truncate">{activePage.name}</span>
        <ChevronDownIcon />
      </MenuTrigger>
      <MenuPopup size="sm" align="start">
        <MenuRadioGroup
          value={activePage.id}
          onValueChange={(pageId) => handleSidebarScreenSelect(pageId)}
        >
          {layerPanelFiles.map((page) => (
            <MenuRadioItem key={page.id} value={page.id}>
              <span className="truncate">{page.name}</span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}
