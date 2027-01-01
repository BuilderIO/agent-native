import { defineStore } from "../db/store-registry.js";

export const authorizationStore = defineStore({
  id: "authorization",
  after: ["org", "workspace_user_groups"],
  migrations: [
    {
      name: "authz-models-table",
      sql: `CREATE TABLE IF NOT EXISTS authz_models (
        id TEXT PRIMARY KEY,
        scope TEXT NOT NULL DEFAULT 'workspace',
        schema_version TEXT NOT NULL DEFAULT '1.1',
        model_json TEXT NOT NULL,
        catalog_json TEXT NOT NULL,
        dsl TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT FALSE
      )`,
    },
    {
      name: "authz-tuples-table",
      sql: `CREATE TABLE IF NOT EXISTS authz_tuples (
        org_id TEXT NOT NULL,
        object_type TEXT NOT NULL,
        object_id TEXT NOT NULL,
        relation TEXT NOT NULL,
        principal_type TEXT NOT NULL,
        principal_id TEXT NOT NULL,
        principal_relation TEXT NOT NULL DEFAULT '',
        created_by TEXT NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL,
        PRIMARY KEY (org_id, object_type, object_id, relation, principal_type, principal_id, principal_relation)
      )`,
    },
    {
      name: "authz-tuples-obj-rel-idx",
      sql: `CREATE INDEX IF NOT EXISTS authz_tuples_org_obj_rel_idx
        ON authz_tuples (org_id, object_type, object_id, relation)`,
    },
    {
      name: "authz-tuples-principal-idx",
      sql: `CREATE INDEX IF NOT EXISTS authz_tuples_org_principal_idx
        ON authz_tuples (org_id, principal_type, LOWER(principal_id), principal_relation, object_type, relation)`,
    },
    {
      name: "org-app-entitlements-table",
      sql: `CREATE TABLE IF NOT EXISTS org_app_entitlements (
        org_id TEXT NOT NULL,
        app_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        access_mode TEXT NOT NULL DEFAULT 'restricted',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        updated_by TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (org_id, app_id)
      )`,
    },
    {
      name: "org-app-entitlements-index",
      sql: `CREATE INDEX IF NOT EXISTS org_app_entitlements_org_status_idx
        ON org_app_entitlements (org_id, status)`,
    },
    {
      name: "org-group-members-table",
      sql: `CREATE TABLE IF NOT EXISTS org_group_members (
        org_id TEXT NOT NULL,
        group_id TEXT NOT NULL,
        principal_type TEXT NOT NULL DEFAULT 'user',
        principal_id TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        PRIMARY KEY (org_id, group_id, principal_type, principal_id)
      )`,
    },
    {
      name: "org-group-members-index",
      sql: `CREATE INDEX IF NOT EXISTS org_group_members_org_principal_idx
        ON org_group_members (org_id, principal_type, LOWER(principal_id), group_id)`,
    },
  ],
});

export function ensureAuthorizationTables(): Promise<void> {
  return authorizationStore.ready();
}
