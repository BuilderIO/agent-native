---
"@agent-native/core": patch
---

Long MCP tool calls now send progress notifications (including a 15-second heartbeat) when the client supplies a progressToken, and actions can call `ctx.reportProgress?.()`.
