---
"@agent-native/core": patch
---

Keeps the Anthropic tools list fixed for the whole run: tool-search results load deferred tool schemas through `tool_reference` blocks instead of growing the tools array, so the prompt cache is no longer invalidated by a search.
