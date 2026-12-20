# Mail commands

Press `Cmd+Shift+P` in Mailspring to type an action and apply it to the selected message. The palette sizes strictly to the matching results, reads live shortcut hints from Mailspring's active keymap, and uses crisp native light-surface contrast. Turning the mod off removes the plugin folder from the managed Mailspring profile and returns to stock Mailspring on next launch.

## Where to find it and how to verify

1. Turn on **Mail commands** in Agent-Native for Mailspring, then launch (or restart) Mailspring.
2. Focus a mailbox window and press `Cmd+Shift+P` (`mod+shift+p`).
3. Type a partial query such as `arch` to filter commands (Archive, Archive and open next, Archive and open previous, Search mail) and confirm the dialog shrinks tightly to the matching rows with live keymap badges.
4. Use `ArrowUp` / `ArrowDown` and press `Enter` to close the modal and dispatch the command, or press `Escape` to dismiss without acting.
5. Turn the mod off in Agent-Native and relaunch Mailspring. Confirm `Cmd+Shift+P` no longer opens the palette and `profile/packages/keyboard-triage` is absent.

## Affected files and symbols

`changes.patch` is an additive Mailspring plugin tree materialized into `<profile>/packages/keyboard-triage/` only while enabled:

- `package.json`: Mailspring plugin manifest (`name: "keyboard-triage"`, `displayName: "Mail commands"`, `version: "2.0.0"`, `main: "./lib/main"`, GPL-3.0).
- `keymaps/keyboard-triage.json`: binds `keyboard-triage:toggle` to `mod+shift+p`.
- `lib/main.js`: registers `keyboard-triage:toggle` via `AppEnv.commands.add`, opens the modal with `height: "auto"` and `width: 460`, and dispatches selected commands via `Actions.composeNewBlankDraft()` or a bubbling `CustomEvent`.
- `lib/commands.js`: exports `COMMANDS`, `filterCommands(query)`, `formatKeystroke(raw, platform)`, and `resolveShortcutKeys(entry, keymaps, platform)` aligned with `keymaps/displayed-keybindings.ts`.
- `lib/palette.js`: exports `KeyboardTriagePalette`, subscribing to `AppEnv.keymaps.onDidReloadKeymap`, rendering live `<kbd>` keycaps, and handling keyboard navigation.
- `styles/keyboard-triage.less`: auto-sized modal chrome, refined native selection tint, and crisp macOS keycap styling.

## Undo

Disable **Mail commands** (`setMod(false)`) to remove `<profile>/packages/keyboard-triage`. User accounts, mail database, and local source edits remain untouched.
