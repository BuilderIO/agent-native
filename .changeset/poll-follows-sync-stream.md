---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Background checks that only watch for a change stop polling while the sync stream is connected. The navigate-command check now follows its app-state event instead of reading every 15 seconds, and a new `useSyncStreamConnected()` hook tells other loops when they can do the same. The multi-tab chat checks agent-team runs every 3 seconds only while a chat or sub-agent is running, and once a minute otherwise.
