---
"@agent-native/core": patch
---

Scope per-user application state and staged provider data by organization, and export `appStateSessionIdForUser(email, orgId)` for template state access.

Stop all older servers, workers and scheduled jobs before upgrading. Take a consistent backup of application state, staged data, corpus jobs and their child tables. Earlier versions can read or change data without checking the organization. Do not run mixed versions. Verify the scope columns, indexes and unique keys before restarting traffic. Rows marked `__legacy__` and older unscoped session keys must stay isolated until an authoritative mapping is available.

Rolling back code alone is unsafe. Stop writers, isolate the upgraded data and restore the matching pre-upgrade snapshot before restarting an older release. Reconcile subsequent writes separately with verified ownership and organization scope.
