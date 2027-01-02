---
"@agent-native/core": patch
"@agent-native/dispatch": patch
"@agent-native/toolkit": patch
---

- Mint `workspace-app-chat` sessions for same-origin mounted workspace apps (for example on `*.builder.cloud`) using the shared deployment `A2A_SECRET` and verified workspace origin, with cold-start retry on transient 502/503/504 mint responses (ENG-14970).
- Hand off directly to `auto_continue` after a slice-bounded pending `call-agent` result instead of burning the end of a hosted time slice on a duplicate poll, coalesce repeated A2A task / paused subagent rows so `"<App> paused"` never stacks twice, and keep timeout recovery auxiliary controls (`Details`, `fork`, `copy`) grouped so the copy button never wraps alone in narrow chat panes (ENG-14971).
- Automatically retry transient 502/503 responses with bounded exponential backoff on initial sidebar chat history load so cold-booting apps recover without staying stuck on `"Couldn't load chats"` (ENG-14976).
