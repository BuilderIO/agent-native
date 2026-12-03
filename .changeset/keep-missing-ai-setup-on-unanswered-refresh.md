---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Keep the AI setup card on screen, labelled as unconfirmed and with a retry, when a readiness refresh gets no answer after setup was last confirmed missing. `useAgentEngineConfigured` now returns a `setupHint` for this, while `state` and `missing` keep reporting the unreadable status; `BuilderSetupCard` accepts `statusUnavailable`. `PromptComposer` accepts `hideProviderStatusNotice` for hosts that already label an unreadable status.
