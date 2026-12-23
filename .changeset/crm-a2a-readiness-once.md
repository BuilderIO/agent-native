---
"@agent-native/core": patch
---

Framework routes now return a retryable 503 after one readiness deadline instead of blocking through duplicate waits.
