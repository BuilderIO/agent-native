# Peel the Stack for RSCode

Adapted from Agent-Native's `vscode-peel-stack` mod for signed, notarized RSCode `v1.151.0.6` (`com.rokartur.rscode`) via RSCode's native VS Code extension host.

## What it does

Open a trusted project in RSCode. The extension is unavailable in Restricted Mode.

- Press **Control-Command-K** (or run **Peel the Stack: Open Stack** from the Command Palette) and choose a commit range (`main..HEAD`, `HEAD~5..HEAD`) or comma-separated branch chain (`main, parser, formatter, ui`).
- Start on the **All** layer to see the net combined diff across the whole stack.
- Click any numbered layer or press **Up** / **Down** (or **Option-Command-Up/Down**) to peel out what that commit changed by itself, including badges showing which files were later edited by higher layers.
- Click any file card to open RSCode's native `vscode.diff` editor for that exact layer or the combined stack. Press **Esc** to return to the combined view.

## Isolation & removal

Installed exclusively inside Agent-Native's isolated RSCode `--extensions-dir` (`agent-native.rscode-peel-stack`). Turning the mod off removes the extension directory and its `extensions.json` entry without modifying RSCode.app or your personal RSCode configuration.
