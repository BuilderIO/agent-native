# Open workspace (Zed)

Open a VS Code `.code-workspace` file and load every local project folder together in one Zed window.

## How it works

When enabled in Agent-Native Desktop's isolated Zed profile (`--user-data-dir`):

1. Adds an `Open workspace` task to the isolated `tasks.json` (with `hide: "on_success"` and `reveal: "no_focus"` so successful launches leave zero terminal clutter).
2. Binds `Opt+Shift+Cmd+O` (`alt-shift-cmd-o`) in the isolated `keymap.json` to spawn `Open workspace`.
3. Installs an isolated executable helper (`bin/an-zed-open-workspace.sh`) that:
   - Opens the active `.code-workspace` file (`$ZED_FILE`) directly when one is open, or opens a native macOS file picker filtered to `.code-workspace` files.
   - Parses JSON and JSONC (comments, trailing commas, UTF-8 BOM), resolves relative paths, `~/` paths, and `file://` URIs, deduplicates folders, and cleanly skips remote URIs (`vscode-remote://`, `ssh://`), missing paths, and VS Code-only settings/tasks.
   - Invokes Zed's verified CLI binary (`Zed.app/Contents/MacOS/cli --user-data-dir <profile> --new <folders...>`) so all local folders appear together in Zed's Project Panel.

## Undo

Turn **Open workspace** off in the Store to remove the managed task, shortcut, and helper script while keeping your personal Zed settings, custom tasks, and keybindings untouched.
