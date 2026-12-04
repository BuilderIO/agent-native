---
"@agent-native/core": patch
---

`embedApp()` and `embedRoute()` take `display: "inline"` for one piece of an app, such as a clip's player or one chart. A piece leaves out the `preferredDisplayMode: "fullscreen"` hint, so Claude keeps it in the chat instead of opening its side panel, and a ChatGPT directory host sizes it to its content instead of showing the launcher that fills the pane. `"fullscreen"`, the whole app, stays the default. `EmbedAppDisplay` is exported.
