---
"@agent-native/core": patch
---

Key user-scoped secrets by a random per-user `subject_id` instead of the user's email, so a new account that later holds an old address starts with no secrets. A data migration gives every existing user a subject and moves their email-keyed secrets onto it. Email changes move the subject, and leaving the whole workspace deletes it with the user's secrets.

**Upgrading:** the migration runs once, during release migrations or on first start for apps without them. No code changes are needed, unless your code queries `app_secrets` directly with the user's email as `scope_id`. User-scoped rows are now keyed by `subject_id`; read them through core's secrets functions.

**Don't roll back by downgrading.** Older versions read user secrets by email. After this migration they find none, so users' personal secrets look gone. The rows are intact and upgrading again brings them back, but fix forward rather than downgrade.

**Deploy in one step.** In a gradual rollout, instances still on the old version can write email-keyed secrets after the migration has run. On apps that migrate during release, reads then miss those secrets until the user saves them again. Avoid long rolling or canary deploys for this release.
