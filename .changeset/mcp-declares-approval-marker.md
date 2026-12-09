---
"@agent-native/core": patch
---

MCP `tools/list` now marks each tool with `agent-native/declaresApproval`, so clients can tell a tool that declares its approval rule from one that only sets `destructiveHint`.
