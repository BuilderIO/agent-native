---
"@agent-native/core": patch
---

When the app's server is on another origin (`runtime.apiBaseUrl`), signing in from a link too long to carry now returns to the same page without its query string, instead of the app's home page.
