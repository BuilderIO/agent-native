---
"@agent-native/core": patch
---

When a Slack (or other messaging) run stops because a tool needs a connection, such as a GitHub request with no working workspace connection, the reply now says what isn't connected and who can fix it, instead of "The model finished without a visible answer." The app's own chat shows a connect card for that stop, but messaging platforms only show text, so the reply was empty. In a channel, where the bot acts as the workspace's shared account, it names a workspace admin; in a direct message, it points the person to the thread in Dispatch.
