---
"@agent-native/core": patch
---

Workspace dev no longer piles up readiness probes on a slow-starting app: requests waiting for a cold app share its one probe and stop waiting when their client disconnects, and each probe attempt may take up to `WORKSPACE_PROXY_PROBE_TIMEOUT_MS` (default 10 seconds) instead of one second.
