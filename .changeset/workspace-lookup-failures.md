---
"@agent-native/core": patch
---

A failed workspace or credential lookup no longer passes as Personal, signed out or not connected. The Builder agent-run and peer-agent probe routes now pick their workspace the way an agent chat run does: an explicit Personal choice stays Personal, and a workspace that can't be read refuses the request. A failed Builder credential lookup answers 503 with Retry-After when the store is briefly down and 500 otherwise. An OAuth secret that can't be read shows as unknown in the secrets list, and its connection test fails, where both used to say it wasn't connected.
