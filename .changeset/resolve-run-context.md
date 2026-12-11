---
"@agent-native/core": patch
---

Add `agent.runPipeline` (`AGENT_RUN_PIPELINE`). Set to `resolved`, a chat turn loads the settings it reads before the model call in one statement and shares one read of the thread, its editor access and its context directives between the steps that check them. Every turn also skips the thread-source update once the source is set, and the access re-read when persisting the user's message.
