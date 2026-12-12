---
"@agent-native/core": patch
---

The `connection-deleted` workspace-connection lifecycle event now carries the deleted row's `provider`, so a listener can clean up provider credentials whichever path deleted the row.
