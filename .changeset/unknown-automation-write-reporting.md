---
"@agent-native/core": patch
---

Pause automations after uncertain writes, including when recovery finds a dispatched write without a completion event. Preserve the in-flight outcome during resume and record blocked queued runs as skipped.
