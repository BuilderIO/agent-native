---
"@agent-native/core": patch
---

Collaboration routes now answer a transient database failure during access checks with a retryable 503 (`database_unavailable`) instead of an unhandled 500.
