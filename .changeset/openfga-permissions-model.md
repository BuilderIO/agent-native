---
"@agent-native/core": minor
"@agent-native/dispatch": patch
---

Add OpenFGA 1.1-compatible app permission manifests (`defineAppPermissions`), PostgreSQL tuple store and evaluator (`authz_models`, `authz_tuples`, `org_app_entitlements`, `org_group_members`), unified `checkActionAccess` with typed denials and denial auditing, safe creator/admin-only defaults for new workspace apps, org permissions console actions (`list-org-permissions`, `grant-org-permission`, `revoke-org-permission`), and the Org › Apps role bindings UI (`OrgPermissionsSection`, `useOrgPermissions`, `useAppCapabilities`).
