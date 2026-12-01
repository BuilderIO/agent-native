import {
  ensureAdditiveColumns,
  getDbExec,
  runMigrations,
} from "@agent-native/core/db";
import { registerIdentityColumns } from "@agent-native/core/org";

import * as schema from "../db/schema.js";

// Mailbox rows belong to their owner_email. account_email is the connected
// provider mailbox, which an app email change does not rename.
registerIdentityColumns([
  ...[
    "mail_sync_accounts",
    "mail_inbox_threads",
    "mail_inbox_push_invalidations",
    "mail_thread_summaries",
    "queued_email_drafts",
    "scheduled_jobs",
  ].map((table) => ({
    table,
    column: "account_email",
    emailChange: "retain" as const,
    offboard: "retain" as const,
    reason: "Connected provider mailbox address, not the member.",
  })),
  {
    table: "mail_inbox_threads",
    column: "from_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "Message sender address.",
  },
  {
    table: "contact_frequency",
    column: "contact_email",
    emailChange: "retain",
    offboard: "retain",
    reason: "Correspondent address counted for the owner.",
  },
  {
    table: "queued_email_drafts",
    column: "requester_email",
    emailChange: "rekey",
    offboard: "retain",
    reason:
      "Gives the requester access to their request while they are in the org; the draft belongs to its owner.",
  },
]);

function isDrizzleTable(value: unknown): value is object {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getOwnPropertySymbols(value).some((s) =>
      s.toString().includes("drizzle"),
    )
  );
}

const schemaTables = Object.values(schema).filter(isDrizzleTable);

