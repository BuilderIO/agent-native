---
"@agent-native/core": patch
---

The built-in `open_app` MCP tool now names the app's own id. Its `app` parameter says to leave it out to open this app and gives this app's id, instead of the fixed example `'mail'`. An unknown app id now fails with an error that names this app's id and says to leave `app` out or, where it's offered, call `list_apps`, so a model connected to an app such as `mail-2` can recover instead of stopping.
