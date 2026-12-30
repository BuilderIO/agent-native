# Compare syntax (Zed)

See the one expression that changed inside a file full of formatting edits.

## How it works

When enabled in Agent-Native Desktop's isolated Zed profile (`--user-data-dir`):

1. Adds a `Compare syntax` task to the isolated `tasks.json` (revealing cleanly in Zed's bottom terminal dock with clickable `path:line:col` jump links).
2. Binds `Opt+Shift+Cmd+D` (`alt-shift-cmd-d`) in the isolated `keymap.json` to spawn `Compare syntax`.
3. Installs an isolated executable helper (`bin/an-zed-compare-syntax.sh`) that:
   - Compares the active tracked file (`$ZED_FILE`) against `git HEAD` (or `--staged`, or any two explicit file paths).
   - Uses Difftastic (`difft`) automatically when installed, or falls back seamlessly to a built-in structural AST/token diff for TypeScript, JavaScript, JSON/JSONC, CSS/SCSS, HTML/SVG, and generic text with zero external setup required.
   - Ignores formatting-only churn (indentation, line wraps, quote style, optional semicolons, trailing commas, comment reflows) and highlights only the exact changed expressions.

## Undo

Turn **Compare syntax** off in the Store to remove the managed task, shortcut, and helper script while keeping your personal Zed settings, custom tasks, and keybindings untouched.
