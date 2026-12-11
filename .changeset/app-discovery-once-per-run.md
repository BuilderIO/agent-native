---
"@agent-native/core": patch
---

Agent chat starts workspace-app discovery once when a run begins and shares it between the system prompt and the context preload, so building the system prompt no longer waits up to 1.3 s on a second directory read after reference prefetch. Analytics references no longer carry an embedding similarity, so the high-similarity override for unranked references is removed.
