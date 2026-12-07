---
"@agent-native/core": patch
---

Reloading a chat after approving an action no longer drops the reply the agent wrote after the approval. The reply now stays in the thread, after the work it did before asking, and the agent sees it on the next turn.
