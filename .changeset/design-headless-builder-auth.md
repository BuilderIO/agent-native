---
"@agent-native/core": minor
"@agent-native/toolkit": patch
---

Add a flagged headless Builder sign-in for Design: a verified new user gets a normal Builder OAuth grant through a signed server-to-server request, with no Builder screens. Failures show Retry instead of the consent screen, and the Builder terms line is dropped from signup when the `design-builder-headless-auth` flag is fully on.
