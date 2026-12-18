---
"@agent-native/core": patch
---

Every chat turn now loads the settings it reads before the model call in one statement, and shares one read of its thread, editor access and context directives. `AGENT_RUN_PIPELINE` is removed; setting it does nothing.
