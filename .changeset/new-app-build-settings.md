---
"@agent-native/core": patch
---

New apps fail production builds when required settings are missing. Existing apps that omit the setting get one warning. Set `diagnostics.failOnBuild` to `false` if your host supplies settings at startup.

Apps that already set `diagnostics.failOnBuild` to `true` now fail only when a required setting is missing or the database is local. Other problems produce a warning.
