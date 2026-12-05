---
"@agent-native/core": patch
---

Deploy builds now load each app action's module on first use instead of at server startup. Action metadata (tool schema, HTTP config, flags) is captured at build time, so listings and route mounting work without loading actions; HTTP action routes load their one action, and agent turns, MCP, and A2A load all actions before running.
