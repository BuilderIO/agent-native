---
"@agent-native/core": patch
---

Apps with `leanPrompt: true` now give A2A and `ask_app` receivers compact, lazily loaded resources by default, and delegated prompts no longer build a database schema block they cannot use. An explicit `lazyContext: false` still loads full resources.
