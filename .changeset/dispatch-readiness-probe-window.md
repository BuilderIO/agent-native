---
"@agent-native/core": patch
---

Chat dispatch now waits for the full 15-second AI readiness probe window before returning an unavailable result, so slow valid status responses can still start the requested prompt.
