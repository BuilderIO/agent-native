---
"@agent-native/core": patch
---

Add `agent.runPipeline` (`AGENT_RUN_PIPELINE`). Set to `resolved`, a chat turn loads the settings it reads before the model call in one statement instead of one per row.
