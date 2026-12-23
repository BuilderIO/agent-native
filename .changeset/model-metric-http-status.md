---
"@agent-native/core": patch
---

A streamed model attempt with no error code now reports its HTTP 4xx or 5xx status as `error.type` instead of `_OTHER`.
