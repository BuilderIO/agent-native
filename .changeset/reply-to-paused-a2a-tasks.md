---
"@agent-native/core": patch
---

Fix `call-agent` dropping a user's text answer when resuming an A2A task that requested input. Agent-Native receivers now continue the caller's original task in the matching context. Retrying the same reply after a lost response returns the current task instead of applying the old answer to a new question. Queue and processing time limits restart when the answer is accepted. Passing only the task ID still checks progress without sending a message.
