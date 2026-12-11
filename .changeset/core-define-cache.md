---
"@agent-native/core": minor
---

Add `@agent-native/core/cache`, one caching API for the framework and apps. `defineCache({ name, ttlMs, maxEntries })` gives a bounded TTL cache with `get`, `set`, `getOrLoad`, `delete`, and `clear`. It never caches a failed load, and a load that overlaps an invalidation is not cached either. `requestScopedMap()` covers reads repeated within one request. A cache marked `shared: true` stores its entries through the driver set in `defineAppConfig({ cache: { driver } })`, so an app can plug in Redis, Valkey, or another store. Without one, every cache stays in its own process, as before. Core's own TTL and per-request caches now use this API.
