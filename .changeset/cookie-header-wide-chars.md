---
"@agent-native/core": patch
---

Sign-in no longer fails when the browser also sends a cookie, such as one shared from a parent domain, whose decoded value holds a character above U+00FF, a NUL, a CR or an LF. That cookie is passed to Better Auth still percent-encoded, and session cookies decode as before.