// Convention: every new migration below MUST set a unique `name:` slug (see
// packages/core/src/db/migrations.ts for the full rationale). Version numbers
// alone are not a safe identity across parallel branches that each extend
// this list independently.
export const runMailMigrations = runMigrations(
  [
    {
      version: 1,
      sql: `CREATE TABLE IF NOT EXISTS scheduled_jobs (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('snooze', 'send_later')),
    email_id TEXT,
    payload TEXT NOT NULL,
    run_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'done', 'cancelled')),
    created_at INTEGER NOT NULL
  )`,
    },
    {
      version: 2,
      sql: `ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS account_email TEXT`,
    },
    {
      version: 3,
      sql: `ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS owner_email TEXT`,
    },
    {
      version: 4,
      sql: `ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS thread_id TEXT`,
    },
    {
      version: 5,
      sql: `CREATE TABLE IF NOT EXISTS automation_rules (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    domain TEXT NOT NULL,
    name TEXT NOT NULL,
    condition TEXT NOT NULL,
    actions TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
    },
    {
      version: 6,
      sql: `CREATE TABLE IF NOT EXISTS contact_frequency (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_name TEXT NOT NULL DEFAULT '',
    send_count BIGINT NOT NULL DEFAULT 0,
    receive_count BIGINT NOT NULL DEFAULT 0,
    last_contacted_at BIGINT NOT NULL
  )`,
    },
    {
      version: 7,
      sql: `CREATE TABLE IF NOT EXISTS email_tracking (
    pixel_token TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    owner_email TEXT NOT NULL,
    sent_at BIGINT NOT NULL,
    opens_count BIGINT NOT NULL DEFAULT 0,
    first_opened_at BIGINT,
    last_opened_at BIGINT,
    last_user_agent TEXT
  )`,
    },
    {
      version: 8,
      sql: `CREATE INDEX IF NOT EXISTS idx_email_tracking_message_id ON email_tracking(message_id)`,
    },
    {
      version: 9,
      sql: `CREATE TABLE IF NOT EXISTS email_link_tracking (
    click_token TEXT PRIMARY KEY,
    pixel_token TEXT NOT NULL,
    url TEXT NOT NULL,
    clicks_count BIGINT NOT NULL DEFAULT 0,
    first_clicked_at BIGINT,
    last_clicked_at BIGINT
  )`,
    },
    {
      version: 10,
      sql: `CREATE INDEX IF NOT EXISTS idx_email_link_tracking_pixel_token ON email_link_tracking(pixel_token)`,
    },
    {
      version: 11,
      sql: `CREATE TABLE IF NOT EXISTS queued_email_drafts (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    owner_email TEXT NOT NULL,
    requester_email TEXT NOT NULL,
    requester_name TEXT,
    to_recipients TEXT NOT NULL,
    cc_recipients TEXT,
    bcc_recipients TEXT,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    context TEXT,
    source TEXT NOT NULL DEFAULT 'agent',
    source_thread_id TEXT,
    account_email TEXT,
    compose_id TEXT,
    sent_message_id TEXT,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued', 'in_review', 'sent', 'dismissed')),
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    sent_at BIGINT
  )`,
    },
    {
      version: 12,
      sql: `CREATE INDEX IF NOT EXISTS idx_queued_email_drafts_owner_status ON queued_email_drafts(org_id, owner_email, status, created_at)`,
    },
    {
      version: 13,
      sql: `CREATE INDEX IF NOT EXISTS idx_queued_email_drafts_requester ON queued_email_drafts(org_id, requester_email, created_at)`,
    },
    {
      version: 14,
      sql: `CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_status_run_at ON scheduled_jobs(status, run_at);
CREATE INDEX IF NOT EXISTS idx_contact_frequency_owner ON contact_frequency(owner_email);
CREATE INDEX IF NOT EXISTS idx_automation_rules_owner ON automation_rules(owner_email)`,
    },
    {
      version: 15,
      name: "snippets-table",
      sql: `CREATE TABLE IF NOT EXISTS snippets (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS idx_snippets_owner_name ON snippets(owner_email, name)`,
    },
    {
      version: 16,
      name: "scheduled-jobs-owner-status-run-at-idx",
      sql: `CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_owner_status_run_at ON scheduled_jobs(owner_email, status, run_at)`,
    },
    {
      version: 17,
      name: "queued-draft-send-claim",
      sql: `ALTER TABLE queued_email_drafts ADD COLUMN IF NOT EXISTS send_claim_id TEXT;
ALTER TABLE queued_email_drafts ADD COLUMN IF NOT EXISTS send_claimed_at BIGINT`,
    },
    {
      version: 18,
      name: "mail-inventory-cursors",
      sql: `CREATE TABLE IF NOT EXISTS mail_inventory_cursors (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    query_fingerprint TEXT NOT NULL,
    state TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    expires_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS idx_mail_inventory_cursors_owner_expiry ON mail_inventory_cursors(owner_email, expires_at);`,
    },
    {
      version: 19,
      name: "mail-inventory-cursor-leases",
      sql: `ALTER TABLE mail_inventory_cursors ADD COLUMN IF NOT EXISTS claim_id TEXT;
ALTER TABLE mail_inventory_cursors ADD COLUMN IF NOT EXISTS claimed_at BIGINT`,
    },
    {
      version: 20,
      name: "automation-rules-kind",
      sql: `ALTER TABLE automation_rules ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'automation';
CREATE INDEX IF NOT EXISTS idx_automation_rules_owner_kind ON automation_rules(owner_email, kind)`,
    },
    {
      version: 21,
      name: "mail-sync-accounts",
      sql: `CREATE TABLE IF NOT EXISTS mail_sync_accounts (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    history_id TEXT,
    full_sync_page_token TEXT,
    full_sync_history_id TEXT,
    full_sync_started_at BIGINT,
    status TEXT NOT NULL DEFAULT 'idle' CHECK(status IN ('idle', 'syncing', 'error', 'needs_reauth')),
    last_error TEXT,
    last_synced_at BIGINT,
    sync_claim_id TEXT,
    sync_claimed_at BIGINT,
    labels_json TEXT,
    labels_updated_at BIGINT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS idx_mail_sync_accounts_owner ON mail_sync_accounts(owner_email);`,
    },
    {
      version: 22,
      name: "mail-inbox-threads",
      sql: `CREATE TABLE IF NOT EXISTS mail_inbox_threads (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    history_id TEXT,
    in_inbox INTEGER NOT NULL,
    is_unread INTEGER,
    is_starred INTEGER,
    is_important INTEGER,
    is_automated INTEGER,
    latest_date BIGINT NOT NULL,
    latest_message_id TEXT,
    subject TEXT,
    snippet TEXT,
    from_name TEXT,
    from_email TEXT,
    to_json TEXT,
    label_ids_json TEXT NOT NULL,
    message_ids_json TEXT NOT NULL,
    message_count INTEGER,
    unread_count INTEGER,
    has_attachments INTEGER,
    synced_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS idx_mail_inbox_threads_owner_inbox_date ON mail_inbox_threads(owner_email, in_inbox, latest_date);
CREATE INDEX IF NOT EXISTS idx_mail_inbox_threads_owner_account ON mail_inbox_threads(owner_email, account_email);`,
    },
    {
      version: 23,
      name: "mail-inbox-local-mutation-fence",
      sql: `ALTER TABLE mail_inbox_threads ADD COLUMN IF NOT EXISTS local_mutation_at BIGINT`,
    },
    {
      version: 24,
      name: "mail-inbox-mutation-evidence",
      sql: `ALTER TABLE mail_inbox_threads
ADD COLUMN IF NOT EXISTS local_mutation_history_id TEXT;
ALTER TABLE mail_inbox_threads
ADD COLUMN IF NOT EXISTS local_mutation_fields INTEGER`,
    },
    {
      version: 25,
      name: "mail-inbox-push-invalidations",
      sql: `CREATE TABLE IF NOT EXISTS mail_inbox_push_invalidations (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL
  );
CREATE INDEX IF NOT EXISTS idx_mail_inbox_push_invalidations_owner_account
  ON mail_inbox_push_invalidations(owner_email, account_email);`,
    },
    {
      version: 26,
      name: "mail-inbox-push-generation",
      sql: `ALTER TABLE mail_inbox_push_invalidations
  ADD COLUMN IF NOT EXISTS generation BIGINT NOT NULL DEFAULT 1;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS last_push_generation BIGINT NOT NULL DEFAULT 0;`,
    },
    {
      version: 27,
      name: "mail-ai-filter-rule-undo",
      sql: `CREATE TABLE IF NOT EXISTS mail_ai_filter_rule_undo (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    rules_json TEXT NOT NULL,
    expires_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail_ai_filter_rule_undo_owner_expiry_idx
  ON mail_ai_filter_rule_undo(owner_email, expires_at);`,
    },
    {
      version: 28,
      name: "mail-ai-filter-rule-undo-expiry-index",
      sql: `CREATE INDEX IF NOT EXISTS mail_ai_filter_rule_undo_expires_idx
  ON mail_ai_filter_rule_undo(expires_at);`,
    },
    {
      version: 29,
      name: "mail-ai-filter-backfills",
      sql: `CREATE TABLE IF NOT EXISTS mail_ai_filter_backfills (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('queued', 'running', 'completed', 'failed', 'undoing', 'undone')),
    state_json TEXT NOT NULL,
    undo_token TEXT,
    undo_expires_at BIGINT,
    expires_at BIGINT NOT NULL,
    claim_id TEXT,
    claimed_at BIGINT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail_ai_filter_backfills_owner_created_idx
  ON mail_ai_filter_backfills(owner_email, created_at);
CREATE INDEX IF NOT EXISTS mail_ai_filter_backfills_status_updated_idx
  ON mail_ai_filter_backfills(status, updated_at);
CREATE INDEX IF NOT EXISTS mail_ai_filter_backfills_expires_idx
  ON mail_ai_filter_backfills(expires_at);`,
    },
    {
      version: 30,
      name: "mail-ai-filter-backfill-rule-set",
      sql: `ALTER TABLE mail_ai_filter_backfills
  ADD COLUMN IF NOT EXISTS rule_set_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS mail_ai_filter_backfills_owner_rule_set_active_idx
  ON mail_ai_filter_backfills(owner_email, rule_set_key)
  WHERE rule_set_key IS NOT NULL AND status IN ('queued', 'running', 'undoing');`,
    },
    {
      version: 31,
      name: "mail-gmail-watch-renewal-claims",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS last_watch_renewed_at BIGINT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS last_watch_attempted_at BIGINT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS last_automation_attempted_at BIGINT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS watch_renew_claim_id TEXT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS watch_renew_claimed_at BIGINT;
CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_status_run_at_id
  ON scheduled_jobs(status, run_at, id);`,
    },
    {
      version: 32,
      name: "mail-background-account-sweep-order",
      sql: `CREATE INDEX IF NOT EXISTS mail_sync_accounts_automation_attempted_id_idx
  ON mail_sync_accounts (COALESCE(last_automation_attempted_at, 0), id);
CREATE INDEX IF NOT EXISTS mail_sync_accounts_watch_attempted_id_idx
  ON mail_sync_accounts (COALESCE(last_watch_attempted_at, 0), id);`,
    },
    {
      version: 33,
      name: "mail-scheduled-job-processing-leases",
      sql: `ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS processing_claim_id TEXT;
ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS processing_lease_until BIGINT;
ALTER TABLE scheduled_jobs ADD COLUMN IF NOT EXISTS send_started_at BIGINT;
UPDATE scheduled_jobs
  SET send_started_at = COALESCE(created_at, run_at, 0)
  WHERE status = 'processing' AND type = 'send_later' AND send_started_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_processing_lease
  ON scheduled_jobs(status, processing_lease_until, run_at, id);`,
    },
    {
      version: 34,
      name: "mail-scheduled-job-uncertain-send-recovery",
      sql: `ALTER TABLE scheduled_jobs
  DROP CONSTRAINT IF EXISTS scheduled_jobs_status_check;
ALTER TABLE scheduled_jobs
  ADD CONSTRAINT scheduled_jobs_status_check
  CHECK(status IN ('pending', 'processing', 'done', 'cancelled', 'uncertain', 'retry_queued'));`,
    },
    {
      version: 35,
      name: "mail-gmail-account-quota-budget",
      sql: `CREATE TABLE IF NOT EXISTS mail_gmail_quota_budgets (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    quota_window_started_at BIGINT NOT NULL DEFAULT 0,
    quota_units_used INTEGER NOT NULL DEFAULT 0,
    quota_background_units_used INTEGER NOT NULL DEFAULT 0,
    quota_backfill_units_used INTEGER NOT NULL DEFAULT 0,
    quota_cooldown_until BIGINT,
    quota_cooldown_attempts INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail_gmail_quota_budgets_owner_idx
      ON mail_gmail_quota_budgets(owner_email);`,
    },
    {
      version: 36,
      name: "mail-inbox-id-reconciliation",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS full_sync_phase TEXT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS full_sync_reconcile_page_token TEXT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS full_sync_reconcile_pending_ids_json TEXT;
ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS full_sync_reconcile_passes INTEGER NOT NULL DEFAULT 0;`,
    },
    {
      version: 37,
      name: "mail-gmail-quota-budget-timestamps-bigint",
      sql: `-- guard:allow-destructive-ddl — widen quota timestamps so Date.now() values fit without losing existing data.
ALTER TABLE mail_gmail_quota_budgets
  ALTER COLUMN created_at TYPE BIGINT USING created_at::BIGINT;
ALTER TABLE mail_gmail_quota_budgets
  ALTER COLUMN updated_at TYPE BIGINT USING updated_at::BIGINT;`,
    },
    {
      version: 38,
      name: "mail-gmail-token-accounts",
      sql: `CREATE TABLE IF NOT EXISTS mail_gmail_token_accounts (
    token_hash TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail_gmail_token_accounts_expires_idx
      ON mail_gmail_token_accounts(expires_at);`,
    },
    {
      version: 39,
      name: "mail-sync-history-pending",
      sql: `ALTER TABLE mail_sync_accounts ADD COLUMN IF NOT EXISTS history_pending INTEGER`,
    },
    {
      version: 40,
      name: "mail-inbox-full-sync-listed-count",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS full_sync_listed_count INTEGER NOT NULL DEFAULT 0;`,
    },
    {
      version: 41,
      name: "mail-inbox-archive-pending-ids",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS archive_pending_ids_json TEXT;`,
    },
    {
      version: 42,
      name: "mail-inbox-hydrate-pending-ids",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS hydrate_pending_ids_json TEXT;`,
    },
    {
      version: 43,
      name: "mail-inbox-archive-history-id",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS archive_history_id TEXT;`,
    },
    {
      version: 44,
      name: "mail-inbox-sync-degraded",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS sync_degraded_json TEXT;`,
    },
    {
      version: 45,
      name: "mail-inbox-archive-history-pending",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS archive_history_pending INTEGER;`,
    },
    {
      version: 46,
      name: "mail-inbox-sync-corrupt",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS sync_corrupt_json TEXT;`,
    },
    {
      version: 47,
      name: "mail-inbox-capped",
      sql: `ALTER TABLE mail_sync_accounts
  ADD COLUMN IF NOT EXISTS inbox_capped INTEGER;`,
    },
    {
      version: 48,
      name: "mail-millisecond-timestamps-bigint",
      sql: `-- guard:allow-destructive-ddl — widen millisecond timestamps so Date.now() values fit without losing existing data.
ALTER TABLE queued_email_drafts ADD COLUMN IF NOT EXISTS send_claimed_at BIGINT;
ALTER TABLE queued_email_drafts
  ALTER COLUMN send_claimed_at TYPE BIGINT USING send_claimed_at::BIGINT;
ALTER TABLE scheduled_jobs
  ALTER COLUMN run_at TYPE BIGINT USING run_at::BIGINT;
ALTER TABLE scheduled_jobs
  ALTER COLUMN created_at TYPE BIGINT USING created_at::BIGINT;
ALTER TABLE automation_rules
  ALTER COLUMN created_at TYPE BIGINT USING created_at::BIGINT;
ALTER TABLE automation_rules
  ALTER COLUMN updated_at TYPE BIGINT USING updated_at::BIGINT;`,
    },
    {
      version: 49,
      name: "mail-thread-summaries",
      sql: `CREATE TABLE IF NOT EXISTS mail_thread_summaries (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    last_message_id TEXT NOT NULL,
    message_count INTEGER NOT NULL,
    line TEXT NOT NULL,
    points_json TEXT NOT NULL,
    model TEXT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );
CREATE UNIQUE INDEX IF NOT EXISTS mail_thread_summaries_owner_account_thread_idx
      ON mail_thread_summaries(owner_email, account_email, thread_id);`,
    },
    {
      version: 50,
      name: "mail-list-summaries",
      sql: `CREATE TABLE IF NOT EXISTS mail_list_summary_settings (
    owner_email TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL,
    enabled_at BIGINT,
    blocked_reason TEXT,
    last_pass_at BIGINT,
    updated_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail_list_summary_settings_enabled_pass_idx
      ON mail_list_summary_settings(enabled, COALESCE(last_pass_at, 0));
ALTER TABLE mail_inbox_threads
  ADD COLUMN IF NOT EXISTS summary_attempt_message_id TEXT;
ALTER TABLE mail_inbox_threads
  ADD COLUMN IF NOT EXISTS summary_attempts INTEGER;
ALTER TABLE mail_inbox_threads
  ADD COLUMN IF NOT EXISTS summary_retry_at BIGINT;`,
    },
  ],
  { table: "mail_migrations" },
);

/**
 * The migration list above is the authoritative source for tables, indexes,
 * and data transforms. `ensureAdditiveColumns` runs after it as a
 * belt-and-braces safety net for the failure mode where a column is added to
 * schema.ts without a matching hand-written ALTER migration, which silently
 * 500s every query touching a pre-existing production table. It only ever
 * adds missing columns — never drops, renames, or retypes anything — and any
 * failure here is logged and swallowed so it can never fail boot.
 */
export default async (nitroApp: any): Promise<void> => {
  await runMailMigrations(nitroApp);
  try {
    const summary = await ensureAdditiveColumns({
      db: getDbExec(),
      tables: schemaTables,
    });
    if (summary.errors.length > 0) {
      console.warn(
        "[db] ensureAdditiveColumns completed with errors:",
        summary.errors,
      );
    }
  } catch (err) {
    console.warn(
      "[db] ensureAdditiveColumns failed (non-fatal):",
      err instanceof Error ? err.message : err,
    );
  }
};
