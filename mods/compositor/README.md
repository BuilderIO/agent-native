# Compositor

The Store downloads the official [Compositor 2.2.1 release](https://github.com/robbietilton/Compositor/releases/tag/v2.2.1) for Apple silicon and macOS 26 or later. The [MIT source](https://github.com/robbietilton/Compositor/tree/bc83bd51e8b0e5c8c853dc5cfcdeba4edde6c558) and disk image are pinned in [source.json](source.json). The native installer checks SHA-256, the signed bundle and Developer ID, preserves quarantine, and requires Gatekeeper acceptance.

Keep a copy of your project before saving in 2.2.1. Compositor 1.9.5 cannot open projects saved in this version.

## Launch preferences

- **Match Mac appearance** sets [`compositorAppearance`](https://github.com/robbietilton/Compositor/blob/v2.2.1/Compositor/UI/CompositorAppearance.swift) to `Auto`.
- **Show Navigator** enables [`navigator.visible`](https://github.com/robbietilton/Compositor/blob/v2.2.1/Compositor/CompositorApp.swift) at 300% zoom and above.

Quit and reopen the Store copy to apply changes. An explicit setting in `layout.json` takes precedence over the corresponding mod. Remove that setting to return to the mod or the app's own preference. Undo restores the saved layout.

The launcher uses a private home and temporary directory, suppresses window restoration and automatic Sparkle checks, and denies [MCP control](https://github.com/robbietilton/Compositor/blob/v2.2.1/Compositor/IO/EditorAutomation.swift) for that process. It supplies no project or file to open. Mods use the process-local Cocoa argument domain. macOS can still share other app preferences such as recent files by bundle ID. The launcher never edits the system preferences database. Removal preserves the profile, layout, projects and any independently installed copy.

## Compare edits

With the mod enabled, open Compare edits from the menu bar while the Store copy is active. Choose, drop or paste two images and drag the divider to compare them. Saved .comp projects use their Quick Look preview. Images are scaled to at most 2048 pixels on the long edge.
