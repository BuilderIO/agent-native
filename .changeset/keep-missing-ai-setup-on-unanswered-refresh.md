---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Keep the AI setup prompt actionable when a readiness refresh gets no answer after setup was last confirmed missing. `useAgentEngineConfigured` now returns a `setupHint` for this, while `state` and `missing` keep reporting the unreadable status.
