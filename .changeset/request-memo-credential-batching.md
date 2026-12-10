---
"@agent-native/core": patch
---

Status routes and credential lookups run far fewer database queries. Per-request memos for secrets, settings, org memberships, and org roles now survive nested `runWithRequestContext` calls within one request (they used to start empty each time, so `prefetchSecrets` did nothing), and a credential's user, org, workspace, and solo scopes are read in one statement instead of four. Measured warm against the analytics template: `/env-status` 59 → 8 queries, `/voice-providers/status` 39 → 9, `/onboarding/steps` 94 → 31.
