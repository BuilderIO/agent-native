---
"@agent-native/core": patch
---

Deploy builds no longer import an action's module for preflight, wrong-method or unauthorized requests to its route. One action module that fails to import no longer fails every agent, MCP and A2A request; that action's own calls fail with the import error. Helpers that fall back when an action's code throws now rethrow when the action has not loaded, instead of answering with a fallback.
