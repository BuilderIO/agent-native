---
"@agent-native/mod": patch
"an-mod": patch
---

Let mod downloads finish on slow connections. The CLI now gives up when no data arrives for 12 seconds, not after 12 seconds in total.
