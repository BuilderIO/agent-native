---
"@agent-native/core": minor
---

Connect one Google account once for Mail, Calendar, and Drive. A personal Gmail, Google Calendar, or Google Drive connect now asks for the other Google services in the same consent and records a connection for every service the account's token holds, so a second sign-in is no longer needed. Gated by the on-by-default `google-suite-connect` lab; the provider OAuth start also accepts an explicit `suite` list. Adds the read-only `list-google-accounts` action, which reports each account's per-service state without returning tokens.
