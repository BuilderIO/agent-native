import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuShortcut,
  MenuSubmenuPopup,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconDeviceMobile } from "@tabler/icons-react";

import {
  FRAME_SIZE_PRESET_CATEGORIES,
  type FrameSizePreset,
} from "../inspector";
import { FRAME_PRESET_CATEGORY_LABEL_KEYS } from "./frame-presets-panel";

export function FrameSizeMenu({
  onPick,
  disabled = false,
}: {
  onPick: (preset: FrameSizePreset) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const label = t("editPanel.framePresets.applyToFrame");

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex shrink-0" />}>
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={label}
                disabled={disabled}
              />
            }
          >
            <IconDeviceMobile />
          </MenuTrigger>
          <MenuPopup size="sm" side="bottom" align="end" sideOffset={4}>
            {FRAME_SIZE_PRESET_CATEGORIES.map((category) => (
              <MenuSubmenuRoot key={category.key}>
                <MenuSubmenuTrigger>
                  {t(FRAME_PRESET_CATEGORY_LABEL_KEYS[category.key])}
                </MenuSubmenuTrigger>
                <MenuSubmenuPopup>
                  {category.presets.map((preset) => (
                    <MenuItem
                      key={preset.name}
                      trailing={
                        <MenuShortcut>
                          {preset.width}
                          {"×"}
                          {preset.height}
                        </MenuShortcut>
                      }
                      onClick={() => onPick(preset)}
                    >
                      {preset.name}
                    </MenuItem>
                  ))}
                </MenuSubmenuPopup>
              </MenuSubmenuRoot>
            ))}
          </MenuPopup>
        </Menu>
      </TooltipTrigger>
      <TooltipPopup side="left">{label}</TooltipPopup>
    </Tooltip>
  );
}
