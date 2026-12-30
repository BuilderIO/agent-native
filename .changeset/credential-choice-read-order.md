---
"@agent-native/core": minor
"@agent-native/toolkit": patch
---

Credential read order no longer depends on role. Everyone runs on their own credential first unless they chose the organization's for that key with the new `set-credential-choice` action; their own is then the fallback. The choice is per person and per organization, stored in the `credential-choices:<orgId>` user setting. On an owner's or admin's first read after upgrading, each credential they hold personally is recorded as "use the organization's", so nothing they run on changes.
