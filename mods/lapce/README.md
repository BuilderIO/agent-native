# Lapce Agent-Native Runtime

Pinned official signed Lapce v0.4.6 (`lapce/lapce`, Apache-2.0) integration for the Agent-Native Desktop Store via `apps/desktop/src/electron/NativeCodeEditorsSupport.ts`.

## Contents

- `source.json` - Pinned upstream commit (`b012cef466741528f338879fa708355217fc40bd`), universal macOS DMG SHA-256 (`d4ba42218148446c265c6a823107a969b3b0dca5e14df834563f2859927228f5`), bundle ID (`io.lapce`), and Apple Developer ID Team (`CYSGAZFR8D`).
- `verify-lapce.ts` - Disposable isolated verifier (`env -i node mods/lapce/verify-lapce.ts [--dmg <cached.dmg>]`).

## Isolation & Safety

- Launches `Lapce.app/Contents/MacOS/lapce` with `--wait --new --plugin-path <profileDir>/extra-plugins` and `HOME`/`CFFIXED_USER_HOME` pointing to `<profileDir>/home` plus isolated `XDG_*` directories.
- Because Lapce resolves `directories::ProjectDirs::from("dev", "lapce", "Lapce-Stable")` from `HOME`, `settings.toml`, `keymaps.toml`, `local.sock`, `db/`, `logs/`, `plugins/`, and `themes/` stay inside `<profileDir>/home/Library/Application Support/dev.lapce.Lapce-Stable` and never touch personal Lapce settings.
- Editable workspace is the clean sibling `../layout/layout.json` validated against an explicit allowlist of editor/UI keys (`core.modal`, `core.color-theme`, `editor.*`, `ui.open-editors-visible`). Terminal commands, shell overrides, and plugin binaries are never managed or allowlisted.

## Review changes

With the mod enabled, open Review changes from the menu bar while the Store copy is active. Choose a Git project and mark each change as reviewed. Next Unreviewed skips completed changes. Marks are scoped to the Store profile and project. Editing a hunk clears its mark. Requires the macOS Git command line tools.
