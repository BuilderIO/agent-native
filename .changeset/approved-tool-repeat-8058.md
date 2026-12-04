---
"@agent-native/core": patch
---

Send "Waiting for your approval to run X." before a paused tool's approval card instead of after it, so the note no longer shows up after the reply that follows the approval, live or in the next turn's history. The note starts a new paragraph when the turn has already shown text, and it is sent once when the same tool pauses more than once in one step.
