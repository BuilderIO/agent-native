---
"@agent-native/core": patch
---

Keep `agent-native build` from failing with an unexpected EPIPE error when its stdout reader closes while build output is being relayed.
