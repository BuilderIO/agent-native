---
"@agent-native/core": patch
---

Add `registerCsrfExemptPath` so an app can exempt one exact `/api/*` path from the CSRF check. Use it only for routes that authenticate on the request itself and never read cookies, the session, or the signed-in user, such as public analytics ingestion.
