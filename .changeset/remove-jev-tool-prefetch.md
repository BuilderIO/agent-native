---
"@agent-native/core": patch
---

Stop ranking tools with Jev before each chat turn's first model call. The turn starts with its curated tools and loads others through `tool-search`, which already ranks with Jev, so a warm turn no longer waits about half a second before the model starts.
