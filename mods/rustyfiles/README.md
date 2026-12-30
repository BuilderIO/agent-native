# RustyFiles

The Store downloads the official [RustyFiles 1.3.0 Mac release](https://github.com/gelenmedya/rustyfiles/releases/tag/v1.3.0). Upstream labels the Mac app beta. The universal binary requires macOS 26 or later and the Store enables it on Apple silicon. The [MIT source](https://github.com/gelenmedya/rustyfiles/tree/e8df0b4388445d16aad6bc0143b88ce3465b6105) and disk image are pinned in [source.json](source.json). The native installer checks SHA-256, the signed bundle and Developer ID, preserves quarantine, and requires Gatekeeper acceptance.

## Launch preferences

- **Solid windows** sets [`material`](https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/Settings.swift) to `solid`.
- **Media folders as tiles** enables [`adaptiveLayout`](https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/SettingsLayout.swift).

Quit and reopen the Store copy to apply changes. An explicit setting in `layout.json` takes precedence over the corresponding mod. Remove that setting to return to the mod or the app's own preference. Undo restores the saved layout.

The launcher uses a private home and temporary directory and opens the Home view. It supplies no path or selection, disables scripted state access, and leaves the default file manager unchanged. Upstream's [`RF_NOFERRY` mode](https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/AppDelegate.swift) suppresses session writes, nearby sharing, automatic folder organization and [background update checks](https://github.com/gelenmedya/rustyfiles/blob/v1.3.0/macos/Sources/RustyFiles/Updater.swift).

Mods use the process-local Cocoa argument domain. macOS can still share other app preferences by bundle ID. The launcher never edits the system preferences database. Removal preserves the profile, layout, user files and any independently installed copy.

## Compare folders

With the mod enabled, open Compare folders from the menu bar while the Store copy is active. Choose or drop two folders to see missing and changed files. Reveal a difference in Finder. The comparison reads file contents without copying or deleting anything.
