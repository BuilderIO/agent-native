---
"@agent-native/core": patch
---

Fix `call-agent` dropping a user's text answer when resuming an A2A task that requested input. Passing only the task ID still checks progress without sending a message.
