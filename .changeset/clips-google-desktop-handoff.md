---
"@agent-native/core": patch
---

Google sign-in started from Agent-Native Desktop in Clips now opens in the system browser and returns to the app, like the other hosted apps, instead of finishing on the "Open Agent-Native" page inside the app. Core exports `desktopOAuthHandoffScheme` and `DESKTOP_OAUTH_HANDOFF_HEADER` for apps with their own Google start route.
