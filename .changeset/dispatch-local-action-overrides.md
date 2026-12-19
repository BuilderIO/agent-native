---
"@agent-native/dispatch": patch
---

Add `createDispatchAgentChatPlugin({ actions })` so consuming apps can pass replacement actions for existing `@agent-native/dispatch` actions directly (preserving overrides in bundled/serverless deployments where filesystem discovery is unavailable), and scope local `actions/` discovery in `dispatchAgentChatPlugin` to existing Dispatch actions while preserving `dispatch.directAppActions` additions.
