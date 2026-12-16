---
"@agent-native/core": patch
---

Workspace app discovery now reuses the last directory list for up to 24 hours instead of 5 minutes, refreshing it in the background, and keeps that list in the shared cache so a new instance or deploy starts with it. Chats stop waiting out the 1.3-second discovery budget after a quiet spell or a deploy. When the directory refuses a caller, the shared list is dropped and each instance drops its own copy at its next refresh. Service-org lookups, which decide endpoint trust, still keep their last list for only 5 minutes and only in memory.
