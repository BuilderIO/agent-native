---
"@agent-native/core": patch
---

Context token counting no longer spends seconds of CPU on a tool result with a very long run of text without spaces, such as a 70,000-character string: it now counts such a run in slices, which keeps the work linear. Text without such a run counts exactly as before.
