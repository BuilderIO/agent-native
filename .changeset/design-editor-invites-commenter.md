---
"@agent-native/core": patch
---

`grantResourceAccess` accepts `actorMinRole`, so an app action can let editors grant a weaker role while every other sharing rule still applies, and the sharing entry point exports `grantResourceAccess` and `announceResourceAccessChange`.
