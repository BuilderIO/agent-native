---
"@agent-native/core": patch
---

A run restarted under the same run id now continues its event sequence instead of failing with `AgentRunEventNotPersistedError` at sequence 0.
