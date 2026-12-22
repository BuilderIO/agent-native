---
"@agent-native/core": patch
---

Retry Builder gateway internal errors that arrive coded as `invalid_request` or `invalid_request_error`. Malformed-request errors remain terminal.
