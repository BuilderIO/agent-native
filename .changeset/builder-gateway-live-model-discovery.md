---
"@agent-native/core": patch
---

Read the Builder LLM gateway's live `/discover` model list at runtime (1h TTL cache, falling back to the bundled catalog when unreachable) so newly launched gateway models appear in the Builder model picker and work without a core release.
