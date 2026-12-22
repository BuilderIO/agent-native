import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ChevronDownIcon } from "@radix-ui/react-icons";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";

export function renderMinimalPageSwitcher({
  editorCore,
  editorGenerationAndAccess,
}: {
  editorCore: EditorCore;
  editorGenerationAndAccess: EditorGenerationAndAccess;
}) {
  const { t } = editorCore;
  const {
    layersPanelPages,
    currentPageId,
    selectPage,
    handleAddPage,
    canEditDesign,
  } = editorGenerationAndAccess;
  const activePage = layersPanelPages.find((page) => page.id === currentPageId);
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
          onValueChange={(pageId) => selectPage(pageId)}
        >
          {layersPanelPages.map((page) => (
            <MenuRadioItem key={page.id} value={page.id} indicator="check">
              <span className="truncate">{page.name}</span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {canEditDesign ? (
          <>
            <MenuSeparator />
            <MenuItem onClick={() => void handleAddPage()}>
              {t("designEditor.columnHead.newPage")}
            </MenuItem>
          </>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}
