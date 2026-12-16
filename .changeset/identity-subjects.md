---
"@agent-native/core": patch
---

Key user-scoped secrets by a random per-user `subject_id` instead of the user's email, so a new account that later holds an old address starts with no secrets. A data migration in release migrations gives every existing user a subject and moves their email-keyed secrets onto it. Apps without release migrations skip it: reads fall back to the email-keyed rows, and they move onto the user's subject the first time a secret is saved for that user. Email changes move the subject, and the address they leave behind can't get a new subject until an account holds it again; that account doesn't see rows left under the address. While an email change is still being applied, for example after a failed attempt waiting for retry, the old address reads no secrets and neither address can save new ones. Offboarding a member from the whole workspace deletes their subject and secrets. Personal secrets of users who left before this release aren't deleted, so an account that later holds that address still sees them, as it did before.

**Upgrading:** the migration runs once, during release migrations. No code changes are needed, unless your code queries `app_secrets` directly with the user's email as `scope_id`. User-scoped rows are now keyed by `subject_id`; read them through core's secrets functions.

**Don't roll back by downgrading.** Older versions read user secrets by email. After this migration they find none, so users' personal secrets look gone. The rows are intact and upgrading again brings them back, but fix forward rather than downgrade.

**Deploy in one step.** In a gradual rollout, instances still on the old version can write email-keyed secrets after the migration has run, and new instances don't read them. A secret saved for the first time that way is missing until the user saves it again. A secret updated that way is worse: new instances keep returning the previous value, so a rotated or revoked key stays in use without any error. Avoid rolling or canary deploys for this release, and re-save any personal secret rotated during the deploy.
