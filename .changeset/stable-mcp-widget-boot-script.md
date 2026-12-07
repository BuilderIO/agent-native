---
"@agent-native/core": patch
---

Fix a React hydration mismatch on the MCP app widget first-paint script in workspace runtimes by embedding a fixed resolver source instead of `Function.prototype.toString()`, so server and client bundles render identical script text.
