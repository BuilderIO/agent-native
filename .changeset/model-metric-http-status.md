---
"@agent-native/core": patch
---

Report the HTTP status as `error.type` on the model call duration metric when a failed call has a status but no error code, instead of `_OTHER`.
