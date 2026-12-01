---
"@agent-native/core": minor
---

Add a per-chat Leave out for what goes with each message. `context-leave-out-set` and `context-leave-out-list` (user-only actions, kept in Context X-Ray's directives table) record what a chat leaves out; the agent then sends that chat's later messages without your personal instructions or your memory index and memory preload when they are left out. Apps can honour their own items through `isContextLeftOut` from `@agent-native/core/server`. A new chat starts with nothing left out.
