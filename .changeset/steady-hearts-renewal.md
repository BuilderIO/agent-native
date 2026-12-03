---
"@agent-native/core": patch
---

Retry lease renewals after a hung heartbeat attempt while bounding unsettled requests so a stalled database cannot exhaust the connection pool.
