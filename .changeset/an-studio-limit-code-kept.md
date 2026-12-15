---
"@agent-native/core": patch
---

Keep the `an_studio_limit_reached` error code on a 429 instead of retagging it `http_429`, show its message in chat instead of the provider rate-limit text, and export `getBuilderCreditUsage` from `@agent-native/core/server`.
