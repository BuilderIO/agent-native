---
"@agent-native/core": patch
---

Return a conflict response when a queued submission wins a late message ID race. Wait for admission before making the run available to background workers, and preserve the setup-resume claim held by another request for the same turn.
