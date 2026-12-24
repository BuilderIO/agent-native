---
"@agent-native/toolkit": patch
"@agent-native/core": patch
---

Let apps show the Extensions settings page only to people who already have an extension, with `useAgentSettingsTabs({ extensionTools: "existing" })`. Mark the switches that turn on extension creation as deprecated. Existing extensions keep working.
