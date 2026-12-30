# CodeEdit Agent-Native Runtime

Pinned official signed CodeEdit v0.3.6 (`CodeEditApp/CodeEdit`, MIT) integration for the Agent-Native Desktop Store via `apps/desktop/src/electron/NativeCodeEditorsSupport.ts`.

## Contents

- `source.json` - Pinned upstream commit (`05704cb7d2b19892ffcb9742b0ab3cc6116af165`), universal macOS DMG SHA-256 (`fa5478f80d591c15f08f5e7a93662b5baf33012718768bf0ae800b44ac4eeac9`), bundle ID (`app.codeedit.CodeEdit`), and Apple Developer ID Team (`9VS2VKC5LQ`).
- `verify-codeedit.ts` - Disposable isolated verifier (`env -i node mods/codeedit/verify-codeedit.ts [--dmg <cached.dmg>]`).

## Isolation & Safety

- Launches `CodeEdit.app/Contents/MacOS/CodeEdit` with `HOME`/`CFFIXED_USER_HOME` pointing to `<profileDir>/home` plus process-local Cocoa `NSArgumentDomain` flags (`-ApplePersistenceIgnoreState YES -SUEnableAutomaticChecks NO -SUAutomaticallyUpdate NO -SUHasLaunchedBefore YES -AgentNativeProfileDir <profileDir>`).
- `CFFIXED_USER_HOME` isolates `FileManager.default.homeDirectoryForCurrentUser`, keeping `settings.json`, `Themes/`, `Extensions/`, and caches under `<profileDir>/home/Library/Application Support/CodeEdit` so personal CodeEdit settings are never modified.
- macOS limitation note: macOS `cfprefsd` ignores `HOME`/`CFFIXED_USER_HOME` for `UserDefaults.standard`. Without modifying or re-signing the official bundle, CodeEdit's `AppDelegate`, Sparkle updater, and `RecentsStore` still read/write minor Cocoa/Sparkle preference keys in the user's `app.codeedit.CodeEdit` defaults domain (not `settings.json`).
- Editable workspace is the clean sibling `../layout/layout.json` validated against an explicit allowlist of editor, navigation, and terminal comfort keys. Accounts, keychain items, LSP commands, and developer settings are rejected.

## Review changes

With the mod enabled, open Review changes from the menu bar while the Store copy is active. Choose a Git project and mark each change as reviewed. Next Unreviewed skips completed changes. Marks are scoped to the Store profile and project. Editing a hunk clears its mark. Requires the macOS Git command line tools.
