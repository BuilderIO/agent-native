---
"@agent-native/core": patch
---

Let a snapshot adoption check commit its own update in place of the editor's proposal and check the caller's access again once the document is read under its write lock, and let a host fill a live document again with the saved text it was seeded with and has lost since
