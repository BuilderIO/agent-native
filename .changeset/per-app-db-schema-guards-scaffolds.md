---
"@agent-native/core": minor
---

Add per-app PostgreSQL schema support to `db-tool-scoping` and `identity-columns-registered` guards, block `DROP SCHEMA` in `guard:additive-migrations`, add `database-schema` checks and workspace uniqueness validation to `agent-native doctor`, add the `agent-native db-move-schema` CLI helper, and default new starter scaffolds to dedicated `app_<slug>` schemas.
