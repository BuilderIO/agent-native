---
"@agent-native/core": patch
---

Import the LaunchDarkly Node SDK with a static specifier so server bundles package it for apps that declare it, instead of failing with a missing optional peer at runtime.
