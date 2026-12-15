---
"@agent-native/core": patch
---

Search registrations can set `semanticChunkLimit` to embed more of each resource for meaning search, such as a whole call transcript; a long resource's embedding calls go out together and are taken from the provider's budget together, up to what one window of it allows.
