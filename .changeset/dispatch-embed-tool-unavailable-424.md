---
"@agent-native/dispatch": patch
---

Report a target app that does not expose `create_embed_session` as a typed 424 `embed_session_tool_unavailable` error instead of an unhandled 500. Only the locally refused, never-sent call is mapped; other embed errors are unchanged.
