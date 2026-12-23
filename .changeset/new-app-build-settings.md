---
"@agent-native/core": patch
---

New apps fail production builds when required settings are missing. Existing apps get one warning. Set `diagnostics.failOnBuild` to `false` if your host supplies settings at startup.
