---
"@agent-native/core": patch
---

A reviewable resource can opt in to `unreadFromOthers`, which counts a thread as unread for a person until they mark it read, when someone else or an agent has written in it. Their own comments never count. Other resources keep reading only the stored unread flag. Adds a nullable `read_at` column to review thread preferences (`thread-read-at` migration).
