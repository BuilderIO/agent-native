import type { DbExec, MigrationEntry } from "@agent-native/core/db";

const dispatchTimestampColumns: Record<string, string[]> = {
  dispatch_destinations: ["created_at", "updated_at"],
  dispatch_identity_links: ["created_at", "updated_at"],
  dispatch_link_tokens: [
    "expires_at",
    "claimed_at",
    "created_at",
    "updated_at",
  ],
  dispatch_approval_requests: ["reviewed_at", "created_at", "updated_at"],
  dispatch_audit_events: ["created_at"],
  dispatch_dreams: ["started_at", "completed_at", "created_at", "updated_at"],
  dispatch_dream_proposals: [
    "applied_at",
    "rejected_at",
    "created_at",
    "updated_at",
  ],
  vault_secrets: ["created_at", "updated_at"],
  vault_grants: ["synced_at", "created_at", "updated_at"],
  vault_requests: ["reviewed_at", "created_at", "updated_at"],
  vault_audit_log: ["created_at"],
  workspace_resources: ["created_at", "updated_at"],
  workspace_resource_grants: ["synced_at", "created_at", "updated_at"],
  identity_sso_authorization_code: ["created_at", "expires_at", "consumed_at"],
  identity_sso_bootstrap: ["created_at", "expires_at", "consumed_at"],
};

async function widenLegacyDispatchTimestamps(exec: DbExec): Promise<void> {
  const tables = Object.keys(dispatchTimestampColumns);
  const { rows } = await exec.execute({
    sql: `SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND data_type = 'integer'
        AND table_name IN (${tables.map(() => "?").join(", ")})`,
    args: tables,
  });
  const int4Columns = new Set(
    rows.map((row) => `${String(row.table_name)}.${String(row.column_name)}`),
  );

  for (const [table, columns] of Object.entries(dispatchTimestampColumns)) {
    const legacyColumns = columns.filter((column) =>
      int4Columns.has(`${table}.${column}`),
    );
    if (legacyColumns.length === 0) continue;
    await exec.execute(
      `ALTER TABLE ${table} ${legacyColumns
        .map((column) => `ALTER COLUMN ${column} TYPE BIGINT`)
        .join(", ")}`,
    );
  }
}

