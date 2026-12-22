A menu groups commands that act on the same target. Use it for actions such as duplicating, locking, or exporting a layer.

```tsx
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuCheckboxItem,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { useState } from "react";

export function MenuExample({ duplicate }: { duplicate: () => void }) {
  const [locked, setLocked] = useState(false);
  return (
    <Menu>
      <MenuTrigger render={<Button variant="surface" />}>
        Layer actions
      </MenuTrigger>
      <MenuPopup>
        <MenuItem onClick={duplicate}>Duplicate</MenuItem>
        <MenuCheckboxItem checked={locked} onCheckedChange={setLocked}>
          Locked
        </MenuCheckboxItem>
      </MenuPopup>
    </Menu>
  );
}
```

## Menu items and sizing

- Use `MenuItem` for a command, `MenuCheckboxItem` for a flag, and `MenuRadioGroup` for mutually exclusive choices.
- Use `MenuLinkItem` with an `href` for navigation. Pass `closeOnClick` to dismiss the menu after following the link.
- Pass `size="sm"` to `MenuPopup` for the compact 24px list the inspector's selects use. Context menus and menubar menus take it too.
- A compact popup that overflows fades the clipped edge and marks it with `data-overflow-start` and `data-overflow-end`. Set `--menu-compact-max-height` on the popup to raise its 24rem ceiling; it never exceeds the available height.
- The compact list is concentric: the popup has 4px of padding and the row's highlight radius is the popup's radius less that padding, so the two curves share a center at any radius or corner scale. Separators and shortcuts inset by the rows' 8px text inset. Select, combobox and autocomplete popups follow the same rule.
- Place `MenuGroupLabel` inside a group to give it an accessible name.
- Register shortcuts in the application. `MenuShortcut` displays the key combination.

## Keyboard

Arrow keys move between items. Enter activates an item. In LTR, Right Arrow opens a submenu and Left Arrow returns to its parent. In RTL, those keys reverse. Escape closes the menu and returns focus to its trigger.

[Run commands in an interactive menu](?path=/story/components-menu--interactive)

[Base UI Menu](https://base-ui.com/react/components/menu) · [Radix Dropdown Menu](https://www.radix-ui.com/themes/docs/components/dropdown-menu)
