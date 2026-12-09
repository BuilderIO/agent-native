---
"@agent-native/core": patch
---

Prevent framework database helpers from starting new statements after action cancellation, with an explicit cleanup scope for compensating work.
