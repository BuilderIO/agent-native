---
"@agent-native/core": patch
---

A slow chat setup's log line now names the functions behind its database queries, with each one's query count and time. Production server builds keep function names through minification, so those names and every server stack trace read as in the source instead of `Xyi`.
