---
"@agent-native/core": patch
---

A script write whose approval rule asks can now opt into `run-script` with `mcpScriptApproval` on `defineAction`. Its calls pause instead of being refused: the server keeps the script's continuation and a batch of the waiting changes, asks the MCP client once with a form that has one approve-or-deny field per change, and resumes the script with the answers. Denied changes never run, an approved change runs only with the exact arguments that were approved, and a script gets at most two approval rounds of up to 25 changes each. Actions without `mcpScriptApproval` behave as before, and no first-party app opts in yet.
