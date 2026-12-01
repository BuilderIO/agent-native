---
"@agent-native/core": patch
---

Avoid allocating a UTF-8 copy of action requests that are already too large for implicit browser keepalive.
