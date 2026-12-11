---
"@agent-native/core": patch
---

Caches defined with `shared: true` now default to a Postgres driver on the app's own database (an UNLOGGED `_framework_cache` table; writes delete expired entries in the background, at most once every five minutes per process) when no `cache.driver` is configured.
