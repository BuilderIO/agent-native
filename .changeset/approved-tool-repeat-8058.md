---
"@agent-native/core": patch
---

Send "Waiting for your approval to run X." before a paused tool's approval card instead of after it, so the note no longer shows up after the reply that follows the approval, live or in the next turn's history. The note starts a new paragraph when text already streamed in that message, and waiting copy no longer repeats across pauses of the same tool.
