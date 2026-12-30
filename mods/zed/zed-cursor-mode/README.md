# Cursor mode (Zed)

Style Zed in matte Cursor Dark Midnight and crisp Cursor Light with VS Code and Cursor muscle-memory keybindings.

## How it works

When enabled in Agent-Native Desktop's isolated Zed profile (`--user-data-dir`):

1. Installs `config/themes/cursor-modern.json` containing the **Cursor Dark Midnight** (matte `#181818` editor, `#141414` panels, `#1e1e1e` elevated popovers, crisp hairline borders, refined Cursor syntax highlighting) and **Cursor Light** (`#ffffff` editor, `#f8f8f8` panels, crisp slate borders) themes.
2. Updates `config/settings.json` with `"theme": { "mode": "system", "dark": "Cursor Dark Midnight", "light": "Cursor Light" }`, `"base_keymap": "VSCode"`, and balanced tab, indent guide, and font defaults while preserving JSONC comments and user overrides.
3. Adds non-conflicting Cursor shortcuts to `config/keymap.json`:
   - `Cmd+Shift+P` (`command_palette::Toggle`)
   - `Cmd+P` (`file_finder::Toggle`)
   - `Cmd+B` (`workspace::ToggleLeftDock`)
   - `Cmd+J` (`workspace::ToggleBottomDock`)
   - `Cmd+L` and `Cmd+I` (`agent::ToggleFocus`)
   - `Cmd+K` (`assistant::InlineAssist` in `Editor || Terminal`)

## Undo

Turn **Cursor mode** off in the Store to remove the managed theme file and shortcuts and restore your previous `theme`, `base_keymap`, and settings cleanly without touching other Zed mods (`Open workspace`, `Compare syntax`, `Ask from Zed`) or personal edits.
