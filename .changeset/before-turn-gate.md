---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Add `registerBeforeAgentTurnGate` so a host app can hold a chat message before it is sent and cancel it; a cancelled message stays in the composer with no error.
