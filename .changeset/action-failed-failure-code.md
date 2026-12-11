---
"@agent-native/core": patch
---

Record a failed action's typed error code as `failure_code` on `action_failed`. A code is kept as written when it is up to 64 characters of letters, digits, `_` and `-` in one case, or mixed-case letters without digits (`DOCUMENT_NOT_FOUND`, `stale_revision`, `DeviceNotRegistered`); anything else, including token-shaped strings, is recorded as `other`. Private actions and failures with no code of their own record none.
