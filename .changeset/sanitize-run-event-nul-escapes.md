---
"@agent-native/core": patch
---

Sanitize NUL escapes in stored run events so one binary tool result cannot make private-history checks fail with `thread_history_unavailable` for every thread.
