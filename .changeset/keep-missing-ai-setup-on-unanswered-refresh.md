---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

When AI setup was last confirmed missing and a later readiness check gets no answer, keep the setup card on screen instead of dropping it. `useAgentEngineConfigured` returns an optional `setupHint` for this, while `state` and `missing` keep reporting the unreadable status. `BuilderSetupCard` accepts `statusUnavailable` (shows the existing unconfirmed-status label with Retry) and `retryRepeatable` (keeps Retry usable after each attempt without changing the label). `PromptComposer` accepts an optional `hideProviderStatusNotice` for hosts that already label an unreadable status; it only hides the composer's own unavailable notice.
