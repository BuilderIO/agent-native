---
"@agent-native/core": patch
---

`AGENT_NATIVE_KEEP_WARM_CONCURRENCY` now works for single-app Netlify deploys too: keep-warm sends that many overlapping health requests each run, so that many server instances stay warm for a page load's burst of requests.
