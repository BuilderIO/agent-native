---
"@agent-native/core": patch
---

Keep cross-app `call-agent` calls inside a hosted run's time slice: the wait on a slow peer now ends before the slice does and returns the peer's taskId, so the next slice keeps polling the same task instead of the turn stopping at its time limit. Agent tool calls also get `deadlineAt` on their action context.
