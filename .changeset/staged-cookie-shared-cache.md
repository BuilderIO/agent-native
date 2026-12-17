---
"@agent-native/core": patch
---

Never let a shared CDN cache store a page that carries a session cookie. A session refresh staged during a page request was appended to the cacheable server-rendered page, so the CDN could hand one user's session to every later visitor. Such responses are now sent with `no-store`.
