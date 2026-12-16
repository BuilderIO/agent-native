---
"@agent-native/dispatch": patch
---

`send-platform-message` and `create-pylon-ticket` send with stored credentials, so they now refuse identities every visitor shares, such as the `AUTH_DISABLED` identity outside local development.
