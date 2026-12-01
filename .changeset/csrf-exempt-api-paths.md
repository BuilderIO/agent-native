---
"@agent-native/core": patch
---

Add `registerCsrfExemptPath` so an app can exempt one exact `/api/*` path from the CSRF check, for routes that authenticate on the request itself, such as public analytics ingestion. Requests to an exempt path reach the handler with no cookies; a runtime that cannot remove them answers 403.
