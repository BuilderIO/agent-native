import {
  ensureAdditiveColumns,
  getDbExec,
  isUniqueViolation,
  runMigrations,
} from "@agent-native/core/db";

import * as schema from "../db/schema.js";
import { renameLaterDuplicateDesignFilenames } from "../lib/design-filename-duplicates.js";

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
// this list independently — see the analytics template's v75-v83 incident
// documented in templates/analytics/server/plugins/db.ts for the failure
// class this guards against.
const designMigrations: Parameters<typeof runMigrations>[0] = [
  {
    version: 1,
    sql: `CREATE TABLE IF NOT EXISTS designs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    data TEXT NOT NULL,
    project_type TEXT NOT NULL DEFAULT 'prototype',
    design_system_id TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 2,
    sql: `CREATE TABLE IF NOT EXISTS design_shares (
    id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL,
    principal_type TEXT NOT NULL,
    principal_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`,
  },
  {
    version: 3,
    sql: `CREATE TABLE IF NOT EXISTS design_systems (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    data TEXT NOT NULL,
    assets TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 4,
    sql: `CREATE TABLE IF NOT EXISTS design_system_shares (
    id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL,
    principal_type TEXT NOT NULL,
    principal_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`,
  },
  {
    version: 5,
    sql: `CREATE TABLE IF NOT EXISTS design_files (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    content TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'html',
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP)
  )`,
  },
  {
    version: 6,
    sql: `CREATE TABLE IF NOT EXISTS design_versions (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    label TEXT,
    snapshot TEXT NOT NULL,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP)
  )`,
  },
  {
    version: 7,
    sql: {
      postgres: `ALTER TABLE design_systems ALTER COLUMN is_default DROP DEFAULT`,
    },
  },
  {
    version: 8,
    sql: {
      postgres: `ALTER TABLE design_systems ALTER COLUMN is_default TYPE boolean USING is_default::int::boolean`,
    },
  },
  {
    version: 9,
    sql: {
      postgres: `ALTER TABLE design_systems ALTER COLUMN is_default SET DEFAULT false`,
    },
  },
  {
    version: 10,
    sql: `ALTER TABLE design_systems ADD COLUMN IF NOT EXISTS custom_instructions TEXT NOT NULL DEFAULT ''`,
  },
  {
    version: 11,
    sql: `CREATE INDEX IF NOT EXISTS designs_owner_org_updated_idx ON designs (owner_email, org_id, updated_at);
CREATE INDEX IF NOT EXISTS design_systems_owner_org_updated_idx ON design_systems (owner_email, org_id, updated_at);
CREATE INDEX IF NOT EXISTS design_shares_resource_principal_idx ON design_shares (resource_id, principal_type, principal_id);
CREATE INDEX IF NOT EXISTS design_system_shares_resource_principal_idx ON design_system_shares (resource_id, principal_type, principal_id)`,
  },
  {
    version: 12,
    sql: `CREATE TABLE IF NOT EXISTS component_index (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    source_ref TEXT,
    name TEXT NOT NULL,
    file_path TEXT,
    export_name TEXT,
    props TEXT,
    variants TEXT,
    stories TEXT,
    runtime_selectors TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 13,
    sql: `CREATE TABLE IF NOT EXISTS motion_timeline (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    source_ref TEXT,
    file_path TEXT,
    tracks TEXT NOT NULL DEFAULT '[]',
    duration_ms INTEGER NOT NULL DEFAULT 300,
    default_ease TEXT NOT NULL DEFAULT 'ease',
    compiled_hash TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 14,
    sql: `CREATE TABLE IF NOT EXISTS design_state (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    source_ref TEXT,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'state',
    breakpoint TEXT NOT NULL DEFAULT 'auto',
    route TEXT,
    fixture_data TEXT,
    capture_data TEXT,
    preview_ref TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 15,
    sql: `CREATE TABLE IF NOT EXISTS design_review_snapshot (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    base_version_id TEXT,
    compare_version_id TEXT,
    source_ref TEXT,
    a11y_findings TEXT,
    visual_diff TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 16,
    sql: `CREATE TABLE IF NOT EXISTS design_localhost_connections (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'localhost',
    dev_server_url TEXT NOT NULL,
    bridge_url TEXT,
    root_path TEXT,
    route_manifest TEXT NOT NULL DEFAULT '{}',
    capabilities TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'connected',
    last_seen_at TEXT,
    preview_token TEXT,
    bridge_token TEXT,
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP)
  );
ALTER TABLE design_localhost_connections ADD COLUMN IF NOT EXISTS bridge_token TEXT;
ALTER TABLE design_localhost_connections ADD COLUMN IF NOT EXISTS preview_token TEXT;
CREATE TABLE IF NOT EXISTS design_localhost_write_grants (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    connection_id TEXT NOT NULL,
    root_path TEXT NOT NULL,
    bridge_token TEXT NOT NULL,
    granted_until TEXT NOT NULL,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  );
CREATE INDEX IF NOT EXISTS design_localhost_connections_owner_idx ON design_localhost_connections (owner_email, org_id, updated_at);
CREATE INDEX IF NOT EXISTS design_localhost_write_grants_lookup_idx ON design_localhost_write_grants (design_id, connection_id, owner_email)`,
  },
  {
    version: 17,
    sql: `ALTER TABLE motion_timeline ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost';
ALTER TABLE motion_timeline ADD COLUMN IF NOT EXISTS org_id TEXT;
ALTER TABLE motion_timeline ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private';
CREATE INDEX IF NOT EXISTS motion_timeline_owner_org_updated_idx ON motion_timeline (owner_email, org_id, updated_at)`,
  },
  // v18: intentionally no-op. New org-scoped designs now default to
  // org-visible at creation time, but existing private org rows may have
  // been intentionally private. There is no durable marker that separates
  // old default-private rows from explicit private rows, so do not widen
  // historical access in a migration.
  {
    version: 18,
    sql: {},
  },
  // v19: design_fusion_edits — declared in schema.ts (queued AI edit intents
  // for fusion-backed full-app designs) but never had a migration create the
  // table, so any fresh/existing database without it 500s on first write.
  // Named per the convention above since this is a new entry.
  {
    version: 19,
    name: "design-fusion-edits-table",
    sql: `CREATE TABLE IF NOT EXISTS design_fusion_edits (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    screen_file_id TEXT,
    instruction TEXT NOT NULL,
    target TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    batch_id TEXT,
    error TEXT,
    sent_at TEXT,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  )`,
  },
  {
    version: 20,
    name: "design-data-operation-revisions",
    sql: `ALTER TABLE designs ADD COLUMN IF NOT EXISTS data_operation_revisions TEXT NOT NULL DEFAULT '{}'`,
  },
  {
    version: 21,
    name: "design-file-content-operation-revisions",
    sql: `ALTER TABLE design_files ADD COLUMN IF NOT EXISTS content_operation_source TEXT;
ALTER TABLE design_files ADD COLUMN IF NOT EXISTS content_operation_revision INTEGER;
ALTER TABLE design_files ADD COLUMN IF NOT EXISTS content_operation_result_hash TEXT`,
  },
  {
    version: 22,
    name: "design-localhost-preview-token",
    sql: `ALTER TABLE design_localhost_connections ADD COLUMN IF NOT EXISTS preview_token TEXT`,
  },
  {
    version: 23,
    name: "design-templates",
    sql: `CREATE TABLE IF NOT EXISTS design_templates (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'other',
    source_design_id TEXT,
    design_system_id TEXT,
    data TEXT NOT NULL DEFAULT '{}',
    width INTEGER,
    height INTEGER,
    locked_layer_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    visibility TEXT NOT NULL DEFAULT 'private'
  );
CREATE TABLE IF NOT EXISTS design_template_shares (
    id TEXT PRIMARY KEY,
    resource_id TEXT NOT NULL,
    principal_type TEXT NOT NULL,
    principal_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'viewer',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  );
CREATE TABLE IF NOT EXISTS design_template_files (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    content TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'html',
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP)
  );
CREATE INDEX IF NOT EXISTS design_templates_owner_org_updated_idx ON design_templates (owner_email, org_id, updated_at);
CREATE INDEX IF NOT EXISTS design_template_shares_resource_principal_idx ON design_template_shares (resource_id, principal_type, principal_id);
CREATE INDEX IF NOT EXISTS design_template_files_template_idx ON design_template_files (template_id, updated_at)`,
  },
  {
    version: 24,
    name: "design-files-design-type-index",
    sql: `CREATE INDEX IF NOT EXISTS design_files_design_type_idx ON design_files (design_id, file_type);
CREATE INDEX IF NOT EXISTS designs_normalized_owner_org_updated_idx ON designs (lower(trim(owner_email)), org_id, updated_at)`,
  },
  {
    version: 25,
    name: "design-version-chat-metadata",
    sql: `ALTER TABLE design_versions ADD COLUMN IF NOT EXISTS chat_context TEXT;
ALTER TABLE design_versions ADD COLUMN IF NOT EXISTS file_count INTEGER;
CREATE INDEX IF NOT EXISTS design_versions_design_created_idx ON design_versions (design_id, created_at)`,
  },
  {
    version: 26,
    name: "share-tables-notified-at",
    sql: `
        ALTER TABLE IF EXISTS design_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS design_system_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS design_template_shares ADD COLUMN IF NOT EXISTS notified_at TEXT
      `,
  },
  {
    version: 27,
    name: "design-access-requests",
    sql: `CREATE TABLE IF NOT EXISTS design_access_requests (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL,
    requester_email TEXT NOT NULL,
    requester_name TEXT NOT NULL,
    requested_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    notified_at TEXT
  )`,
  },
  {
    version: 28,
    name: "design-access-request-notified-at",
    sql: `ALTER TABLE design_access_requests ADD COLUMN IF NOT EXISTS notified_at TEXT`,
  },
  {
    version: 29,
    name: "design-access-request-notification-claim",
    sql: `ALTER TABLE design_access_requests ADD COLUMN IF NOT EXISTS notification_claimed_at TEXT`,
  },
  {
    version: 30,
    name: "design-visual-edit-pending-handoff",
    sql: `CREATE TABLE IF NOT EXISTS design_visual_edit_pending (
    design_id TEXT PRIMARY KEY,
    pending_edit_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'empty',
    prompt TEXT NOT NULL DEFAULT '',
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    visibility TEXT NOT NULL DEFAULT 'private',
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT
  )`,
  },
  {
    version: 31,
    name: "design-visual-edit-pending-revision",
    sql: `ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0`,
  },
  {
    version: 32,
    name: "design-visual-edit-fallback-snapshots",
    sql: `CREATE TABLE IF NOT EXISTS design_visual_edit_snapshots (
    design_id TEXT NOT NULL,
    file_id TEXT NOT NULL,
    html TEXT NOT NULL,
    updated_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    visibility TEXT NOT NULL DEFAULT 'private',
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT,
    PRIMARY KEY (design_id, file_id),
    FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE,
    FOREIGN KEY (file_id) REFERENCES design_files(id) ON DELETE CASCADE
  )`,
  },
  {
    version: 33,
    name: "design-visual-edit-publisher-ordering",
    sql: `ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS publisher_id TEXT NOT NULL DEFAULT '';
ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS client_revision INTEGER NOT NULL DEFAULT 0`,
  },
  {
    version: 34,
    name: "design-visual-edit-snapshot-blob-ordering",
    sql: `ALTER TABLE design_visual_edit_snapshots ADD COLUMN IF NOT EXISTS blob_handle TEXT;
ALTER TABLE design_visual_edit_snapshots ADD COLUMN IF NOT EXISTS capture_revision BIGINT NOT NULL DEFAULT 0;
ALTER TABLE design_visual_edit_snapshots ADD COLUMN IF NOT EXISTS published_revision BIGINT NOT NULL DEFAULT 0`,
  },
  {
    version: 35,
    name: "design-visual-edit-snapshot-blob-cleanup",
    sql: `CREATE TABLE IF NOT EXISTS design_visual_edit_snapshot_blob_cleanup (
    blob_handle TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  )`,
  },
  {
    version: 36,
    name: "design-visual-edit-pending-bigint-revisions",
    // guard:allow-unscoped — widen both publisher high-water marks in place so old and new workers keep sharing them.
    sql: `-- guard:allow-destructive-ddl — losslessly widen the shipped int4 revisions so millisecond client revisions fit and workers share one high-water mark.
ALTER TABLE design_visual_edit_pending
ALTER COLUMN revision TYPE BIGINT USING revision::BIGINT;
ALTER TABLE design_visual_edit_pending
ALTER COLUMN client_revision TYPE BIGINT USING client_revision::BIGINT`,
  },
  {
    version: 37,
    name: "design-live-collaboration-opt-in",
    sql: `ALTER TABLE designs ADD COLUMN IF NOT EXISTS live_collaboration_enabled BOOLEAN NOT NULL DEFAULT FALSE`,
  },
  {
    version: 38,
    name: "design-board-replay-screenshots",
    sql: `CREATE TABLE IF NOT EXISTS design_board_replay_screenshots (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
    board_file_id TEXT NOT NULL,
    replay_id TEXT NOT NULL,
    captured_at TEXT NOT NULL,
    app TEXT NOT NULL,
    route TEXT NOT NULL,
    offset_ms INTEGER NOT NULL,
    viewport_width INTEGER NOT NULL,
    viewport_height INTEGER NOT NULL,
    event_count INTEGER NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    blob_handle TEXT NOT NULL,
    created_at TEXT DEFAULT (CURRENT_TIMESTAMP),
    visibility TEXT NOT NULL DEFAULT 'private',
    owner_email TEXT NOT NULL DEFAULT 'local@localhost',
    org_id TEXT
  );
  CREATE INDEX IF NOT EXISTS design_board_replay_screenshots_design_idx
    ON design_board_replay_screenshots (design_id)`,
  },
  {
    version: 39,
    name: "design-board-replay-source-stage-id",
    sql: `ALTER TABLE design_board_replay_screenshots ADD COLUMN IF NOT EXISTS source_stage_id TEXT`,
  },
  {
    version: 40,
    name: "design-board-replay-capture-provenance",
    sql: `ALTER TABLE design_board_replay_screenshots ALTER COLUMN route DROP NOT NULL;
ALTER TABLE design_board_replay_screenshots ADD COLUMN IF NOT EXISTS capture_source_fingerprint TEXT`,
  },
  {
    version: 41,
    name: "design-screen-restore-claims",
    sql: `CREATE TABLE IF NOT EXISTS design_screen_restore_claims (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
    source_file_id TEXT NOT NULL,
    snapshot TEXT NOT NULL,
    consumed_at TEXT,
    restored_file_id TEXT,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  );
  CREATE INDEX IF NOT EXISTS design_screen_restore_claims_design_source_idx
    ON design_screen_restore_claims (design_id, source_file_id)`,
  },
  {
    version: 42,
    name: "design-motion-timeline-text-document",
    sql: `ALTER TABLE motion_timeline ADD COLUMN IF NOT EXISTS text_document TEXT`,
  },
  {
    version: 43,
    name: "design-motion-bridge-receipt-challenges",
    sql: `CREATE TABLE IF NOT EXISTS design_motion_bridge_receipt_challenges (
    nonce TEXT PRIMARY KEY,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
  );
  CREATE INDEX IF NOT EXISTS design_motion_bridge_receipt_challenges_expires_idx
    ON design_motion_bridge_receipt_challenges (expires_at)`,
  },
  {
    version: 44,
    name: "design-motion-bridge-relay-chains",
    sql: `ALTER TABLE design_motion_bridge_receipt_challenges
  ADD COLUMN IF NOT EXISTS chain_id TEXT;
ALTER TABLE design_motion_bridge_receipt_challenges
  ADD COLUMN IF NOT EXISTS receipt_hash TEXT;
CREATE TABLE IF NOT EXISTS design_motion_bridge_relay_chains (
  chain_id TEXT PRIMARY KEY,
  action_name TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX IF NOT EXISTS design_motion_bridge_relay_chains_expires_idx
  ON design_motion_bridge_relay_chains (expires_at);
CREATE INDEX IF NOT EXISTS design_motion_bridge_receipt_challenges_chain_idx
  ON design_motion_bridge_receipt_challenges (chain_id)`,
  },
  {
    version: 45,
    name: "design-screen-restore-claims-restored-index",
    sql: `CREATE INDEX IF NOT EXISTS design_screen_restore_claims_design_restored_idx
  ON design_screen_restore_claims (design_id, restored_file_id)`,
  },
  {
    version: 46,
    name: "design-review-agent-requests",
    sql: `CREATE TABLE IF NOT EXISTS design_review_agent_requests (
    id TEXT PRIMARY KEY,
    design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
    thread_id TEXT NOT NULL,
    root_comment_id TEXT NOT NULL,
    trigger_comment_id TEXT,
    screen_id TEXT,
    requester_email TEXT NOT NULL,
    submitted_mode TEXT NOT NULL,
    intent TEXT,
    instructions TEXT NOT NULL DEFAULT '',
    submitted_provider TEXT,
    submitted_model TEXT,
    submitted_engine TEXT,
    status TEXT NOT NULL DEFAULT 'queued',
    classification_thread_id TEXT,
    classification_turn_id TEXT,
    agent_thread_id TEXT,
    agent_turn_id TEXT,
    run_id TEXT,
    model TEXT,
    engine TEXT,
    result_json TEXT,
    error_code TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS design_review_agent_requests_active_thread_idx
    ON design_review_agent_requests (design_id, thread_id)
    WHERE status IN ('classifying', 'queued', 'running');
  CREATE INDEX IF NOT EXISTS design_review_agent_requests_design_updated_idx
    ON design_review_agent_requests (design_id, updated_at);
  CREATE INDEX IF NOT EXISTS design_review_agent_requests_requester_idx
    ON design_review_agent_requests (design_id, requester_email, created_at)`,
  },
  {
    version: 47,
    name: "design-first-output-experiment-claims",
    sql: `CREATE TABLE IF NOT EXISTS design_first_output_experiment_claims (
      user_id TEXT PRIMARY KEY,
      variant TEXT NOT NULL,
      output_id TEXT NOT NULL,
      turn_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
  },
  {
    version: 48,
    name: "design-file-content-operation-receipts",
    sql: `ALTER TABLE design_files ADD COLUMN IF NOT EXISTS content_operation_revisions TEXT NOT NULL DEFAULT '{}'`,
  },
  {
    version: 49,
    name: "design-visual-edit-pending-author",
    sql: `ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS author_email TEXT`,
  },
  {
    version: 50,
    name: "design-visual-edit-pending-handoff-records",
    sql: `ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS handoff_records TEXT NOT NULL DEFAULT '[]'`,
  },
  {
    version: 51,
    name: "design-visual-edit-pending-publisher-session",
    sql: `ALTER TABLE design_visual_edit_pending ADD COLUMN IF NOT EXISTS publisher_session_hash TEXT`,
  },
  {
    version: 52,
    name: "design-history-content-manifests",
    sql: `ALTER TABLE design_files ADD COLUMN IF NOT EXISTS content_hash TEXT;
      CREATE OR REPLACE FUNCTION design_files_set_content_hash()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      BEGIN
        IF TG_OP = 'INSERT'
          OR NEW.content IS DISTINCT FROM OLD.content
          OR NEW.content_hash IS DISTINCT FROM OLD.content_hash THEN
          NEW.content_hash := encode(sha256(convert_to(NEW.content, 'UTF8')), 'hex');
        END IF;
        RETURN NEW;
      END;
      $$;
      DO $$
      BEGIN
        CREATE TRIGGER design_files_content_hash
          BEFORE INSERT OR UPDATE ON design_files
          FOR EACH ROW
          EXECUTE FUNCTION design_files_set_content_hash();
      EXCEPTION WHEN duplicate_object THEN
        NULL;
      END;
      $$;
      CREATE TABLE IF NOT EXISTS design_contents (
        design_id TEXT NOT NULL,
        hash TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (now()::text),
        PRIMARY KEY (design_id, hash)
      );
      CREATE TABLE IF NOT EXISTS design_version_files (
        version_id TEXT NOT NULL,
        design_id TEXT NOT NULL,
        entry_kind TEXT NOT NULL,
        file_id TEXT NOT NULL,
        filename TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_created_at TEXT,
        content_hash TEXT NOT NULL,
        source TEXT NOT NULL,
        PRIMARY KEY (version_id, entry_kind, file_id)
      );
      CREATE INDEX IF NOT EXISTS design_version_files_design_hash_idx
        ON design_version_files (design_id, content_hash)`,
  },
  {
    version: 53,
    name: "fig-upload-results",
    sql: `CREATE TABLE IF NOT EXISTS design_fig_upload_results (
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      owner_email TEXT NOT NULL,
      upload_id TEXT NOT NULL,
      result JSONB,
      expires_at TEXT NOT NULL,
      PRIMARY KEY (design_id, owner_email, upload_id)
    );
    CREATE INDEX IF NOT EXISTS design_fig_upload_results_expiry ON design_fig_upload_results (expires_at)`,
  },
  {
    version: 54,
    name: "design-archived-at",
    sql: `ALTER TABLE designs ADD COLUMN IF NOT EXISTS archived_at TEXT`,
  },
  {
    version: 55,
    name: "design-pages",
    sql: `CREATE TABLE IF NOT EXISTS design_pages (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );
    CREATE INDEX IF NOT EXISTS design_pages_design_position_idx ON design_pages (design_id, position);
    ALTER TABLE design_files ADD COLUMN IF NOT EXISTS page_id TEXT`,
  },
  {
    version: 56,
    name: "design-spotlights",
    sql: `CREATE TABLE IF NOT EXISTS design_spotlights (
      design_id TEXT PRIMARY KEY REFERENCES designs(id) ON DELETE CASCADE,
      spotlighter_email TEXT NOT NULL,
      spotlighter_name TEXT NOT NULL,
      started_at TEXT NOT NULL,
      countdown_seconds INTEGER NOT NULL,
      expires_at TEXT NOT NULL
    )`,
  },
  {
    version: 57,
    name: "design-viewers",
    sql: `CREATE TABLE IF NOT EXISTS design_viewers (
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      viewer_email TEXT NOT NULL,
      viewer_name TEXT NOT NULL,
      avatar_url TEXT,
      color TEXT,
      last_viewed_at TEXT NOT NULL,
      PRIMARY KEY (design_id, viewer_email)
    );
    CREATE INDEX IF NOT EXISTS design_viewers_design_viewed_idx ON design_viewers (design_id, last_viewed_at)`,
  },
  {
    version: 58,
    name: "design-spotlight-requests",
    sql: `CREATE TABLE IF NOT EXISTS design_spotlight_responses (
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      spotlight_started_at TEXT NOT NULL,
      viewer_email TEXT NOT NULL,
      response TEXT NOT NULL,
      responded_at TEXT NOT NULL,
      PRIMARY KEY (design_id, spotlight_started_at, viewer_email)
    );
    CREATE TABLE IF NOT EXISTS design_spotlight_takeovers (
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      requester_email TEXT NOT NULL,
      requester_name TEXT NOT NULL,
      requested_at TEXT NOT NULL,
      PRIMARY KEY (design_id, requester_email)
    )`,
  },
  {
    version: 59,
    name: "design-app-runs",
    sql: `CREATE TABLE IF NOT EXISTS design_app_runs (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      requested_by TEXT NOT NULL,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      outcome TEXT NOT NULL,
      summary TEXT,
      changed_files JSONB,
      build_batch_id TEXT
    );
    CREATE INDEX IF NOT EXISTS design_app_runs_design_idx ON design_app_runs (design_id, started_at)`,
  },
  {
    version: 60,
    name: "design-frame-captures",
    sql: `CREATE TABLE IF NOT EXISTS design_frame_captures (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      frame_id TEXT NOT NULL,
      html TEXT NOT NULL,
      elements JSONB NOT NULL,
      location JSONB NOT NULL,
      scope JSONB NOT NULL,
      captured_at TEXT NOT NULL,
      captured_after_run_id TEXT,
      captured_by TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS design_frame_captures_frame_idx ON design_frame_captures (design_id, frame_id, captured_at)`,
  },
  {
    version: 61,
    name: "design-fusion-edits-build-log",
    sql: `ALTER TABLE design_fusion_edits ADD COLUMN IF NOT EXISTS frame_id TEXT;
    ALTER TABLE design_fusion_edits ADD COLUMN IF NOT EXISTS change TEXT`,
  },
  {
    version: 62,
    name: "design-app-runs-undoes-run",
    sql: `ALTER TABLE design_app_runs ADD COLUMN IF NOT EXISTS undoes_run_id TEXT`,
  },
  {
    version: 63,
    name: "design-app-previews",
    sql: `CREATE TABLE IF NOT EXISTS design_app_previews (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      project_id TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      branch_id TEXT NOT NULL,
      commit_hash TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS design_app_previews_design_idx ON design_app_previews (design_id, created_at)`,
  },
  {
    version: 64,
    name: "design-app-runs-one-running-build",
    sql: `CREATE UNIQUE INDEX IF NOT EXISTS design_app_runs_one_running_build ON design_app_runs (design_id) WHERE kind = 'build' AND outcome = 'running'`,
  },
  {
    version: 65,
    name: "design-credit-metering",
    sql: `CREATE TABLE IF NOT EXISTS design_credit_readings (
      owner_email TEXT NOT NULL,
      project_id TEXT NOT NULL,
      branch_name TEXT NOT NULL,
      credits_read DOUBLE PRECISION NOT NULL DEFAULT 0,
      PRIMARY KEY (project_id, branch_name)
    );
    CREATE TABLE IF NOT EXISTS design_credit_usage (
      owner_email TEXT NOT NULL,
      org_id TEXT NOT NULL DEFAULT '',
      day TEXT NOT NULL,
      credits DOUBLE PRECISION NOT NULL DEFAULT 0,
      PRIMARY KEY (owner_email, org_id, day)
    );
    CREATE INDEX IF NOT EXISTS design_credit_usage_org_day_idx ON design_credit_usage (org_id, day);
    CREATE TABLE IF NOT EXISTS an_studio_apps (
      design_id TEXT PRIMARY KEY REFERENCES designs (id) ON DELETE CASCADE,
      owner_email TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS an_studio_apps_owner_idx ON an_studio_apps (owner_email)`,
  },
  {
    version: 66,
    name: "design-frame-capture-source-screen",
    sql: `ALTER TABLE design_frame_captures ADD COLUMN IF NOT EXISTS source_screen_id TEXT`,
  },
  {
    version: 67,
    name: "design-frame-element-edits",
    sql: `CREATE TABLE IF NOT EXISTS design_frame_element_edits (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL REFERENCES designs(id) ON DELETE CASCADE,
      frame_id TEXT NOT NULL,
      target TEXT NOT NULL,
      edited_by TEXT NOT NULL,
      edited_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS design_frame_element_edits_frame_idx ON design_frame_element_edits (frame_id, edited_at)`,
  },
];

export const designVisualEditPendingBigintRevisionMigration =
  designMigrations.find((migration) => migration.version === 36)!;
export const designLiveCollaborationOptInMigration = designMigrations.find(
  (migration) => migration.version === 37,
)!;
export const designBoardReplayScreenshotsMigration = designMigrations.find(
  (migration) => migration.version === 38,
)!;
const reviewAgentRequestsMigration = designMigrations.find(
  (migration) => migration.name === "design-review-agent-requests",
);
if (!reviewAgentRequestsMigration) {
  throw new Error("The design-review-agent-requests migration is not defined");
}
/** The request table's SQL, exported so specs build the same table and index. */
export const designReviewAgentRequestsMigration = reviewAgentRequestsMigration;
export const runDesignMigrations = runMigrations(designMigrations, {
  table: "design_migrations",
});

/**
 * The migration list above is the authoritative source for tables, indexes,
 * and data transforms. `ensureAdditiveColumns` runs after it as a
 * belt-and-braces safety net for the same failure mode fixed in the
 * analytics template: a column added to schema.ts without a matching
 * hand-written ALTER migration, which silently 500s every query touching a
 * pre-existing production table. It only ever adds missing columns — never
 * drops, renames, or retypes anything — and any failure here is logged and
 * swallowed so it can never fail boot.
 */
/**
 * Best-effort unique indexes guarding cross-request insert races. Two
 * concurrent calls can each see "no existing design_files row" from their
 * own snapshot. The filename index protects localhost placement; the
 * operation-source index protects retryable browser imports.
 *
 * This intentionally does NOT live in `runDesignMigrations` above:
 * `CREATE UNIQUE INDEX` fails outright against any database that already
 * contains a duplicate (design_id, filename) pair — e.g. from this exact race
 * having already fired before this fix shipped — and `runMigrations` has no
 * way to tolerate that failure class (only lock-timeout / duplicate-column /
 * permission errors are swallowed there). A failed migration entry blocks
 * every later entry in the list forever: it crashes the process outright in
 * local dev, and on serverless it silently stops applying anything past it on
 * every cold start. So this runs as its own best-effort step instead. When
 * legacy duplicates block the filename index, the later file of each pair
 * gets the next free name and the index is created after all. A boot repairs
 * a bounded number of designs; if more remain, or the index still fails, it
 * is skipped with a warning and the next boot carries on.
 * `add-localhost-screens.ts`'s insert path tolerates either outcome — it
 * catches a real unique-violation from this index and falls back to updating
 * the row that won the race, and is a no-op/no-crash path when the index
 * isn't present yet.
 */
async function ensureDesignFilesUniqueIndex(): Promise<void> {
  const createFilenameIndex = () =>
    getDbExec().execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS design_files_design_filename_unique_idx ON design_files (design_id, filename)`,
    );
  try {
    await createFilenameIndex();
  } catch (err) {
    let repaired = false;
    try {
      // Only duplicates are worth a repair. Another failure, such as a
      // missing permission, would just scan the table on every cold start.
      const repair = isUniqueViolation(err)
        ? await renameLaterDuplicateDesignFilenames()
        : undefined;
      if (repair?.remaining) {
        console.info(
          `[db] gave ${repair.renamed} design file(s) that shared a filename ` +
            "with an older file in the same design the next free name; more " +
            "designs share names and are repaired on the next boot",
        );
      } else if (repair && repair.renamed > 0) {
        await createFilenameIndex();
        repaired = true;
        console.info(
          `[db] gave ${repair.renamed} design file(s) that shared a filename with an ` +
            "older file in the same design the next free name, then created " +
            "design_files_design_filename_unique_idx",
        );
      }
    } catch (repairErr) {
      console.warn(
        "[db] renaming duplicate design filenames failed:",
        repairErr instanceof Error ? repairErr.message : repairErr,
      );
    }
    if (!repaired) {
      console.warn(
        "[db] design_files_design_filename_unique_idx not created — likely " +
          "pre-existing duplicate (design_id, filename) rows from the " +
          "add-localhost-screens race predating this fix. New concurrent " +
          "inserts remain best-effort until the duplicates are cleaned up:",
        err instanceof Error ? err.message : err,
      );
    }
  }
  try {
    await getDbExec().execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS design_files_design_operation_source_unique_idx ON design_files (design_id, content_operation_source) WHERE content_operation_source LIKE 'fig-import:%'`,
    );
  } catch (err) {
    console.warn(
      "[db] design_files_design_operation_source_unique_idx not created — " +
        "pre-existing duplicate operation sources may require cleanup before " +
        "concurrent browser-import retries are fully serialized:",
      err instanceof Error ? err.message : err,
    );
  }
}

export default async (nitroApp: any): Promise<void> => {
  await runDesignMigrations(nitroApp);
  await ensureDesignFilesUniqueIndex();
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
