---
"@agent-native/core": patch
---

Concurrent org directory reads for the same caller now share one request to Dispatch instead of each sending their own. Dispatch's org app directory also reads workspace apps in place instead of calling its own deployment over HTTP, which cost a second function invocation on every cache miss and sometimes timed out with a 503.
