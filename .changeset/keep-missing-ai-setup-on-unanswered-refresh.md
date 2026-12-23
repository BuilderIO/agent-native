---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

When AI setup was last confirmed missing and a later readiness check gets no answer, keep the setup card on screen instead of dropping it. `useAgentEngineConfigured` returns an optional `setupHint` for this, while `state` and `missing` keep reporting the unreadable status. `BuilderSetupCard` can show the localized “Couldn't confirm AI is ready.” message with Retry, and `retryRepeatable` keeps Retry usable after each failed attempt. `PromptComposer` accepts an optional `hideProviderStatusNotice` for hosts that already show this message; it only hides the composer's own unavailable notice. When the server refuses a send because setup is missing, `rememberAgentEngineSetupRefusal` shares that with every setup card for the same status source, for the session the message was sent in.
