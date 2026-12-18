---
"@agent-native/core": patch
---

Chat requests start connecting the caller's MCP servers before request preparation, and idle MCP connections are kept for an hour instead of 15 minutes, so the first chat after a quiet spell starts sooner.
