---
"@agent-native/core": patch
---

Send a `credential_fallback_used` analytics event when a credential is answered by an implicit fallback (a second key name, an alias, a legacy store, deploy env, a key used in place of OAuth, and others). Each event names the fallback and the credential, at most once per credential per request, so the fallbacks can be retired once they stop answering.
