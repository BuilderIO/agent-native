---
"@agent-native/core": patch
---

Serverless builds put all statically imported server code in one `server-initial` chunk, so a cold instance opens a few files instead of hundreds before answering. Route warmup no longer prefetches `.data` for routes with a `clientLoader`, matching React Router.
