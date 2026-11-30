---
"@agent-native/core": patch
"@agent-native/dispatch": patch
---

A Slack bot token that comes from the server's environment, on a deployment that isn't a trusted self-hosted one, now counts as shared. When Slack rejects a shared token, the Slack status no longer counts it as this workspace's: the channel isn't configured unless a managed Slack workspace is connected, `details.botTokenShared` is set, and the error says the server's token was rejected and how to connect instead. Dispatch's Messaging page then shows the ordinary unfinished setup ("Not configured", "Finish setup to connect") instead of "Token rejected" and advice to reinstall an app the workspace never installed, and the legacy token row offers a field to save the workspace's own token. "Connected" now needs the channel both enabled and configured, so a channel enabled for the whole deployment without credentials that work here no longer shows "Connected" or "Messages are flowing".
