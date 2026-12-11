---
"@agent-native/core": patch
---

Caches defined with `shared: true` now default to a Postgres driver on the app's own database (an UNLOGGED `_framework_cache` table with a recurring expiry sweep) when no `cache.driver` is configured.
