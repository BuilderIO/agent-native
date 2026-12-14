---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Teach the agent how to handle a message that is only an attachment, in both the full and compact prompts. It reads the whole file first, follows it when it is a task addressed to the agent, and otherwise summarizes it and offers next steps. Typed text alongside a file still wins, and empty, unreadable, or truncated files are reported rather than guessed. `PromptComposer` hosts that pass `inlineTextAttachments={false}` now receive a long pasted-text chip as a file instead of having its body appended to the typed text.
