---
"@agent-native/core": patch
---

Requests the UI sends to an API server on another origin now carry the CSRF marker, so state-changing calls such as reconnecting an MCP server no longer fail the same-origin check.
