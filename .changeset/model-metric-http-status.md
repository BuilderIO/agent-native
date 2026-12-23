---
"@agent-native/core": patch
---

Report an HTTP 4xx or 5xx status as `error.type` for a run's final failed model call when it has no error code and was still active when the run failed, instead of `_OTHER`.
