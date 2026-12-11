---
"@agent-native/core": patch
---

Builder credit usage now returns 424 instead of 502 when Builder answers with a 4xx (other than 429), so the sidebar poll stops paging the 5xx alert.
