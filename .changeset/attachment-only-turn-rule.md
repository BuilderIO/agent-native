---
"@agent-native/core": patch
---

Teach the agent how to handle a message that is only an attachment. It reads the whole file first, follows it when it is a task addressed to the agent, and otherwise summarizes it and offers next steps. Typed text alongside a file still wins, and empty, unreadable, or truncated files are reported rather than guessed.
