---
"@agent-native/core": patch
---

Keep idle Neon pool connections for four minutes on long-running servers instead of pg-pool's 10-second default, so chats on Cloud Run or Node stop reopening database connections.
