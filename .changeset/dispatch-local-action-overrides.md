---
"@agent-native/dispatch": patch
---

Let same-named local actions in a consuming app's `actions/` directory override `@agent-native/dispatch` package actions in `dispatchAgentChatPlugin`, while preserving `dispatch.directAppActions` additions when not overridden locally.
