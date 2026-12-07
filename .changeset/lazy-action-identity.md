---
"@agent-native/core": patch
---

Make actions a deploy build loads on first use behave like the actions they stand in for. A lazy entry, and any copy of it, now resolves its execution key and schema through the action it loaded, and its manifest carries the input-schema verdict. A clean refusal such as `NoWriteError` or an error thrown before any write no longer reads as an unknown write that blocks every later call of the action in the turn, refused calls are recorded in audit and tracking again, prepared arguments are validated once, and an action whose schema cannot be advertised stays out of tool lists. Preparing or running a call of a lazy entry that has not loaded now throws `LazyActionNotLoadedError` instead of silently treating it as an action with no identity. MCP script-write recovery now loads the action its reconcile or fence needs, and the lazy manifest refuses symbol properties it would drop so such an action stays eager.
