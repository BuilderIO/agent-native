---
"@agent-native/core": patch
---

Record a failed action's typed error code as `failure_code` on `action_failed`, so funnels can tell limit hits and other known failures apart per user. Codes that are not plain identifiers are recorded as `other`; private actions and failures with no code of their own record none.
