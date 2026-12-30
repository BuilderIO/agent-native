---
"@agent-native/mod": patch
"an-mod": patch
---

Clear PhotoCraft's pending save status in standalone browsers, which cannot confirm downloads, while keeping the document marked unsaved. Surface host download-start failures instead of falling back to an unconfirmed browser download, and reject duplicate pending saves.
