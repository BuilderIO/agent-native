---
"@agent-native/core": patch
---

Retry transient database login failures once in legacy-cookie session resolution and in release-owned server schema verification instead of answering a signed-in user with a 503.
