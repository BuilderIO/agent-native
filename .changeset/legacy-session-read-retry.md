---
"@agent-native/core": patch
---

Retry a legacy cookie session lookup once after a brief database login failure instead of answering a signed-in user with a 503.
