---
"@agent-native/core": patch
"@agent-native/toolkit": patch
"@agent-native/dispatch": patch
---

Ensure Dispatch's "Open in new tab" always opens the standalone app URL (never Dispatch's `/apps/<id>` iframe host), add "Open in new tab" to the sidebar app context menu, and auto-detect iframes and embedded desktop/chat browsers (Electron, T3 Code, ChatGPT/Codex, Claude Desktop, Cursor, Windsurf, Tauri) so opening an app navigates directly to the standalone app at its root URL instead of loading inside Dispatch's iframe.
