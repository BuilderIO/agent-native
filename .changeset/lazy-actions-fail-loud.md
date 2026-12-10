---
"@agent-native/core": patch
---

Deploy builds no longer fall back to loading every action at startup without saying so. The build fails when actions can't be loaded at build time, or when the lazy registry was built but nothing in the server imports it; set `AGENT_NATIVE_LAZY_ACTIONS=off` to keep the eager registry on purpose. Actions that import a `?bounded-task` source now load at build time, so those apps get lazy loading too. MCP requests load the action modules only after authentication.
