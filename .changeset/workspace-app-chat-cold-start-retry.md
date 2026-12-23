---
"@agent-native/dispatch": patch
---

Retry app chat reads (`mode`, `threads`, `runs/list`) briefly when a freshly deployed or cold app answers with a 502, 503, or 504 or drops the connection, so opening an app right after a deploy no longer shows chat errors. Chat turns and other writes are never replayed. The app chat rail also re-checks once before showing its "unavailable" message.
