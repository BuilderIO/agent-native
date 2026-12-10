---
"@agent-native/core": patch
---

A messaging request whose first run died before saving anything (a Slack request that stalled, say) now sends the user's question again when the retry job picks it back up. Before, the retry counted as a later chunk and only told the model to continue, so the model had no question and could answer a different one.
