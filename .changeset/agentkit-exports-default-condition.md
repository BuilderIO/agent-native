---
"@agent-native/agentkit": patch
---

Add a `default` condition to every AgentKit subpath export so CommonJS-style resolution of `@agent-native/agentkit/client` and friends no longer throws `ERR_PACKAGE_PATH_NOT_EXPORTED` when `pnpm action` loads a workspace config.
