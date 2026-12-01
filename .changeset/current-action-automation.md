---
"@agent-native/core": patch
---

`currentActionAutomation()` from `@agent-native/core/action` returns the automation run the current action call belongs to, or undefined outside one. It reads the outermost call, so code deep inside a run, including an MCP-managed automation's calls whose caller is `"mcp"`, can tell that it was started by an automation.
