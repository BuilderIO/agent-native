---
"@agent-native/mod": patch
"an-mod": patch
---

Keep `resolve --verify` from publishing an interrupted mod change. Retrying `--commit` now checks the current edit against the verified candidate before updating the mod branch.
