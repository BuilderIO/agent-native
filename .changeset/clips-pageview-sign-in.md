---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Flush a deferred pageview when the page hides, keep analytics keepalive room application state cannot take, and send a pageview from the standalone sign-in document, which never loads the app bundle that installs pageview tracking. The first pageview of a redirect-heavy entry (a shared link that bounces to sign-in, a consent answer still in flight) no longer dies with the page.
