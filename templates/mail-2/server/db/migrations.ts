import type { DbExec } from "@agent-native/core/db";

const INBOX_SNIPPET_SCRUB_BATCH_SIZE = 256;

async function scrubInboxSnippets(exec: DbExec): Promise<void> {
  while (true) {
    // raw-sql-ok: the only interpolated value is the module constant above.
    const result = await exec.execute({
      // guard:allow-unbounded-read - the CTE is bounded by its own WHERE and LIMIT.
      sql: `WITH batch AS (
        SELECT ctid FROM mail2_inbox_threads
        WHERE snippet <> ''
        LIMIT ${INBOX_SNIPPET_SCRUB_BATCH_SIZE}
      )
      UPDATE mail2_inbox_threads
      SET snippet = ''
      WHERE ctid IN (SELECT ctid FROM batch);`,
    });
    if (result.rowsAffected < INBOX_SNIPPET_SCRUB_BATCH_SIZE) return;
  }
}

export const MAIL2_GMAIL_SYNC_MIGRATIONS = [
  {
    version: 1,
    name: "mail2-gmail-metadata-sync",
    sql: `CREATE TABLE IF NOT EXISTS mail2_sync_accounts (
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    connection_id TEXT,
    history_id TEXT,
    -- guard:allow-plaintext-secret-column - a Gmail paging cursor, not a credential
    history_page_token TEXT,
    -- guard:allow-plaintext-secret-column - a Gmail paging cursor, not a credential
    initial_page_token TEXT,
    pending_history_id TEXT,
    pending_thread_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'initial' CHECK(status IN ('initial', 'syncing', 'ready', 'error', 'needs_reauth')),
    coverage TEXT CHECK(coverage IN ('recent', 'complete')),
    has_more BOOLEAN,
    last_error_code TEXT,
    last_synced_at BIGINT,
    claim_id TEXT,
    claim_expires_at BIGINT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY(owner_email, account_email)
  );
CREATE INDEX IF NOT EXISTS mail2_sync_accounts_owner_status_idx
  ON mail2_sync_accounts(owner_email, status);
CREATE INDEX IF NOT EXISTS mail2_sync_accounts_connection_idx
  ON mail2_sync_accounts(owner_email, connection_id);
CREATE INDEX IF NOT EXISTS mail2_sync_accounts_owner_last_synced_idx
  ON mail2_sync_accounts(owner_email, last_synced_at);
CREATE TABLE IF NOT EXISTS mail2_inbox_threads (
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    history_id TEXT,
    split_id TEXT NOT NULL,
    in_inbox BOOLEAN NOT NULL,
    is_unread BOOLEAN NOT NULL,
    is_starred BOOLEAN NOT NULL,
    is_important BOOLEAN NOT NULL,
    is_automated BOOLEAN NOT NULL,
    latest_date BIGINT NOT NULL,
    latest_message_id TEXT,
    subject TEXT NOT NULL,
    snippet TEXT NOT NULL,
    from_name TEXT NOT NULL,
    from_email TEXT NOT NULL,
    to_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
    cc_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
    participant_count INTEGER NOT NULL DEFAULT 0,
    message_count INTEGER NOT NULL DEFAULT 0,
    label_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    synced_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY(owner_email, account_email, thread_id)
  );
CREATE INDEX IF NOT EXISTS mail2_inbox_threads_owner_account_inbox_latest_idx
  ON mail2_inbox_threads(owner_email, account_email, in_inbox, latest_date DESC, thread_id ASC);
CREATE INDEX IF NOT EXISTS mail2_inbox_threads_owner_account_split_latest_idx
  ON mail2_inbox_threads(owner_email, account_email, split_id, in_inbox, latest_date DESC, thread_id ASC);
CREATE TABLE IF NOT EXISTS mail2_thread_messages (
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    from_name TEXT NOT NULL,
    from_email TEXT NOT NULL,
    "to" TEXT NOT NULL,
    date BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY(owner_email, account_email, thread_id, message_id)
  );
CREATE INDEX IF NOT EXISTS mail2_thread_messages_owner_account_thread_updated_idx
  ON mail2_thread_messages(owner_email, account_email, thread_id, updated_at DESC);`,
  },
  {
    version: 2,
    name: "mail2-gmail-outbox",
    sql: `CREATE TABLE IF NOT EXISTS mail2_gmail_outbox (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    connection_id TEXT,
    client_mutation_id TEXT NOT NULL,
    request_sha256 TEXT,
    operation_type TEXT NOT NULL CHECK(operation_type IN ('archive', 'set-unread', 'set-starred', 'set-label', 'snooze', 'send')),
    payload JSONB,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued', 'processing', 'scheduled', 'completed', 'failed', 'uncertain', 'cancelled')),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    next_attempt_at BIGINT NOT NULL,
    claim_id TEXT,
    claim_expires_at BIGINT,
    last_error_code TEXT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    UNIQUE(owner_email, account_email, client_mutation_id),
    CHECK((operation_type = 'send' AND payload IS NULL AND request_sha256 IS NULL) OR (operation_type <> 'send' AND payload IS NOT NULL AND request_sha256 IS NOT NULL))
  );
CREATE INDEX IF NOT EXISTS mail2_gmail_outbox_owner_account_due_idx
  ON mail2_gmail_outbox(owner_email, account_email, status, next_attempt_at);
CREATE INDEX IF NOT EXISTS mail2_gmail_outbox_owner_connection_idx
  ON mail2_gmail_outbox(owner_email, connection_id);`,
  },
  {
    version: 3,
    name: "mail2-gmail-outbox-send-fencing",
    sql: `ALTER TABLE mail2_gmail_outbox
  ADD COLUMN IF NOT EXISTS send_started_at BIGINT;`,
  },
  {
    version: 4,
    name: "mail2-thread-message-label-membership",
    sql: `ALTER TABLE mail2_thread_messages
  ADD COLUMN IF NOT EXISTS label_ids JSONB;`,
  },
  {
    version: 5,
    name: "mail2-safe-history-pending-queue",
    sql: `ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS pending_history_safe BOOLEAN NOT NULL DEFAULT false;`,
  },
  {
    version: 6,
    name: "mail2-scrub-inbox-previews",
    sql: "",
    run: scrubInboxSnippets,
  },
  {
    version: 7,
    name: "mail2-verify-cached-read-status",
    sql: `ALTER TABLE mail2_inbox_threads
  ADD COLUMN IF NOT EXISTS read_state_verified_at BIGINT;`,
  },
  {
    version: 8,
    name: "mail2-bound-cached-read-status-repair",
    sql: `ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS read_state_repair_after BIGINT;`,
  },
  {
    version: 9,
    name: "mail2-refresh-cached-read-status",
    sql: `UPDATE mail2_inbox_threads
  SET read_state_verified_at = NULL
  WHERE read_state_verified_at IS NOT NULL;
UPDATE mail2_sync_accounts
  SET read_state_repair_after = NULL
  WHERE read_state_repair_after IS NOT NULL;`,
  },
  {
    version: 10,
    name: "mail2-cache-search-header-metadata",
    sql: `ALTER TABLE mail2_inbox_threads
  ADD COLUMN IF NOT EXISTS list_ids_by_message JSONB;
ALTER TABLE mail2_inbox_threads
  ADD COLUMN IF NOT EXISTS rfc822_message_ids_by_message JSONB;
ALTER TABLE mail2_inbox_threads
  ADD COLUMN IF NOT EXISTS message_size_estimates_bytes JSONB;`,
  },
  {
    version: 11,
    name: "mail2-gmail-outbox-unsnooze",
    sql: `ALTER TABLE mail2_gmail_outbox
  DROP CONSTRAINT IF EXISTS mail2_gmail_outbox_operation_type_check;
ALTER TABLE mail2_gmail_outbox
  ADD CONSTRAINT mail2_gmail_outbox_operation_type_check
  CHECK(operation_type IN ('archive', 'set-unread', 'set-starred', 'set-label', 'snooze', 'unsnooze', 'send'));`,
  },
  {
    version: 12,
    name: "mail2-gmail-outbox-unsnooze-check-repair",
    sql: `ALTER TABLE mail2_gmail_outbox
  DROP CONSTRAINT IF EXISTS mail2_gmail_outbox_operation_type_check;
ALTER TABLE mail2_gmail_outbox
  ADD CONSTRAINT mail2_gmail_outbox_operation_type_check
  CHECK(operation_type IN ('archive', 'set-unread', 'set-starred', 'set-label', 'snooze', 'unsnooze', 'send'));`,
  },
  {
    version: 13,
    name: "mail2-auto-archive",
    sql: `CREATE TABLE IF NOT EXISTS mail2_auto_archive_rules (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  org_id TEXT,
  account_email TEXT NOT NULL,
  name TEXT NOT NULL,
  prompt TEXT NOT NULL,
  senders JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_mode TEXT NOT NULL DEFAULT 'automated' CHECK(match_mode IN ('automated', 'described')),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  previewed_fingerprint TEXT,
  previewed_at BIGINT,
  preview_scanned INTEGER,
  preview_archive INTEGER,
  preview_keep INTEGER,
  preview_unclear INTEGER,
  next_run_at BIGINT,
  claim_id TEXT,
  claim_expires_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_rules_owner_account_idx
  ON mail2_auto_archive_rules (owner_email, account_email, created_at);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_rules_due_idx
  ON mail2_auto_archive_rules (enabled, next_run_at);
CREATE TABLE IF NOT EXISTS mail2_auto_archive_runs (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  trigger TEXT NOT NULL CHECK(trigger IN ('schedule', 'manual')),
  status TEXT NOT NULL CHECK(status IN ('running', 'ok', 'partial', 'failed')),
  scanned INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  kept INTEGER NOT NULL DEFAULT 0,
  unclear INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  started_at BIGINT NOT NULL,
  finished_at BIGINT
);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_runs_owner_rule_started_idx
  ON mail2_auto_archive_runs (owner_email, rule_id, started_at DESC);
CREATE TABLE IF NOT EXISTS mail2_auto_archive_log (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  rule_name TEXT NOT NULL,
  run_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  latest_message_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  from_name TEXT NOT NULL,
  from_email TEXT NOT NULL,
  reason TEXT NOT NULL,
  decided_by TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'archived', 'failed', 'undoing', 'undone', 'undo_failed')),
  client_mutation_id TEXT,
  error_code TEXT,
  created_at BIGINT NOT NULL,
  undone_at BIGINT,
  CONSTRAINT mail2_auto_archive_log_rule_thread_message_key
    UNIQUE (owner_email, rule_id, thread_id, latest_message_id)
);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_log_owner_account_created_idx
  ON mail2_auto_archive_log (owner_email, account_email, created_at DESC);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_log_owner_status_idx
  ON mail2_auto_archive_log (owner_email, rule_id, status);
CREATE TABLE IF NOT EXISTS mail2_auto_archive_decisions (
  owner_email TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  history_id TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK(verdict IN ('archive', 'keep')),
  reason TEXT NOT NULL,
  decided_by TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  decided_at BIGINT NOT NULL,
  PRIMARY KEY (owner_email, rule_id, fingerprint, thread_id, history_id)
);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_decisions_decided_idx
  ON mail2_auto_archive_decisions (decided_at);`,
  },
  {
    version: 14,
    name: "mail2-auto-archive-scan-cursor-and-log-org",
    sql: `ALTER TABLE mail2_auto_archive_rules
  ADD COLUMN IF NOT EXISTS scan_cursor TEXT;
ALTER TABLE mail2_auto_archive_log
  ADD COLUMN IF NOT EXISTS org_id TEXT;`,
  },
  {
    version: 15,
    name: "mail2-auto-archive-retry-backoff-and-ai-failures",
    sql: `ALTER TABLE mail2_auto_archive_log
  ADD COLUMN IF NOT EXISTS next_retry_at BIGINT;
UPDATE mail2_auto_archive_log
  SET org_id = (
    SELECT rules.org_id FROM mail2_auto_archive_rules rules
    WHERE rules.id = mail2_auto_archive_log.rule_id
      AND rules.owner_email = mail2_auto_archive_log.owner_email
  )
  WHERE org_id IS NULL AND status IN ('pending', 'undoing');
CREATE TABLE IF NOT EXISTS mail2_auto_archive_ai_failures (
  owner_email TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  history_id TEXT NOT NULL,
  failures INTEGER NOT NULL,
  retry_after BIGINT NOT NULL,
  PRIMARY KEY (owner_email, rule_id, fingerprint, thread_id, history_id)
);
CREATE INDEX IF NOT EXISTS mail2_auto_archive_ai_failures_retry_idx
  ON mail2_auto_archive_ai_failures (retry_after);`,
  },
  {
    version: 16,
    name: "mail2-auto-archive-run-deferred",
    sql: `ALTER TABLE mail2_auto_archive_runs
  ADD COLUMN IF NOT EXISTS deferred INTEGER NOT NULL DEFAULT 0;`,
  },
  {
    version: 17,
    name: "mail2-outbox-move-label",
    sql: `ALTER TABLE mail2_gmail_outbox
  DROP CONSTRAINT IF EXISTS mail2_gmail_outbox_operation_type_check;
ALTER TABLE mail2_gmail_outbox
  ADD CONSTRAINT mail2_gmail_outbox_operation_type_check
  CHECK(operation_type IN ('archive', 'set-unread', 'set-starred', 'set-label', 'move-label', 'snooze', 'unsnooze', 'send'));`,
  },
  {
    version: 18,
    name: "mail2-gmail-push-watch",
    sql: `ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS last_watch_renewed_at BIGINT;
ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS watch_renew_claim_id TEXT;
ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS watch_renew_claimed_at BIGINT;
ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS last_push_generation BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS mail2_inbox_push_invalidations (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  generation BIGINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS mail2_inbox_push_invalidations_owner_account_idx
  ON mail2_inbox_push_invalidations (owner_email, account_email);`,
  },
  {
    version: 19,
    name: "mail2-thread-metadata-cache",
    sql: `CREATE TABLE IF NOT EXISTS mail2_thread_metadata_cache (
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    history_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY(owner_email, account_email, thread_id)
);`,
  },
  {
    version: 20,
    name: "mail2-draft-metadata-cache",
    sql: `CREATE TABLE IF NOT EXISTS mail2_draft_metadata_cache (
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    draft_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY(owner_email, account_email, draft_id)
);`,
  },
  {
    version: 21,
    name: "mail2-gmail-read-budget",
    sql: `CREATE TABLE IF NOT EXISTS mail2_gmail_read_budget (
  id TEXT PRIMARY KEY,
  window_started_at BIGINT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);`,
  },
  {
    version: 22,
    name: "mail2-foreground-send-markers",
    sql: `ALTER TABLE mail2_gmail_outbox
  ADD COLUMN IF NOT EXISTS foreground_send BOOLEAN NOT NULL DEFAULT FALSE;`,
  },
  {
    version: 23,
    name: "mail2-scheduled-sends",
    sql: `CREATE TABLE IF NOT EXISTS mail2_scheduled_sends (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    connection_id TEXT,
    client_mutation_id TEXT NOT NULL,
    draft_id TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    recipients JSONB NOT NULL DEFAULT '[]'::jsonb,
    send_at BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    claim_id TEXT,
    claim_expires_at BIGINT,
    last_error_code TEXT,
    sent_message_id TEXT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    UNIQUE(owner_email, account_email, client_mutation_id)
  );
CREATE INDEX IF NOT EXISTS mail2_scheduled_sends_due_idx
  ON mail2_scheduled_sends(status, send_at);
CREATE INDEX IF NOT EXISTS mail2_scheduled_sends_owner_account_idx
  ON mail2_scheduled_sends(owner_email, account_email, status);`,
  },
  {
    version: 24,
    name: "mail2-shared-conversations",
    sql: `CREATE TABLE IF NOT EXISTS mail2_shared_conversations (
    id TEXT PRIMARY KEY,
    -- guard:allow-plaintext-secret-column - legacy column from the first release of this table; version 52 hashes it, the app seals and clears it, and nothing writes it again
    token TEXT NOT NULL,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('thread', 'draft')),
    thread_id TEXT NOT NULL,
    target_id TEXT NOT NULL,
    snapshot JSONB NOT NULL,
    created_at BIGINT NOT NULL,
    revoked_at BIGINT,
    CONSTRAINT mail2_shared_conversations_token_key UNIQUE(token)
  );
CREATE INDEX IF NOT EXISTS mail2_shared_conversations_owner_target_idx
  ON mail2_shared_conversations(owner_email, kind, target_id);
CREATE UNIQUE INDEX IF NOT EXISTS mail2_shared_conversations_active_target_idx
  ON mail2_shared_conversations(owner_email, kind, target_id)
  WHERE revoked_at IS NULL;`,
  },
  {
    version: 25,
    name: "mail2-draft-metadata-cache-local-write",
    sql: `ALTER TABLE mail2_draft_metadata_cache
  ADD COLUMN IF NOT EXISTS local_write_at BIGINT;`,
  },
  {
    version: 26,
    name: "mail2-draft-list-snapshot",
    sql: `CREATE TABLE IF NOT EXISTS mail2_draft_list_snapshot (
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  revision BIGINT NOT NULL,
  payload TEXT,
  completed_at BIGINT,
  PRIMARY KEY (owner_email, account_email)
);`,
  },
  {
    version: 27,
    name: "mail2-gmail-call-counts",
    sql: `CREATE TABLE IF NOT EXISTS mail2_gmail_call_counts (
  hour_start BIGINT NOT NULL,
  account_email TEXT NOT NULL,
  source TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  outcome TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (hour_start, account_email, source, endpoint, outcome)
);`,
  },
  {
    version: 28,
    name: "mail2-thread-calendar-metadata",
    sql: `CREATE TABLE IF NOT EXISTS mail2_thread_calendar_metadata (
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  history_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (owner_email, account_email, thread_id)
);`,
  },
  {
    version: 29,
    name: "mail2-sync-catchup-progress",
    sql: `ALTER TABLE mail2_sync_accounts
  ADD COLUMN IF NOT EXISTS catchup_pages INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS catchup_started_at BIGINT,
  ADD COLUMN IF NOT EXISTS history_progress_at BIGINT,
  ADD COLUMN IF NOT EXISTS last_attempt_at BIGINT,
  ADD COLUMN IF NOT EXISTS stall_reason TEXT;`,
  },
  {
    version: 30,
    name: "mail2-contact-profile-cache",
    sql: `CREATE TABLE IF NOT EXISTS mail2_contact_profile_cache (
  connection_id TEXT NOT NULL,
  scope_key TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  status TEXT NOT NULL,
  profile JSONB,
  fetched_at BIGINT NOT NULL,
  PRIMARY KEY (connection_id, scope_key, contact_email)
);`,
  },
  {
    version: 31,
    name: "mail2-draft-list-removal-revision",
    sql: `ALTER TABLE mail2_draft_list_snapshot
  ADD COLUMN IF NOT EXISTS removal_revision BIGINT NOT NULL DEFAULT 0;`,
  },
  {
    version: 32,
    name: "mail2-ai-split-tags",
    sql: `CREATE TABLE IF NOT EXISTS mail2_ai_split_tags (
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  split_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  match BOOLEAN,
  claim_id TEXT,
  claim_expires_at BIGINT,
  PRIMARY KEY (owner_email, account_email, split_id, thread_id, prompt_hash)
);
CREATE INDEX IF NOT EXISTS mail2_ai_split_tags_matches_idx
  ON mail2_ai_split_tags (owner_email, account_email, split_id, prompt_hash, thread_id)
  WHERE match = true;`,
  },
  {
    version: 33,
    name: "mail2-inbox-classification-state",
    sql: `ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS classification TEXT;`,
  },
  {
    version: 34,
    name: "mail2-ai-split-tags-message-count",
    sql: `ALTER TABLE mail2_ai_split_tags ADD COLUMN IF NOT EXISTS message_count INTEGER;`,
  },
  {
    version: 35,
    name: "mail2-thread-comments",
    sql: `CREATE TABLE IF NOT EXISTS mail2_thread_comments (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  author_email TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS mail2_thread_comments_owner_thread_idx
  ON mail2_thread_comments (owner_email, thread_id, created_at);`,
  },
  {
    version: 36,
    name: "mail2-gmail-call-counts-by-owner",
    sql: `CREATE TABLE IF NOT EXISTS mail2_gmail_call_counts_by_owner (
  owner_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  hour_start BIGINT NOT NULL,
  source TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  outcome TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_email, account_email, hour_start, source, endpoint, outcome)
);`,
  },
  {
    version: 37,
    name: "mail2-inbox-priority-stamps",
    sql: `ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS priority TEXT CHECK(priority IN ('high', 'medium', 'low'));
ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS priority_score INTEGER CHECK(priority_score BETWEEN 0 AND 100);
ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS priority_history_id TEXT;
CREATE INDEX IF NOT EXISTS mail2_inbox_threads_priority_idx
  ON mail2_inbox_threads(owner_email, account_email, priority, priority_score DESC, latest_date DESC)
  WHERE in_inbox = true;`,
  },
  {
    version: 38,
    name: "mail2-shared-thread-comments",
    sql: `ALTER TABLE mail2_thread_comments
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;`,
  },
  {
    version: 39,
    name: "mail2-ai-split-tag-failures",
    sql: `ALTER TABLE mail2_ai_split_tags ADD COLUMN IF NOT EXISTS failure_status TEXT;
ALTER TABLE mail2_ai_split_tags ADD COLUMN IF NOT EXISTS failure_reason TEXT;`,
  },
  {
    version: 40,
    name: "mail2-thread-comment-mailbox",
    sql: `ALTER TABLE mail2_thread_comments ADD COLUMN IF NOT EXISTS account_email TEXT;`,
  },
  {
    version: 41,
    name: "mail2-inbox-sorting-signals",
    sql: `ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS priority_reason TEXT;
ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS sort_sender TEXT;
ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS sort_bulk BOOLEAN;
ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS sort_calendar BOOLEAN;`,
  },
  {
    version: 42,
    name: "mail2-noise-priority-tier",
    sql: `ALTER TABLE mail2_inbox_threads
  DROP CONSTRAINT IF EXISTS mail2_inbox_threads_priority_check;
ALTER TABLE mail2_inbox_threads
  ADD CONSTRAINT mail2_inbox_threads_priority_check
  CHECK (priority IN ('high', 'medium', 'low', 'noise'));`,
  },
  {
    version: 43,
    name: "mail2-priority-prompt-hash",
    sql: `ALTER TABLE mail2_inbox_threads ADD COLUMN IF NOT EXISTS priority_prompt_hash TEXT;`,
  },
  {
    version: 44,
    name: "mail2-private-bot-whispers",
    sql: `CREATE TABLE IF NOT EXISTS mail2_bot_whispers (
    id TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    account_email TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    bot_name TEXT NOT NULL,
    bot_handle TEXT NOT NULL,
    prompt TEXT NOT NULL,
    reply TEXT,
    created_at BIGINT NOT NULL
  );
CREATE INDEX IF NOT EXISTS mail2_bot_whispers_thread_idx
  ON mail2_bot_whispers(owner_email, account_email, thread_id, created_at);`,
  },
  {
    version: 45,
    name: "mail2-auto-archive-exclusions",
    sql: `ALTER TABLE mail2_auto_archive_rules
  ADD COLUMN IF NOT EXISTS exclusions JSONB NOT NULL DEFAULT '[]'::jsonb;`,
  },
  {
    version: 46,
    name: "mail2-auto-archive-approval-card",
    sql: `ALTER TABLE mail2_auto_archive_rules
  ADD COLUMN IF NOT EXISTS approval_card JSONB;`,
  },
  {
    version: 47,
    name: "mail2-mod-store",
    sql: `CREATE TABLE IF NOT EXISTS mods (
  id UUID PRIMARY KEY,
  app TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  author_email TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'store')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mods_owner_idx ON mods (app, workspace_id, author_email);
CREATE INDEX IF NOT EXISTS mods_store_idx ON mods (app, visibility, created_at);
CREATE TABLE IF NOT EXISTS mod_versions (
  id UUID PRIMARY KEY,
  mod_id UUID NOT NULL REFERENCES mods (id),
  build TEXT NOT NULL,
  slot TEXT NOT NULL,
  intent TEXT NOT NULL,
  manifest JSONB NOT NULL,
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewing', 'approved', 'rejected', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mod_versions_mod_idx ON mod_versions (mod_id, created_at);
CREATE TABLE IF NOT EXISTS mod_verifications (
  version_id UUID PRIMARY KEY REFERENCES mod_versions (id),
  build TEXT NOT NULL,
  attempt_id UUID NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  automatic TEXT NOT NULL CHECK (automatic IN ('pending', 'pass', 'reject', 'unavailable')),
  reviewer_email TEXT,
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb
);
CREATE TABLE IF NOT EXISTS mod_installs (
  workspace_id TEXT NOT NULL,
  installer_email TEXT NOT NULL,
  mod_id UUID NOT NULL REFERENCES mods (id),
  version_id UUID NOT NULL REFERENCES mod_versions (id),
  position INTEGER NOT NULL,
  records JSONB NOT NULL DEFAULT '{}'::jsonb,
  removed_at TIMESTAMPTZ,
  PRIMARY KEY (workspace_id, installer_email, mod_id)
);
CREATE TABLE IF NOT EXISTS mod_install_events (
  id UUID PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  installer_email TEXT NOT NULL,
  mod_id UUID NOT NULL REFERENCES mods (id),
  version_id UUID NOT NULL REFERENCES mod_versions (id),
  kind TEXT NOT NULL CHECK (kind IN ('install', 'remove', 'move', 'restore', 'delete-data')),
  position INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mod_install_events_viewer_idx
  ON mod_install_events (workspace_id, installer_email, mod_id, created_at);`,
  },
  {
    version: 48,
    name: "mail2-demo-mode-decisions",
    sql: `CREATE TABLE IF NOT EXISTS mail2_demo_mode_decisions (
    owner_email TEXT NOT NULL,
    decision_key TEXT NOT NULL,
    item_id TEXT NOT NULL,
    rules_hash TEXT NOT NULL,
    hidden BOOLEAN NOT NULL,
    created_at BIGINT NOT NULL,
    PRIMARY KEY (owner_email, decision_key)
  );
CREATE INDEX IF NOT EXISTS mail2_demo_mode_decisions_rules_idx
  ON mail2_demo_mode_decisions(owner_email, rules_hash);`,
  },
  {
    version: 49,
    name: "mail2-mod-store-install-counts",
    sql: `CREATE INDEX IF NOT EXISTS mod_installs_mod_idx ON mod_installs (mod_id);`,
  },
  {
    version: 50,
    name: "mail2-pending-changes",
    sql: `CREATE TABLE IF NOT EXISTS mail2_pending_changes (
      id UUID PRIMARY KEY,
      owner_email TEXT NOT NULL,
      org_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      tab_id TEXT NOT NULL,
      expires_at BIGINT NOT NULL,
      payload JSONB NOT NULL,
      draft_key TEXT,
      claimed_by UUID,
      UNIQUE (owner_email, draft_key)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS mail2_pending_changes_current_chat_idx
      ON mail2_pending_changes (owner_email, org_id, thread_id) WHERE claimed_by IS NULL;
    CREATE INDEX IF NOT EXISTS mail2_pending_changes_tab_idx
      ON mail2_pending_changes (owner_email, org_id, tab_id);`,
  },
  {
    version: 51,
    name: "mail2-archive-review-outcome",
    sql: `ALTER TABLE mail2_pending_changes ADD COLUMN IF NOT EXISTS archive_outcome TEXT;`,
  },
  {
    version: 52,
    name: "mail2-shared-conversation-token-hash",
    sql: `ALTER TABLE mail2_shared_conversations ADD COLUMN IF NOT EXISTS token_hash TEXT;
    ALTER TABLE mail2_shared_conversations ADD COLUMN IF NOT EXISTS encrypted_token TEXT;
    ALTER TABLE mail2_shared_conversations ALTER COLUMN token DROP NOT NULL;
    UPDATE mail2_shared_conversations SET token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex') WHERE token IS NOT NULL AND token_hash IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS mail2_shared_conversations_token_hash_key ON mail2_shared_conversations (token_hash);`,
  },
] as const;
