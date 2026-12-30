---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

When AI is paused because no one in the connected Builder space has a verified email, the chat now says so and links to Builder's verification page. It used to offer to resend the app account's verification email, which couldn't fix it. `isBuilderGatewayDeployConfigured` is exported from `@agent-native/core/server`.
