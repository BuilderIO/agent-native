---
"@agent-native/core": patch
---

Let a restarted Nitro dev worker reopen its PGlite database when the previous worker thread was terminated while holding the lock, instead of looping on "already owned by process".
