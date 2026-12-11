---
"@agent-native/core": patch
---

Workspace app discovery no longer waits on the org directory once it has an answer: after the 60-second cache lapses, a turn gets the last directory list (up to 5 minutes old) at once while a single background request refreshes it. A refused caller stops getting the old list. Slow run setup and late discovery now log where their time went.
