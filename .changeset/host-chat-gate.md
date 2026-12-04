---
"@agent-native/core": minor
"@agent-native/toolkit": minor
---

Apps embedded in a host chat (the Agent-Native desktop pane, or Claude and Codex as an MCP App) now have no chat of their own. `useHostChat()` / `getHostChat()` report the host; the shared sidebar, toggle button, and chat shortcuts render nothing; `PromptComposer` drops its model picker and AI connection gate because the host owns the model; and `sendToAgentChat` sends every prompt to the host with `submitToHostChat`, showing a visible error when the host does not take it.
