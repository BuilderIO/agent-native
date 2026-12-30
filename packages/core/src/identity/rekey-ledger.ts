import { ensureIndexExists, ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";

export const IDENTITY_REKEYS_CREATE_SQL = `CREATE TABLE IF NOT EXISTS identity_rekeys (
  id TEXT PRIMARY KEY,
  -- guard:allow-identity-column — immutable rekey source recorded for recovery
  old_email TEXT NOT NULL,
  -- guard:allow-identity-column — immutable rekey destination recorded for recovery
  new_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  -- guard:allow-identity-column — operator attribution, never used for access
  actor_email TEXT,
  counts_json TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  completed_at BIGINT
)`;

export const IDENTITY_REKEYS_OLD_NEW_INDEX_SQL = `CREATE UNIQUE INDEX IF NOT EXISTS identity_rekeys_old_new_idx
  ON identity_rekeys (LOWER(old_email), LOWER(new_email))`;

/**
 * `identity_rekeys` records each email rekey until it completes. A pending row
 * outlives a failed rekey transaction, so readers treat its old address as
 * already released: Better Auth may have moved the account to the new address
 * before the rekey ran.
 */
export const identityRekeysStore = defineStore({
  id: "identity_rekeys",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists("identity_rekeys", IDENTITY_REKEYS_CREATE_SQL);
        await ensureIndexExists(
          "identity_rekeys_old_new_idx",
          IDENTITY_REKEYS_OLD_NEW_INDEX_SQL,
        );
      },
    },
  ],
});
