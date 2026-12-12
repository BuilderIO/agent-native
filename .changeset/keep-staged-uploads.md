---
"@agent-native/core": patch
---

Retain the uploaded image and its committed idempotent `upload-image` retry handle until explicit `cleanup: "delete"`; an expired staged receipt now commits instead of deleting the image.
