---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Host chat helpers (`useHostChat`, `getHostChat`, `isEmbeddedInHostChat`, `submitToHostChat`, and the host chat events) now import from `@agent-native/core/client/host-chat` instead of `@agent-native/core/client/agent-chat`.