export const dispatchMigrations: MigrationEntry[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS dispatch_destinations (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        name TEXT NOT NULL,
        platform TEXT NOT NULL,
        destination TEXT NOT NULL,
        thread_ref TEXT,
        notes TEXT,
        created_by TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dispatch_identity_links (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        platform TEXT NOT NULL,
        external_user_id TEXT NOT NULL,
        external_user_name TEXT,
        linked_by TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dispatch_link_tokens (
        id TEXT PRIMARY KEY,
        token TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        platform TEXT NOT NULL,
        created_by TEXT NOT NULL,
        expires_at BIGINT NOT NULL,
        claimed_at BIGINT,
        claimed_by_external_user_id TEXT,
        claimed_by_external_user_name TEXT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dispatch_approval_requests (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        change_type TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT,
        status TEXT NOT NULL,
        summary TEXT NOT NULL,
        payload TEXT NOT NULL,
        before_value TEXT,
        after_value TEXT,
        requested_by TEXT NOT NULL,
        reviewed_by TEXT,
        reviewed_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dispatch_audit_events (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT,
        summary TEXT NOT NULL,
        metadata TEXT,
        created_at BIGINT NOT NULL
      );
    `,
  },
  {
    version: 2,
    // The retired vault_secrets table was created here. A fresh install no
    // longer gets it; a database that already has it keeps it, and version 10
    // still reads it where it exists.
    sql: `
      CREATE TABLE IF NOT EXISTS vault_grants (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        secret_id TEXT NOT NULL,
        app_id TEXT NOT NULL,
        granted_by TEXT NOT NULL,
        status TEXT NOT NULL,
        synced_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS vault_requests (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        credential_key TEXT NOT NULL,
        app_id TEXT NOT NULL,
        reason TEXT,
        requested_by TEXT NOT NULL,
        status TEXT NOT NULL,
        reviewed_by TEXT,
        reviewed_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS vault_audit_log (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        secret_id TEXT,
        app_id TEXT,
        action TEXT NOT NULL,
        actor TEXT NOT NULL,
        summary TEXT NOT NULL,
        metadata TEXT,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS workspace_resources (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        path TEXT NOT NULL,
        content TEXT NOT NULL,
        scope TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS workspace_resource_grants (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        resource_id TEXT NOT NULL,
        app_id TEXT NOT NULL,
        status TEXT NOT NULL,
        synced_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );
    `,
  },
  {
    version: 3,
    sql: `
      CREATE TABLE IF NOT EXISTS dispatch_dreams (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        source_id TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        query TEXT,
        report TEXT,
        summary TEXT,
        candidate_count INTEGER NOT NULL,
        inspected_thread_count INTEGER NOT NULL,
        created_by TEXT NOT NULL,
        error TEXT,
        started_at BIGINT NOT NULL,
        completed_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dispatch_dream_proposals (
        id TEXT PRIMARY KEY,
        dream_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        target_type TEXT NOT NULL,
        target_path TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        rationale TEXT NOT NULL,
        content TEXT NOT NULL,
        evidence TEXT NOT NULL,
        confidence INTEGER NOT NULL,
        risk TEXT NOT NULL,
        status TEXT NOT NULL,
        applied_by TEXT,
        applied_at BIGINT,
        rejected_by TEXT,
        rejected_at BIGINT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS dispatch_dreams_owner_updated_idx
        ON dispatch_dreams (owner_email, org_id, updated_at);

      CREATE INDEX IF NOT EXISTS dispatch_dream_proposals_dream_status_idx
        ON dispatch_dream_proposals (dream_id, status);
    `,
  },
  {
    version: 4,
    sql: `
      ALTER TABLE dispatch_dreams ADD COLUMN IF NOT EXISTS source_health TEXT;
    `,
  },
  {
    version: 5,
    name: "identity-sso-authorization-code-table",
    sql: `
      CREATE TABLE IF NOT EXISTS identity_sso_authorization_code (
        code_hash TEXT PRIMARY KEY,
        state TEXT NOT NULL,
        app_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        redirect_uri TEXT NOT NULL,
        authority TEXT NOT NULL,
        code_challenge TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT,
        org_domain TEXT,
        jti TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL,
        consumed_at BIGINT,
        org_id TEXT,
        org_name TEXT,
        org_role TEXT
      );

      CREATE INDEX IF NOT EXISTS identity_sso_authorization_code_expires_idx
        ON identity_sso_authorization_code (expires_at);
    `,
  },
  {
    version: 6,
    name: "dispatch-millisecond-timestamps-bigint-and-identity-sso-organization-claims",
    sql: `
      ALTER TABLE identity_sso_authorization_code ADD COLUMN IF NOT EXISTS org_id TEXT;
      ALTER TABLE identity_sso_authorization_code ADD COLUMN IF NOT EXISTS org_name TEXT;
      ALTER TABLE identity_sso_authorization_code ADD COLUMN IF NOT EXISTS org_role TEXT;
    `,
    run: widenLegacyDispatchTimestamps,
  },
  {
    version: 7,
    name: "identity-sso-bootstrap-handle-table",
    sql: `
      CREATE TABLE IF NOT EXISTS identity_sso_bootstrap (
        handle_hash TEXT PRIMARY KEY,
        state TEXT NOT NULL,
        app_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        redirect_uri TEXT NOT NULL,
        authority TEXT NOT NULL,
        code_challenge TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL,
        consumed_at BIGINT
      );

      CREATE INDEX IF NOT EXISTS identity_sso_bootstrap_expires_idx
        ON identity_sso_bootstrap (expires_at);
    `,
  },
  {
    version: 8,
    name: "identity-sso-pkce-bootstrap-activation",
    sql: `
      ALTER TABLE identity_sso_authorization_code
        ADD COLUMN IF NOT EXISTS bootstrap_handle_hash TEXT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS activation_hash TEXT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS activation_expires_at BIGINT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS activated_at BIGINT;
    `,
    run: widenLegacyDispatchTimestamps,
  },
  {
    version: 9,
    name: "identity-sso-bootstrap-browser-binding-and-rollout-context",
    sql: `
      ALTER TABLE identity_sso_authorization_code
        ADD COLUMN IF NOT EXISTS bootstrap_auth_provider TEXT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS org_id TEXT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS auth_provider TEXT;
      ALTER TABLE identity_sso_bootstrap
        ADD COLUMN IF NOT EXISTS browser_binding_hash TEXT;
    `,
  },
  {
    version: 10,
    name: "vault-grants-credential-key",
    sql: `
      ALTER TABLE IF EXISTS vault_grants ADD COLUMN IF NOT EXISTS credential_key TEXT;
      DO $$
      BEGIN
        IF to_regclass('vault_secrets') IS NOT NULL
          AND to_regclass('vault_grants') IS NOT NULL THEN
          UPDATE vault_grants AS g
          SET credential_key = s.credential_key
          FROM vault_secrets AS s
          WHERE g.credential_key IS NULL
            AND s.id = g.secret_id
            AND s.org_id = g.org_id;
        END IF;
      END $$;
    `,
  },
  {
    version: 11,
    name: "google-broker-grants-rate-and-audit",
    sql: `
      CREATE TABLE IF NOT EXISTS dispatch_google_broker_grants (
          handle_hash text PRIMARY KEY,
          owner_user_id text NOT NULL,
          google_account_id text NOT NULL,
          app_id text NOT NULL,
          service text NOT NULL CHECK (service IN ('gmail', 'calendar', 'drive')),
          created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
          revoked_at timestamptz
        );
      CREATE TABLE IF NOT EXISTS dispatch_google_broker_rate (
          owner_user_id text NOT NULL,
          app_id text NOT NULL,
          bucket timestamptz NOT NULL,
          request_count integer NOT NULL,
          PRIMARY KEY (owner_user_id, app_id)
        );
      CREATE TABLE IF NOT EXISTS dispatch_google_broker_audit (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          owner_user_id text NOT NULL,
          app_id text NOT NULL,
          service text NOT NULL,
          operation text NOT NULL,
          attempted_at timestamptz NOT NULL DEFAULT statement_timestamp()
        );
      CREATE INDEX IF NOT EXISTS dispatch_google_broker_grants_owner_idx
          ON dispatch_google_broker_grants (owner_user_id, created_at DESC);
    `,
  },
  {
    version: 12,
    name: "google-broker-grant-delivery",
    sql: `
      ALTER TABLE dispatch_google_broker_grants ADD COLUMN IF NOT EXISTS encrypted_handle text;
        CREATE UNIQUE INDEX IF NOT EXISTS dispatch_google_broker_grants_delivery_idx
          ON dispatch_google_broker_grants (owner_user_id, app_id, service)
          WHERE revoked_at IS NULL AND encrypted_handle IS NOT NULL;
    `,
  },
];
