---
"@agent-native/core": patch
---

Agent suggestions skip their 30-second reload while the sync stream is connected, and the run status check stops polling a thread the chat has confirmed idle until the next message.
