---
"@agent-native/core": patch
---

Avoid spurious stale lease failures when a durable agent run abort has already revoked its execution lease, and confirm the abort event and stop cutoff from one database snapshot.
