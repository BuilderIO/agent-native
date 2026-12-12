---
"@agent-native/core": patch
---

The dbt provider API no longer falls back to one account's Semantic Layer host; each request uses its connection's configured URL, and a connection without one fails with a clear error.
