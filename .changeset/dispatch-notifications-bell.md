---
"@agent-native/core": patch
"@agent-native/dispatch": patch
"@agent-native/toolkit": patch
---

Show notifications in a Notifications row in the Dispatch sidebar, and archive dismissed notifications through a new `archive-notification` action (also available to the agent) instead of deleting them. `NotificationsBell` now shows its text in the reader's language, which changes its English empty state to "No notifications yet." and its accessible name to "Notifications, N unread", and accepts `variant="sidebar"`, `collapsed` and `side`.
