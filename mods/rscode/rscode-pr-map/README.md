# Pull Request Map for RSCode

Adapted from Agent-Native's `vscode-pr-map` mod for signed, notarized RSCode `v1.151.0.6` (`com.rokartur.rscode`) via RSCode's native VS Code extension host.

## What it does

Open a trusted project in RSCode. The extension is unavailable in Restricted Mode.

- Press **Control-Command-M** (or run **Pull Request Map: Open Comparison** from the Command Palette) to open a folder-grouped treemap of changed files for your working tree, any local Git range (`main..HEAD`, `HEAD~3..HEAD`), or a public GitHub pull request URL.
- Bigger changes get bigger tiles with proportional added/removed bars and inline diff snippets.
- Click any tile to jump straight into RSCode's native `vscode.diff` editor.
- Filter by filename or added symbol (`/`), mark files reviewed (**Option-Command-R**), step to the next or previous unreviewed file (**Option+]** / **Option+[**), and save private local notes inside your isolated RSCode profile.

## Isolation & removal

Installed exclusively inside Agent-Native's isolated RSCode `--extensions-dir` (`agent-native.rscode-pr-map`). Turning the mod off removes the extension directory and its `extensions.json` entry without modifying RSCode.app or your personal RSCode configuration.
