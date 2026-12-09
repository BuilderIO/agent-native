---
"@agent-native/core": patch
---

`useAgentRouteState` no longer crashes with react-router 8.4 or later. It reads `navigation` and `revalidation` from `UNSAFE_DataRouterNavigationContext` when react-router exports it, and falls back to the data router state context on older versions.
