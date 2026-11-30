---
"@agent-native/core": minor
"@agent-native/toolkit": minor
---

Finish connecting Google once. Mail's and Calendar's own Google sign-in now records a connection for every Google service the account's token holds, so connecting in either app makes both ready, and Calendar's connect flow asks for Gmail in the same consent. Adds the `GoogleServicesCard` toolkit component, which shows each Google service as ready or needing access with an incremental request for the missing one, and the idempotent `sync-google-connections` action that records accounts connected before this change. All behind the `google-suite-connect` lab.
