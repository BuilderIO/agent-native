---
"@agent-native/core": patch
---

A workspace-connection MCP bearer token is now sent only while the connection's request headers still match the ones the server was built with, not just its endpoint URL.
