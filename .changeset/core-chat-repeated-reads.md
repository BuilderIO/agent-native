---
"@agent-native/core": patch
---

Cut repeated database reads before an agent chat run starts: a thread row and an OAuth token row are each read once per request until that request writes them, a new turn binds its initiator in one statement, the run claim takes its continuation-order lock once, and the queued-submission check no longer repeats store readiness inside the claim transaction.
