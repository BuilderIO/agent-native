---
"@agent-native/core": patch
---

Wait for LaunchDarkly to initialize before evaluating flags, so a cold server no longer reads every flag as off.
