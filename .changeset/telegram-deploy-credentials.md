---
"@agent-native/core": patch
---

Read Telegram, WhatsApp and Microsoft Teams bot credentials from the app environment in a self-hosted production app with a shared database, so replies are sent. The deployed values are used only by the bot's own integration run and by requests from the organization that owns that platform's integration (or from the owner of a personal integration). Other organizations on the deployment, and every signed-in request in a hosted workspace, still do not get them.
