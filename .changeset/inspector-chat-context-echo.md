---
"@agent-native/core": patch
---

Stop a tab re-reading its own agent chat context writes. Persisting the context now names the tab as the writer, so the sync echo is ignored instead of triggering a read-back on every edit.
