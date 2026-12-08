---
"@agent-native/core": minor
---

`isEmbedCopyDue` and `EMBED_COPY_REFRESH_INTERVAL_MS` (from `@agent-native/core/shared`) say when a page should ask a source app again for a fresh copy of a resource it keeps, such as an Analytics chart: once the copy is an hour old, and at most once an hour, counting asks that left the copy unchanged.
