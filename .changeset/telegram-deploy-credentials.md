---
"@agent-native/core": patch
---

Read Telegram, WhatsApp and Microsoft Teams bot credentials from the app environment in a self-hosted production app with a shared database, so replies are sent. The deployed values are used only by the integration adapter's own reply calls for a queued message of that platform, not by the agent's tools in that turn, and by requests from the organization that owns that platform's integration (or from the owner of a personal integration). Other organizations on the deployment, and every signed-in request in a hosted workspace, still do not get them. Until such a bot has an owner, only a deployment admin can turn it on or off, since that records its owner.
