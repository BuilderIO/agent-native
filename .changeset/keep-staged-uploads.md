---
"@agent-native/core": patch
---

Keep idempotent `upload-image` uploads available when their staged receipt expires; only an explicit `cleanup: "delete"` removes the uploaded image.
