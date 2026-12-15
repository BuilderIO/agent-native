import {
  deferMigration,
  type MigrationRunResult,
  runMigrations,
} from "@agent-native/core/db";
import {
  searchIndexMigration,
  semanticSearchMigration,
  semanticVectorStoreMigration,
} from "@agent-native/core/search";

import { documentSearchIndex } from "../db/index.js";
import { copyChangedDocumentComments } from "../lib/document-comment-copy.js";
import { prepareDocumentCommentMirror } from "../lib/document-comment-mirror.js";
import { scheduleStartupMaintenance } from "../lib/startup-maintenance.js";

/**
 * The current time in the shape Content writes it, `new Date().toISOString()`
 * (2026-11-11T21:52:00.123Z). Every text time column defaults to this. Postgres
 * renders CURRENT_TIMESTAMP as text like 2026-11-11 21:52:00.123456+00, which
 * sorts before every ISO time from the same day, so a row the database stamped
 * itself would fall out of "recently edited" order.
 */
export const CONTENT_ISO_NOW_SQL = `to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

/** Columns whose default was CURRENT_TIMESTAMP before v138. */
const DATABASE_STAMPED_TIMES: Record<string, readonly string[]> = {
  documents: ["created_at", "updated_at"],
  document_sync_links: ["created_at", "updated_at"],
  document_versions: ["created_at"],
  document_comments: ["created_at", "updated_at"],
  document_shares: ["created_at"],
  document_property_definitions: ["created_at", "updated_at"],
  document_property_values: ["created_at", "updated_at"],
  content_databases: ["created_at", "updated_at"],
  content_database_items: ["created_at", "updated_at"],
  content_database_sources: ["created_at", "updated_at"],
  content_database_source_fields: ["created_at", "updated_at"],
  content_database_source_rows: ["created_at", "updated_at"],
  content_database_source_change_sets: ["created_at", "updated_at"],
  content_database_source_change_reviews: ["created_at"],
  content_database_source_executions: ["created_at", "updated_at"],
  document_block_field_contents: ["created_at", "updated_at"],
  builder_doc_sidecars: ["created_at", "updated_at"],
  content_database_body_hydration_queue: ["created_at", "updated_at"],
  document_preview_drafts: ["created_at", "updated_at"],
  content_database_source_execution_claims: ["created_at"],
  content_spaces: ["created_at", "updated_at"],
  content_space_catalog_items: ["created_at", "updated_at"],
  content_database_item_key_claims: ["created_at", "updated_at"],
  content_database_migration_receipts: ["created_at", "updated_at"],
  document_block_fields: ["created_at", "updated_at"],
  document_blocks: ["created_at", "updated_at"],
  content_database_row_mutation_receipts: ["created_at", "updated_at"],
  document_edit_receipts: ["created_at"],
  content_database_setup_receipts: ["created_at"],
  comment_ai_requests: ["created_at", "updated_at"],
  content_trash_purge_plans: ["created_at", "updated_at"],
  content_trash_purge_plan_items: ["created_at"],
  content_trash_purge_operations: ["created_at", "updated_at"],
  document_preview_draft_settlements: ["updated_at"],
  document_browser_save_attempts: ["created_at"],
  document_body_intents: ["created_at"],
  comment_ai_attempts: ["created_at", "updated_at"],
  document_comment_reactions: ["created_at"],
  content_private_icon_references: ["created_at"],
  document_imports: ["created_at"],
  content_database_builder_blob_cleanup: ["created_at"],
  document_body_steps: ["created_at"],
  content_webhooks: ["created_at", "updated_at"],
  content_webhook_deliveries: ["created_at", "updated_at"],
  content_private_media_references: ["created_at"],
};

/** A time Postgres wrote as text: date, space, time, optional fraction, offset. */
const POSTGRES_TIME_TEXT = `'^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?[+-][0-9]{2}(:?[0-9]{2})?$'`;

/**
 * Switches each column's default to CONTENT_ISO_NOW_SQL and rewrites values
 * the old default wrote in the same shape, one scan per table. A value that
 * already matches the app's shape, or any other text, is left alone.
 */
export function isoTimeDefaultsSql(
  columnsByTable: Record<string, readonly string[]>,
): string {
  const toIso = (column: string) =>
    `to_char(${column}::timestamptz AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
  // raw-sql-ok: migration DDL; table and column names come from the constant list above, never from input.
  return Object.entries(columnsByTable)
    .flatMap(([table, columns]) => [
      `ALTER TABLE ${table} ${columns
        .map(
          (column) =>
            `ALTER COLUMN ${column} SET DEFAULT ${CONTENT_ISO_NOW_SQL}`,
        )
        .join(", ")}`,
      `UPDATE ${table} SET ${columns
        .map(
          (column) =>
            `${column} = CASE WHEN ${column} ~ ${POSTGRES_TIME_TEXT} THEN ${toIso(column)} ELSE ${column} END`,
        )
        .join(", ")} WHERE ${columns
        .map((column) => `${column} ~ ${POSTGRES_TIME_TEXT}`)
        .join(" OR ")}`,
    ])
    .join(";\n");
}

// Convention: every new migration below MUST set a unique `name:` slug (see
// packages/core/src/db/migrations.ts for the full rationale). Version numbers
// alone are not a safe identity across parallel branches that each extend
// this list independently — see the analytics db.ts v75-v83 incident this
// convention was introduced to prevent.
const contentMigrations = [
  {
    version: 1,
    sql: `CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      parent_id TEXT,
      title TEXT NOT NULL DEFAULT 'Untitled',
      content TEXT NOT NULL DEFAULT '',
      icon TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      hide_from_search INTEGER NOT NULL DEFAULT 0,
      source_mode TEXT,
      source_kind TEXT,
      source_path TEXT,
      source_root_path TEXT,
      source_updated_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 2,
    sql: `CREATE TABLE IF NOT EXISTS document_sync_links (
      document_id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      provider TEXT NOT NULL DEFAULT 'notion',
      remote_page_id TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'linked',
      last_synced_at TEXT,
      last_pulled_remote_updated_at TEXT,
      last_pushed_local_updated_at TEXT,
      last_known_remote_updated_at TEXT,
      last_synced_content_hash TEXT,
      last_error TEXT,
      warnings_json TEXT,
      has_conflict INTEGER NOT NULL DEFAULT 0,
      sync_comments INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 3,
    sql: `CREATE TABLE IF NOT EXISTS document_versions (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      document_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 4,
    sql: `CREATE TABLE IF NOT EXISTS document_comments (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      document_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      parent_id TEXT,
      content TEXT NOT NULL,
      quoted_text TEXT,
      author_email TEXT NOT NULL,
      author_name TEXT,
      resolved INTEGER NOT NULL DEFAULT 0,
      notion_comment_id TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 5,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost'`,
  },
  {
    version: 6,
    sql: `ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost'`,
  },
  {
    version: 7,
    sql: `ALTER TABLE document_sync_links ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost'`,
  },
  {
    version: 8,
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost'`,
  },
  {
    version: 9,
    // guard:allow-localhost-fallback — one-time migration backfilling the dev-mode owner on legacy rows that pre-date ownableColumns; runs once at boot, not per-request
    sql: `UPDATE documents SET owner_email = 'local@localhost' WHERE owner_email IS NULL OR owner_email = ''`,
  },
  {
    version: 10,
    // guard:allow-localhost-fallback — one-time migration backfilling legacy null owner_email values for dev-mode upgrade path
    sql: `UPDATE document_versions SET owner_email = 'local@localhost' WHERE owner_email IS NULL OR owner_email = ''`,
  },
  {
    version: 11,
    // guard:allow-localhost-fallback — one-time migration backfilling legacy null owner_email values for dev-mode upgrade path
    sql: `UPDATE document_sync_links SET owner_email = 'local@localhost' WHERE owner_email IS NULL OR owner_email = ''`,
  },
  {
    version: 12,
    // guard:allow-localhost-fallback — one-time migration backfilling legacy null owner_email values for dev-mode upgrade path
    sql: `UPDATE document_comments SET owner_email = 'local@localhost' WHERE owner_email IS NULL OR owner_email = ''`,
  },
  {
    version: 13,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS org_id TEXT`,
  },
  {
    version: 14,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'private'`,
  },
  {
    version: 15,
    sql: `CREATE TABLE IF NOT EXISTS document_shares (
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
    version: 16,
    sql: `ALTER TABLE document_sync_links ADD COLUMN IF NOT EXISTS sync_comments INTEGER NOT NULL DEFAULT 0`,
  },
  {
    version: 17,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS hide_from_search INTEGER NOT NULL DEFAULT 0`,
  },
  {
    version: 18,
    sql: `ALTER TABLE document_sync_links ADD COLUMN IF NOT EXISTS last_synced_content_hash TEXT`,
  },
  {
    version: 19,
    sql: `CREATE TABLE IF NOT EXISTS document_property_definitions (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      database_id TEXT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'always_show',
      options_json TEXT NOT NULL DEFAULT '{}',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 20,
    sql: `CREATE TABLE IF NOT EXISTS document_property_values (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      document_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      value_json TEXT NOT NULL DEFAULT 'null',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 21,
    sql: `ALTER TABLE document_property_definitions ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'always_show'`,
  },
  {
    version: 22,
    sql: `ALTER TABLE document_property_definitions ADD COLUMN IF NOT EXISTS database_id TEXT`,
  },
  {
    version: 23,
    sql: `CREATE TABLE IF NOT EXISTS content_databases (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      document_id TEXT NOT NULL,
      owner_document_id TEXT,
      owner_block_id TEXT,
      title TEXT NOT NULL DEFAULT 'Untitled database',
      view_config_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 24,
    sql: `CREATE TABLE IF NOT EXISTS content_database_items (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      database_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 25,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS view_config_json TEXT NOT NULL DEFAULT '{}'`,
  },
  {
    version: 26,
    sql: `ALTER TABLE document_sync_links ADD COLUMN IF NOT EXISTS last_synced_content_hash TEXT`,
  },
  {
    version: 27,
    sql: `CREATE INDEX IF NOT EXISTS documents_owner_org_updated_idx ON documents (owner_email, org_id, updated_at);
        CREATE INDEX IF NOT EXISTS documents_parent_idx ON documents (parent_id);
        CREATE INDEX IF NOT EXISTS document_shares_resource_idx ON document_shares (resource_id, principal_type, principal_id)`,
  },
  {
    version: 28,
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS anchor_prefix TEXT`,
  },
  {
    version: 29,
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS anchor_suffix TEXT`,
  },
  {
    version: 30,
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS anchor_start_offset INTEGER`,
  },
  {
    version: 31,
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS mentions_json TEXT`,
  },
  {
    version: 32,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_mode TEXT`,
  },
  {
    version: 33,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_kind TEXT`,
  },
  {
    version: 34,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_path TEXT`,
  },
  {
    version: 35,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_root_path TEXT`,
  },
  {
    version: 36,
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_updated_at TEXT`,
  },
  {
    version: 37,
    sql: `CREATE TABLE IF NOT EXISTS content_database_sources (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      database_id TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_table TEXT NOT NULL,
      sync_state TEXT NOT NULL DEFAULT 'linked',
      freshness TEXT NOT NULL DEFAULT 'unknown',
      capabilities_json TEXT NOT NULL DEFAULT '{}',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      last_refreshed_at TEXT,
      last_source_updated_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 38,
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_fields (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      source_id TEXT NOT NULL,
      property_id TEXT,
      local_field_key TEXT NOT NULL,
      source_field_key TEXT NOT NULL,
      source_field_label TEXT NOT NULL,
      source_field_type TEXT NOT NULL,
      mapping_type TEXT NOT NULL DEFAULT 'property',
      write_owner TEXT NOT NULL DEFAULT 'local',
      read_only INTEGER NOT NULL DEFAULT 0,
      provenance TEXT NOT NULL DEFAULT 'local',
      freshness TEXT NOT NULL DEFAULT 'unknown',
      last_synced_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 39,
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_rows (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      source_id TEXT NOT NULL,
      database_item_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      source_row_id TEXT NOT NULL,
      source_qualified_id TEXT NOT NULL,
      source_display_key TEXT NOT NULL,
      source_values_json TEXT NOT NULL DEFAULT '{}',
      provenance TEXT NOT NULL DEFAULT 'source',
      sync_state TEXT NOT NULL DEFAULT 'linked',
      freshness TEXT NOT NULL DEFAULT 'unknown',
      last_synced_at TEXT,
      last_source_updated_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 40,
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_change_sets (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      source_id TEXT NOT NULL,
      database_item_id TEXT,
      document_id TEXT,
      kind TEXT NOT NULL DEFAULT 'field_update',
      direction TEXT NOT NULL DEFAULT 'incoming',
      state TEXT NOT NULL DEFAULT 'proposed',
      push_mode TEXT,
      local_only INTEGER NOT NULL DEFAULT 1,
      summary TEXT NOT NULL,
      field_changes_json TEXT NOT NULL DEFAULT '[]',
      body_change_json TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 41,
    sql: `ALTER TABLE content_database_source_change_sets ADD COLUMN IF NOT EXISTS direction TEXT NOT NULL DEFAULT 'incoming'`,
  },
  {
    version: 42,
    sql: `ALTER TABLE content_database_source_change_sets ADD COLUMN IF NOT EXISTS push_mode TEXT`,
  },
  {
    version: 43,
    sql: `ALTER TABLE content_database_source_change_sets ADD COLUMN IF NOT EXISTS local_only INTEGER NOT NULL DEFAULT 1`,
  },
  {
    version: 44,
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_change_reviews (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      source_id TEXT NOT NULL,
      change_set_id TEXT NOT NULL,
      reviewer_email TEXT NOT NULL,
      decision TEXT NOT NULL,
      state_from TEXT NOT NULL,
      state_to TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 45,
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_executions (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      source_id TEXT NOT NULL,
      change_set_id TEXT NOT NULL,
      adapter TEXT NOT NULL,
      push_mode TEXT NOT NULL,
      state TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 46,
    sql: `ALTER TABLE content_database_source_rows ADD COLUMN IF NOT EXISTS source_values_json TEXT NOT NULL DEFAULT '{}'`,
  },
  {
    version: 47,
    sql: `CREATE INDEX IF NOT EXISTS content_database_sources_database_idx ON content_database_sources (database_id);
        CREATE INDEX IF NOT EXISTS content_database_sources_owner_idx ON content_database_sources (owner_email);
        CREATE INDEX IF NOT EXISTS content_database_source_fields_source_idx ON content_database_source_fields (source_id);
        CREATE INDEX IF NOT EXISTS content_database_source_fields_property_idx ON content_database_source_fields (property_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_source_idx ON content_database_source_rows (source_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_item_idx ON content_database_source_rows (database_item_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_document_idx ON content_database_source_rows (document_id);
        CREATE INDEX IF NOT EXISTS content_database_source_change_sets_source_idx ON content_database_source_change_sets (source_id);
        CREATE INDEX IF NOT EXISTS content_database_source_change_sets_item_idx ON content_database_source_change_sets (database_item_id);
        CREATE INDEX IF NOT EXISTS content_database_source_change_reviews_source_idx ON content_database_source_change_reviews (source_id);
        CREATE INDEX IF NOT EXISTS content_database_source_change_reviews_change_set_idx ON content_database_source_change_reviews (change_set_id);
        CREATE INDEX IF NOT EXISTS content_database_source_executions_source_idx ON content_database_source_executions (source_id);
        CREATE INDEX IF NOT EXISTS content_database_source_executions_change_set_idx ON content_database_source_executions (change_set_id);
        CREATE INDEX IF NOT EXISTS content_database_source_executions_idempotency_idx ON content_database_source_executions (idempotency_key)`,
  },
  {
    version: 48,
    sql: `CREATE TABLE IF NOT EXISTS document_block_field_contents (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      document_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 49,
    sql: `CREATE INDEX IF NOT EXISTS document_block_field_contents_document_idx ON document_block_field_contents (document_id);
        CREATE UNIQUE INDEX IF NOT EXISTS document_block_field_contents_doc_prop_idx ON document_block_field_contents (document_id, property_id)`,
  },
  // v50-v52: DB-enforced single-primary Blocks invariant. `primary_blocks_property_id`
  // is the one source of truth for which property backs `documents.content`;
  // `blocks_seeded` records that a database was seeded once, so an intentionally
  // deleted primary is never silently recreated. Both are additive and safe on
  // existing data.
  {
    version: 50,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS primary_blocks_property_id TEXT`,
  },
  {
    version: 51,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS blocks_seeded INTEGER NOT NULL DEFAULT 0`,
  },
  {
    version: 52,
    sql: `UPDATE content_databases
        SET primary_blocks_property_id = (
              SELECT d.id FROM document_property_definitions d
              WHERE d.database_id = content_databases.id
                AND d.type = 'blocks'
                AND d.options_json LIKE '%"primary":true%'
              LIMIT 1
            ),
            blocks_seeded = 1
        WHERE primary_blocks_property_id IS NULL
          AND EXISTS (
              SELECT 1 FROM document_property_definitions d
              WHERE d.database_id = content_databases.id
                AND d.type = 'blocks'
                AND d.options_json LIKE '%"primary":true%'
            )`,
  },
  {
    version: 53,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS owner_document_id TEXT`,
  },
  {
    version: 54,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS owner_block_id TEXT`,
  },
  {
    version: 55,
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS deleted_at TEXT`,
  },
  {
    version: 56,
    sql: `CREATE TABLE IF NOT EXISTS builder_doc_sidecars (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      document_id TEXT NOT NULL,
      path TEXT NOT NULL,
      content TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 57,
    sql: `CREATE INDEX IF NOT EXISTS builder_doc_sidecars_document_idx ON builder_doc_sidecars (document_id);
        CREATE UNIQUE INDEX IF NOT EXISTS builder_doc_sidecars_doc_path_idx ON builder_doc_sidecars (document_id, path)`,
  },
  {
    version: 58,
    sql: `ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_status TEXT NOT NULL DEFAULT 'hydrated';
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_attempted_at TEXT;
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_error TEXT;
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_version TEXT`,
  },
  {
    version: 59,
    sql: `CREATE TABLE IF NOT EXISTS content_database_body_hydration_queue (
      id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      source_id TEXT NOT NULL,
      database_item_id TEXT NOT NULL,
      document_id TEXT NOT NULL,
      source_row_id TEXT NOT NULL,
      source_table TEXT NOT NULL,
      source_entry_json TEXT NOT NULL DEFAULT '{}',
      priority INTEGER NOT NULL DEFAULT 10,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_attempted_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
  },
  {
    version: 60,
    sql: `CREATE INDEX IF NOT EXISTS content_database_body_hydration_queue_source_idx ON content_database_body_hydration_queue (source_id, priority, created_at);
        CREATE UNIQUE INDEX IF NOT EXISTS content_database_body_hydration_queue_item_idx ON content_database_body_hydration_queue (database_item_id);
        CREATE INDEX IF NOT EXISTS content_database_items_body_hydration_idx ON content_database_items (database_id, body_hydration_status)`,
  },
  {
    version: 61,
    name: "document-sync-links-claim-column",
    sql: `ALTER TABLE document_sync_links ADD COLUMN IF NOT EXISTS sync_claimed_at TEXT`,
  },
  {
    version: 62,
    name: "document-comments-notion-discussion-id-column",
    sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS notion_discussion_id TEXT`,
  },
  {
    version: 63,
    name: "builder-source-refresh-hot-path-indexes",
    sql: `CREATE INDEX IF NOT EXISTS content_database_items_database_position_idx ON content_database_items (database_id, position);
        CREATE INDEX IF NOT EXISTS content_database_items_document_idx ON content_database_items (document_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_source_created_idx ON content_database_source_rows (source_id, created_at);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_source_document_idx ON content_database_source_rows (source_id, document_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_source_item_idx ON content_database_source_rows (source_id, database_item_id);
        CREATE INDEX IF NOT EXISTS content_database_source_rows_source_row_idx ON content_database_source_rows (source_id, source_row_id);
        CREATE INDEX IF NOT EXISTS content_database_source_fields_source_key_idx ON content_database_source_fields (source_id, source_field_key);
        CREATE INDEX IF NOT EXISTS content_database_source_fields_source_property_idx ON content_database_source_fields (source_id, property_id);
        CREATE INDEX IF NOT EXISTS content_database_body_hydration_queue_source_document_idx ON content_database_body_hydration_queue (source_id, document_id, priority, created_at)`,
  },
  {
    version: 64,
    name: "document-property-value-hot-path-indexes",
    sql: `CREATE INDEX IF NOT EXISTS document_property_values_document_property_idx ON document_property_values (document_id, property_id);
        CREATE INDEX IF NOT EXISTS document_property_values_property_document_idx ON document_property_values (property_id, document_id)`,
  },
  {
    version: 65,
    name: "content-owned-descriptions",
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
        ALTER TABLE document_property_definitions ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`,
  },
  {
    version: 66,
    name: "document-preview-drafts-private-cas",
    sql: `CREATE TABLE IF NOT EXISTS document_preview_drafts (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT NOT NULL DEFAULT '',
        document_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        base_document_updated_at TEXT,
        loaded_content_was_empty INTEGER NOT NULL DEFAULT 0,
        deferred_reason TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS document_preview_drafts_owner_org_document_unique ON document_preview_drafts (owner_email, org_id, document_id);
      CREATE INDEX IF NOT EXISTS document_preview_drafts_owner_org_document_idx ON document_preview_drafts (owner_email, org_id, document_id)`,
  },
  {
    version: 67,
    name: "builder-source-execution-attempt-token",
    sql: `ALTER TABLE content_database_source_executions ADD COLUMN IF NOT EXISTS attempt_token TEXT`,
  },
  {
    version: 68,
    name: "builder-source-execution-claims",
    sql: `CREATE TABLE IF NOT EXISTS content_database_source_execution_claims (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        source_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        execution_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_source_execution_claims_source_key_unique
        ON content_database_source_execution_claims (source_id, idempotency_key)`,
  },
  {
    version: 69,
    name: "builder-source-execution-claims-owner-scope",
    sql: `ALTER TABLE content_database_source_execution_claims ADD COLUMN IF NOT EXISTS owner_email TEXT NOT NULL DEFAULT 'local@localhost';
      UPDATE content_database_source_execution_claims
        SET owner_email = COALESCE(
          (SELECT owner_email FROM content_database_source_executions
            WHERE content_database_source_executions.id = content_database_source_execution_claims.execution_id),
          owner_email
        )`,
  },
  {
    version: 70,
    name: "content-spaces-table",
    sql: `CREATE TABLE IF NOT EXISTS content_spaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        files_database_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        archived_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
  },
  {
    version: 71,
    name: "content-space-catalog-items-table",
    sql: `CREATE TABLE IF NOT EXISTS content_space_catalog_items (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        catalog_database_id TEXT NOT NULL,
        database_item_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        space_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
  },
  {
    version: 72,
    name: "content-space-columns",
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS space_id TEXT;
        ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS space_id TEXT;
        ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS system_role TEXT`,
  },
  {
    version: 73,
    name: "content-space-hot-path-indexes",
    sql: `CREATE UNIQUE INDEX IF NOT EXISTS content_spaces_files_database_unique ON content_spaces (files_database_id);
        CREATE INDEX IF NOT EXISTS content_spaces_owner_org_idx ON content_spaces (owner_email, org_id);
        CREATE INDEX IF NOT EXISTS content_spaces_org_idx ON content_spaces (org_id);
        CREATE UNIQUE INDEX IF NOT EXISTS content_space_catalog_items_catalog_space_unique ON content_space_catalog_items (catalog_database_id, space_id);
        CREATE UNIQUE INDEX IF NOT EXISTS content_space_catalog_items_catalog_item_unique ON content_space_catalog_items (catalog_database_id, database_item_id);
        CREATE INDEX IF NOT EXISTS content_space_catalog_items_owner_catalog_idx ON content_space_catalog_items (owner_email, catalog_database_id);
        CREATE INDEX IF NOT EXISTS content_space_catalog_items_space_idx ON content_space_catalog_items (space_id);
        CREATE INDEX IF NOT EXISTS documents_space_idx ON documents (space_id);
        CREATE INDEX IF NOT EXISTS content_databases_space_idx ON content_databases (space_id);
        CREATE UNIQUE INDEX IF NOT EXISTS content_databases_space_system_role_unique ON content_databases (space_id, system_role)`,
  },
  {
    version: 74,
    name: "content-database-items-canonical-membership",
    sql: `DROP INDEX IF EXISTS content_space_catalog_items_catalog_item_unique;
        DROP INDEX IF EXISTS content_database_body_hydration_queue_item_idx;
        UPDATE content_space_catalog_items
        SET database_item_id = (
          SELECT MIN(canonical.id)
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_space_catalog_items.database_item_id
        )
        WHERE EXISTS (
          SELECT 1
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_space_catalog_items.database_item_id
            AND canonical.id < original.id
        );
        UPDATE content_database_body_hydration_queue
        SET database_item_id = (
          SELECT MIN(canonical.id)
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_body_hydration_queue.database_item_id
        )
        WHERE EXISTS (
          SELECT 1
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_body_hydration_queue.database_item_id
            AND canonical.id < original.id
        );
        UPDATE content_database_source_rows
        SET database_item_id = (
          SELECT MIN(canonical.id)
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_source_rows.database_item_id
        )
        WHERE EXISTS (
          SELECT 1
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_source_rows.database_item_id
            AND canonical.id < original.id
        );
        UPDATE content_database_source_change_sets
        SET database_item_id = (
          SELECT MIN(canonical.id)
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_source_change_sets.database_item_id
        )
        WHERE EXISTS (
          SELECT 1
          FROM content_database_items original
          INNER JOIN content_database_items canonical
            ON canonical.database_id = original.database_id
           AND canonical.document_id = original.document_id
          WHERE original.id = content_database_source_change_sets.database_item_id
            AND canonical.id < original.id
        );
        DELETE FROM content_space_catalog_items
        WHERE id NOT IN (
          SELECT MIN(id)
          FROM content_space_catalog_items
          GROUP BY catalog_database_id, database_item_id
        );
        DELETE FROM content_database_body_hydration_queue
        WHERE id NOT IN (
          SELECT MIN(id)
          FROM content_database_body_hydration_queue
          GROUP BY database_item_id
        );
        CREATE UNIQUE INDEX IF NOT EXISTS content_space_catalog_items_catalog_item_unique
          ON content_space_catalog_items (catalog_database_id, database_item_id);
        CREATE UNIQUE INDEX IF NOT EXISTS content_database_body_hydration_queue_item_idx
          ON content_database_body_hydration_queue (database_item_id);
        DELETE FROM content_database_items
        WHERE id NOT IN (
          SELECT MIN(id)
          FROM content_database_items
          GROUP BY database_id, document_id
        );
        CREATE UNIQUE INDEX IF NOT EXISTS content_database_items_database_document_unique
          ON content_database_items (database_id, document_id)`,
  },
  {
    version: 75,
    name: "content-files-system-properties",
    sql: `ALTER TABLE document_property_definitions ADD COLUMN IF NOT EXISTS system_role TEXT;
        ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS files_system_properties_seeded INTEGER NOT NULL DEFAULT 0;
        CREATE UNIQUE INDEX IF NOT EXISTS document_property_definitions_database_system_role_unique
          ON document_property_definitions (database_id, system_role)`,
  },
  {
    version: 76,
    name: "document-trash-lifecycle",
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS trashed_at TEXT;
        ALTER TABLE documents ADD COLUMN IF NOT EXISTS trash_root_id TEXT;
        CREATE INDEX IF NOT EXISTS documents_trash_idx ON documents (owner_email, trashed_at, trash_root_id)`,
  },
  {
    version: 77,
    name: "backfill-database-trash-roots",
    // guard:allow-unscoped — boot migration claims only archived database trees that predate document Trash metadata.
    sql: `WITH RECURSIVE legacy_database_trash(document_id, root_id, deleted_at) AS (
          SELECT documents.id, documents.id, MIN(content_databases.deleted_at)
          FROM documents
          INNER JOIN content_databases
            ON content_databases.document_id = documents.id
          WHERE documents.trashed_at IS NULL
            AND content_databases.deleted_at IS NOT NULL
          GROUP BY documents.id
          UNION
          SELECT child.id, legacy_database_trash.root_id, legacy_database_trash.deleted_at
          FROM documents child
          INNER JOIN legacy_database_trash
            ON child.parent_id = legacy_database_trash.document_id
          WHERE child.trashed_at IS NULL
            AND NOT EXISTS (
              SELECT 1
              FROM content_databases child_database
              WHERE child_database.document_id = child.id
                AND child_database.deleted_at IS NOT NULL
            )
        )
        UPDATE documents
        SET trashed_at = (
          SELECT legacy_database_trash.deleted_at
          FROM legacy_database_trash
          WHERE legacy_database_trash.document_id = documents.id
          LIMIT 1
        ),
        trash_root_id = (
          SELECT legacy_database_trash.root_id
          FROM legacy_database_trash
          WHERE legacy_database_trash.document_id = documents.id
          LIMIT 1
        )
        WHERE documents.trashed_at IS NULL
          AND EXISTS (
            SELECT 1
            FROM legacy_database_trash
            WHERE legacy_database_trash.document_id = documents.id
          )`,
  },
  {
    version: 78,
    name: "content-database-item-stable-key-claims",
    sql: `CREATE TABLE IF NOT EXISTS content_database_item_key_claims (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        org_id TEXT,
        database_id TEXT NOT NULL,
        property_id TEXT NOT NULL,
        key_value_json TEXT NOT NULL,
        item_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_item_key_claims_database_property_value_unique ON content_database_item_key_claims (database_id, property_id, key_value_json);
      CREATE INDEX IF NOT EXISTS content_database_item_key_claims_item_idx ON content_database_item_key_claims (item_id);
      CREATE INDEX IF NOT EXISTS content_database_item_key_claims_document_idx ON content_database_item_key_claims (document_id)`,
  },
  {
    version: 79,
    name: "content-database-item-stable-key-single-active-claim",
    sql: `CREATE UNIQUE INDEX IF NOT EXISTS content_database_item_key_claims_database_property_document_unique ON content_database_item_key_claims (database_id, property_id, document_id)`,
  },
  {
    version: 80,
    name: "content-database-migration-receipts",
    sql: `CREATE TABLE IF NOT EXISTS content_database_migration_receipts (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        org_id TEXT,
        database_id TEXT NOT NULL,
        database_document_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        plan_hash TEXT NOT NULL,
        state TEXT NOT NULL,
        pre_digest TEXT NOT NULL,
        post_digest TEXT NOT NULL,
        rollback_json TEXT NOT NULL DEFAULT '{}',
        result_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_migration_receipts_database_key_unique
        ON content_database_migration_receipts (database_id, idempotency_key);
      CREATE INDEX IF NOT EXISTS content_database_migration_receipts_owner_database_idx
        ON content_database_migration_receipts (owner_email, database_id)`,
  },
  {
    version: 81,
    name: "content-block-field-identities",
    sql: `CREATE TABLE IF NOT EXISTS document_block_fields (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        document_id TEXT NOT NULL,
        property_id TEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 0,
        content_hash TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS document_block_fields_document_property_unique
        ON document_block_fields (document_id, property_id);
      CREATE INDEX IF NOT EXISTS document_block_fields_owner_document_idx
        ON document_block_fields (owner_email, document_id)`,
  },
  {
    version: 82,
    name: "content-block-identities-and-tombstones",
    sql: `CREATE TABLE IF NOT EXISTS document_blocks (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        field_id TEXT NOT NULL,
        parent_id TEXT,
        kind TEXT NOT NULL,
        position INTEGER NOT NULL,
        sort_index INTEGER NOT NULL,
        addressable INTEGER NOT NULL DEFAULT 1,
        content_hash TEXT NOT NULL,
        markdown TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT 'live',
        deleted_at_revision INTEGER,
        recovered_at_revision INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS document_blocks_field_state_sort_idx
        ON document_blocks (field_id, state, sort_index);
      CREATE INDEX IF NOT EXISTS document_blocks_parent_idx
        ON document_blocks (parent_id)`,
  },
  {
    version: 83,
    name: "content-block-addressable-postgres-boolean",
    sql: {
      postgres: `ALTER TABLE document_blocks ALTER COLUMN addressable DROP DEFAULT;
        ALTER TABLE document_blocks ALTER COLUMN addressable TYPE boolean USING addressable::text::boolean;
        ALTER TABLE document_blocks ALTER COLUMN addressable SET DEFAULT true`,
    },
  },
  {
    version: 84,
    name: "content-database-row-mutation-contract",
    sql: `ALTER TABLE content_databases ADD COLUMN IF NOT EXISTS natural_key_property_id TEXT;
      CREATE TABLE IF NOT EXISTS content_database_row_mutation_receipts (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        org_id TEXT,
        space_id TEXT NOT NULL,
        database_id TEXT NOT NULL,
        database_document_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        item_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        payload_digest TEXT NOT NULL,
        schema_revision TEXT NOT NULL,
        pre_row_revision TEXT,
        post_row_revision TEXT NOT NULL,
        result_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_row_mutation_receipts_database_key_unique
        ON content_database_row_mutation_receipts (database_id, idempotency_key);
      CREATE INDEX IF NOT EXISTS content_database_row_mutation_receipts_owner_database_idx
        ON content_database_row_mutation_receipts (owner_email, database_id);
      CREATE INDEX IF NOT EXISTS content_database_row_mutation_receipts_document_idx
        ON content_database_row_mutation_receipts (document_id)`,
  },
  {
    version: 85,
    name: "content-document-version-chat-context",
    sql: `ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS chat_context TEXT`,
  },
  {
    version: 86,
    name: "builder-body-hydration-terminal-evidence",
    sql: `ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_reason TEXT;
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_provider_status TEXT;
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_attempt_count INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE content_database_items ADD COLUMN IF NOT EXISTS body_hydration_retryable INTEGER;
        ALTER TABLE content_database_body_hydration_queue ADD COLUMN IF NOT EXISTS next_attempt_at TEXT`,
  },
  {
    version: 87,
    name: "content-document-body-revision-and-edit-receipts",
    sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS body_revision INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS document_edit_receipts (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        org_id TEXT,
        document_id TEXT NOT NULL,
        caller_scope TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        payload_digest TEXT NOT NULL,
        base_revision INTEGER NOT NULL,
        result_revision INTEGER NOT NULL,
        before_hash TEXT NOT NULL,
        after_hash TEXT NOT NULL,
        ranges_json TEXT NOT NULL DEFAULT '[]',
        actor_json TEXT NOT NULL DEFAULT '{}',
        result_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS document_edit_receipts_document_scope_key_unique
        ON document_edit_receipts (document_id, caller_scope, idempotency_key);
      CREATE INDEX IF NOT EXISTS document_edit_receipts_owner_document_idx
        ON document_edit_receipts (owner_email, document_id)`,
  },
];

const runContentSchemaMigrations = runMigrations(
  [
    ...contentMigrations,
    {
      version: 90,
      name: "content-document-history-grouping",
      sql: `ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS actor_email TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS actor_kind TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS origin TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS group_kind TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS group_id TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS operation TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS checkpoint_kind TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS updated_at TEXT;
      CREATE INDEX IF NOT EXISTS document_versions_owner_document_created_idx
        ON document_versions (owner_email, document_id, created_at, id);
      CREATE INDEX IF NOT EXISTS document_versions_owner_document_group_idx
        ON document_versions (owner_email, document_id, group_id, created_at, id)`,
    },
    {
      version: 88,
      name: "content-comment-submission-attribution",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS submission_source TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS submission_run_id TEXT`,
    },
    {
      version: 89,
      name: "share-tables-notified-at",
      sql: `
        ALTER TABLE IF EXISTS document_shares ADD COLUMN IF NOT EXISTS notified_at TEXT
      `,
    },
    {
      version: 90,
      name: "content-databases-document-idx",
      sql: `CREATE INDEX IF NOT EXISTS content_databases_document_idx ON content_databases (document_id)`,
    },
    {
      version: 91,
      name: "content-database-setup-receipts",
      sql: `CREATE TABLE IF NOT EXISTS content_database_setup_receipts (
        id TEXT PRIMARY KEY,
        actor_email TEXT NOT NULL,
        operation TEXT NOT NULL,
        scope_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        payload_digest TEXT NOT NULL,
        database_id TEXT,
        result_json TEXT,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_setup_receipts_actor_operation_key
        ON content_database_setup_receipts (actor_email, operation, scope_id, idempotency_key)`,
    },
    {
      version: 92,
      name: "content-document-collab-body-revision",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS collab_body_revision INTEGER`,
    },
    {
      version: 93,
      name: "content-comment-ai-requests-and-actor",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS actor_kind TEXT;
      CREATE TABLE IF NOT EXISTS comment_ai_requests (
        id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, requester_email TEXT NOT NULL,
        document_id TEXT NOT NULL, thread_id TEXT NOT NULL, root_comment_id TEXT NOT NULL,
        field_id TEXT NOT NULL, intent TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued',
        thread_digest TEXT NOT NULL, snapshot_json TEXT NOT NULL, base_revision TEXT NOT NULL,
        suggestion_revision TEXT NOT NULL, run_id TEXT, agent_thread_id TEXT,
        result_json TEXT, payload_json TEXT, error TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS comment_ai_requests_document_requester_idx
        ON comment_ai_requests (document_id, requester_email)`,
    },
    {
      version: 94,
      name: "content-comment-ai-active-thread-index",
      sql: `CREATE UNIQUE INDEX IF NOT EXISTS comment_ai_requests_active_thread_idx
        ON comment_ai_requests (document_id, thread_id, requester_email)
        WHERE status IN ('queued', 'running')`,
    },
    {
      version: 95,
      name: "content-trash-attribution-and-query-indexes",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS trashed_by TEXT;
        ALTER TABLE documents ADD COLUMN IF NOT EXISTS trash_origin TEXT;
        ALTER TABLE documents ADD COLUMN IF NOT EXISTS trash_parent_id TEXT;
        CREATE INDEX IF NOT EXISTS documents_trash_order_idx ON documents (trashed_at, id);
        CREATE INDEX IF NOT EXISTS documents_trash_group_idx ON documents (trash_root_id, parent_id)`,
    },
    {
      version: 96,
      name: "content-trash-purge-ledger",
      sql: `CREATE TABLE IF NOT EXISTS content_trash_purge_plans (
        id TEXT PRIMARY KEY, actor_email TEXT NOT NULL, org_id TEXT, mode TEXT NOT NULL,
        space_id TEXT, filters_json TEXT NOT NULL DEFAULT '{}', state TEXT NOT NULL DEFAULT 'ready',
        scope_token_hash TEXT NOT NULL, eligible_count INTEGER NOT NULL DEFAULT 0,
        blocked_count INTEGER NOT NULL DEFAULT 0, expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS content_trash_purge_plans_actor_idx ON content_trash_purge_plans (actor_email);
      CREATE TABLE IF NOT EXISTS content_trash_purge_plan_items (
        id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, unit_id TEXT NOT NULL,
        root_document_id TEXT NOT NULL, document_id TEXT NOT NULL, owner_email TEXT NOT NULL,
        title TEXT NOT NULL, expected_trashed_at TEXT NOT NULL, eligibility TEXT NOT NULL,
        blocker TEXT, outcome TEXT NOT NULL DEFAULT 'pending', outcome_detail TEXT,
        completed_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_trash_purge_plan_items_plan_document_unique ON content_trash_purge_plan_items (plan_id, document_id);
      CREATE INDEX IF NOT EXISTS content_trash_purge_plan_items_plan_unit_idx ON content_trash_purge_plan_items (plan_id, unit_id);
      CREATE TABLE IF NOT EXISTS content_trash_purge_operations (
        id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, actor_email TEXT NOT NULL, org_id TEXT,
        idempotency_key TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued',
        eligible_count INTEGER NOT NULL DEFAULT 0, deleted_count INTEGER NOT NULL DEFAULT 0,
        blocked_count INTEGER NOT NULL DEFAULT 0, conflicted_count INTEGER NOT NULL DEFAULT 0,
        lease_token TEXT, lease_expires_at TEXT, last_error TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_trash_purge_operations_actor_key_unique ON content_trash_purge_operations (actor_email, idempotency_key);
      CREATE UNIQUE INDEX IF NOT EXISTS content_trash_purge_operations_plan_unique ON content_trash_purge_operations (plan_id);
      CREATE INDEX IF NOT EXISTS content_trash_purge_operations_plan_idx ON content_trash_purge_operations (plan_id)`,
    },
    {
      version: 97,
      name: "content-trash-purge-frozen-dependencies",
      sql: `ALTER TABLE content_trash_purge_plan_items ADD COLUMN IF NOT EXISTS expected_parent_id TEXT;
        ALTER TABLE content_trash_purge_plan_items ADD COLUMN IF NOT EXISTS space_id TEXT;
        ALTER TABLE content_trash_purge_plan_items ADD COLUMN IF NOT EXISTS ancestor_unit_ids_json TEXT NOT NULL DEFAULT '[]';
        ALTER TABLE content_trash_purge_plan_items ADD COLUMN IF NOT EXISTS survivor_effect TEXT`,
    },
    {
      version: 98,
      name: "content-trash-purge-scope-fingerprint",
      sql: `ALTER TABLE content_trash_purge_plan_items ADD COLUMN IF NOT EXISTS expected_scope_fingerprint TEXT NOT NULL DEFAULT ''`,
    },
    {
      version: 99,
      name: "content-document-actor-attribution",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS created_by TEXT;
        ALTER TABLE documents ADD COLUMN IF NOT EXISTS updated_by TEXT;
        CREATE INDEX IF NOT EXISTS documents_trash_deleted_at_idx ON documents (trashed_at, id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS documents_trash_created_by_idx ON documents (lower(created_by), trashed_at, id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS documents_trash_updated_by_idx ON documents (lower(updated_by), trashed_at, id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS documents_trash_name_idx ON documents (lower(title), id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS documents_trash_created_at_idx ON documents (created_at, id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS documents_trash_updated_at_idx ON documents (updated_at, id) WHERE trashed_at IS NOT NULL;
        CREATE INDEX IF NOT EXISTS content_databases_trash_deleted_at_idx ON content_databases (deleted_at, document_id, id) WHERE deleted_at IS NOT NULL`,
    },
    {
      version: 100,
      name: "content-files-navigation-indexes",
      sql: `CREATE INDEX IF NOT EXISTS documents_parent_title_id_idx ON documents (parent_id, title, id);
        CREATE INDEX IF NOT EXISTS documents_parent_created_id_idx ON documents (parent_id, created_at, id);
        CREATE INDEX IF NOT EXISTS documents_parent_updated_id_idx ON documents (parent_id, updated_at, id);
        CREATE INDEX IF NOT EXISTS content_database_items_database_position_id_idx ON content_database_items (database_id, position, id)`,
    },
    {
      version: 101,
      name: "content-preview-draft-edit-settlements",
      sql: `ALTER TABLE document_preview_drafts ADD COLUMN IF NOT EXISTS editor_session_id TEXT;
        ALTER TABLE document_preview_drafts ADD COLUMN IF NOT EXISTS edit_generation INTEGER;
        CREATE TABLE IF NOT EXISTS document_preview_draft_settlements (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT NOT NULL DEFAULT '',
          document_id TEXT NOT NULL,
          editor_session_id TEXT NOT NULL,
          settled_generation INTEGER NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX IF NOT EXISTS document_preview_draft_settlements_scope_unique
          ON document_preview_draft_settlements (owner_email, org_id, document_id, editor_session_id);
        CREATE INDEX IF NOT EXISTS document_preview_draft_settlements_document_idx
          ON document_preview_draft_settlements (owner_email, org_id, document_id)`,
    },
    {
      version: 102,
      name: "content-property-icons",
      sql: `ALTER TABLE document_property_definitions ADD COLUMN IF NOT EXISTS icon TEXT`,
    },
    {
      version: 103,
      name: "content-browser-save-attempt-receipts",
      sql: `CREATE TABLE IF NOT EXISTS document_browser_save_attempts (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT NOT NULL DEFAULT '',
          document_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          attempt_id TEXT NOT NULL,
          payload_digest TEXT NOT NULL,
          result_json TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX IF NOT EXISTS document_browser_save_attempts_scope_unique
          ON document_browser_save_attempts (document_id, actor_email, org_id, attempt_id);
        CREATE INDEX IF NOT EXISTS document_browser_save_attempts_owner_document_idx
          ON document_browser_save_attempts (owner_email, document_id)`,
    },
    {
      version: 104,
      name: "content-document-body-intent-order",
      sql: `CREATE TABLE IF NOT EXISTS document_body_intents (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT NOT NULL DEFAULT '',
          document_id TEXT NOT NULL,
          writer_id TEXT NOT NULL,
          operation_id TEXT NOT NULL,
          generation INTEGER,
          authored_base_revision INTEGER NOT NULL,
          committed_revision INTEGER NOT NULL,
          displaced_checkpoint_id TEXT,
          affected_block_indexes_json TEXT NOT NULL DEFAULT '[]',
          canonical_changed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX IF NOT EXISTS document_body_intents_document_writer_operation_unique
          ON document_body_intents (document_id, writer_id, operation_id);
        CREATE INDEX IF NOT EXISTS document_body_intents_owner_document_revision_idx
          ON document_body_intents (owner_email, document_id, committed_revision)`,
    },
    {
      version: 105,
      name: "content-history-body-revision-provenance",
      sql: `ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS body_revision INTEGER;
        CREATE INDEX IF NOT EXISTS document_versions_owner_document_body_revision_idx
          ON document_versions (owner_email, document_id, body_revision)`,
    },
    {
      version: 106,
      name: "content-document-body-intent-candidate-hash",
      sql: `ALTER TABLE document_body_intents ADD COLUMN IF NOT EXISTS candidate_hash TEXT`,
    },
    {
      version: 107,
      name: "content-document-body-intent-metadata-hash",
      sql: `ALTER TABLE document_body_intents ADD COLUMN IF NOT EXISTS metadata_hash TEXT`,
    },
    {
      version: 108,
      name: "content-preview-draft-discarded-generation",
      sql: `ALTER TABLE document_preview_draft_settlements ADD COLUMN IF NOT EXISTS discarded_generation INTEGER`,
    },
    {
      version: 109,
      name: "content-legacy-body-intent-checkpoints-optional",
      sql: `ALTER TABLE document_body_intents ADD COLUMN IF NOT EXISTS before_checkpoint_id TEXT;
        ALTER TABLE document_body_intents ADD COLUMN IF NOT EXISTS candidate_checkpoint_id TEXT;
        ALTER TABLE document_body_intents ALTER COLUMN before_checkpoint_id DROP NOT NULL;
        ALTER TABLE document_body_intents ALTER COLUMN candidate_checkpoint_id DROP NOT NULL`,
    },
    {
      version: 110,
      name: "content-comment-ai-durable-concurrency",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS author_model TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS thread_digest TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS snapshot_json TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS base_revision TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS suggestion_revision TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS payload_json TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS agent_turn_id TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_thread_digest TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_snapshot_json TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS model TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS engine TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS active_attempt_id TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS error_code TEXT;
      CREATE TABLE IF NOT EXISTS comment_ai_attempts (
        id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, request_id TEXT NOT NULL,
        attempt_number INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'reasoning',
        source_revision TEXT NOT NULL, suggestion_revision TEXT NOT NULL,
        thread_digest TEXT NOT NULL, snapshot_json TEXT NOT NULL, payload_json TEXT,
        run_id TEXT, model TEXT, error_code TEXT, error TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE comment_ai_attempts ADD COLUMN IF NOT EXISTS payload_json TEXT;
      ALTER TABLE comment_ai_attempts ADD COLUMN IF NOT EXISTS run_id TEXT;
      ALTER TABLE comment_ai_attempts ADD COLUMN IF NOT EXISTS model TEXT;
      ALTER TABLE comment_ai_attempts ADD COLUMN IF NOT EXISTS error_code TEXT;
      ALTER TABLE comment_ai_attempts ADD COLUMN IF NOT EXISTS error TEXT;
      UPDATE comment_ai_requests AS request
      SET thread_digest = COALESCE(
            request.thread_digest,
            request.submitted_thread_digest,
            (SELECT attempt.thread_digest FROM comment_ai_attempts AS attempt
              WHERE attempt.request_id = request.id
              ORDER BY attempt.attempt_number ASC LIMIT 1)
          ),
          snapshot_json = COALESCE(
            request.snapshot_json,
            request.submitted_snapshot_json,
            (SELECT attempt.snapshot_json FROM comment_ai_attempts AS attempt
              WHERE attempt.request_id = request.id
              ORDER BY attempt.attempt_number ASC LIMIT 1)
          ),
          base_revision = COALESCE(
            request.base_revision,
            (SELECT attempt.source_revision FROM comment_ai_attempts AS attempt
              WHERE attempt.request_id = request.id
              ORDER BY attempt.attempt_number ASC LIMIT 1)
          ),
          suggestion_revision = COALESCE(
            request.suggestion_revision,
            (SELECT attempt.suggestion_revision FROM comment_ai_attempts AS attempt
              WHERE attempt.request_id = request.id
              ORDER BY attempt.attempt_number ASC LIMIT 1)
          );
      UPDATE comment_ai_requests SET submitted_thread_digest = thread_digest
        WHERE submitted_thread_digest IS NULL;
      UPDATE comment_ai_requests SET submitted_snapshot_json = snapshot_json
        WHERE submitted_snapshot_json IS NULL;
      WITH ranked_active AS (
        SELECT id, ROW_NUMBER() OVER (
          PARTITION BY document_id, root_comment_id
          ORDER BY created_at ASC, id ASC
        ) AS active_rank
        FROM comment_ai_requests
        WHERE status IN ('queued', 'running', 'refreshing')
      )
      UPDATE comment_ai_requests AS request
      SET status = 'needs-review',
          error_code = 'operation_failed',
          error = 'Another Ask AI operation was already active for this comment during the concurrency upgrade',
          updated_at = CURRENT_TIMESTAMP
      FROM ranked_active
      WHERE request.id = ranked_active.id AND ranked_active.active_rank > 1;
      CREATE UNIQUE INDEX IF NOT EXISTS comment_ai_requests_active_comment_idx
        ON comment_ai_requests (document_id, root_comment_id)
        WHERE status IN ('queued', 'running', 'refreshing');
      CREATE UNIQUE INDEX IF NOT EXISTS comment_ai_attempts_request_number_unique
        ON comment_ai_attempts (request_id, attempt_number);
      CREATE INDEX IF NOT EXISTS comment_ai_attempts_request_idx
        ON comment_ai_attempts (request_id)`,
    },
    {
      version: 111,
      name: "content-comment-ai-submitted-mode",
      sql: `ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_mode TEXT NOT NULL DEFAULT 'reply';
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS instructions TEXT NOT NULL DEFAULT '';
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_model TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_engine TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS classification_thread_id TEXT;
      ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS classification_turn_id TEXT;
      DROP INDEX IF EXISTS comment_ai_requests_active_thread_idx;
      DROP INDEX IF EXISTS comment_ai_requests_active_comment_idx;
      CREATE UNIQUE INDEX comment_ai_requests_active_thread_idx
        ON comment_ai_requests (document_id, thread_id, requester_email)
        WHERE status IN ('classifying', 'classified', 'queued', 'running');
      CREATE UNIQUE INDEX comment_ai_requests_active_comment_idx
        ON comment_ai_requests (document_id, root_comment_id)
        WHERE status IN ('classifying', 'classified', 'queued', 'running', 'refreshing')`,
    },
    {
      version: 112,
      name: "content-comment-ai-continuation",
      sql: `ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS continuation_of_request_id TEXT`,
    },
    {
      version: 113,
      name: "content-comment-ai-submitted-provider",
      sql: `ALTER TABLE comment_ai_requests ADD COLUMN IF NOT EXISTS submitted_provider TEXT`,
    },
    {
      version: 114,
      name: "content-comment-reactions",
      sql: `CREATE TABLE IF NOT EXISTS document_comment_reactions (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          document_id TEXT NOT NULL,
          comment_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          reaction TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE UNIQUE INDEX IF NOT EXISTS document_comment_reactions_actor_unique
          ON document_comment_reactions (comment_id, actor_email, reaction);
        CREATE INDEX IF NOT EXISTS document_comment_reactions_document_idx
          ON document_comment_reactions (owner_email, document_id)`,
    },
    {
      version: 115,
      name: "content-access-and-page-link-indexes",
      // Built CONCURRENTLY so writes to these large shared tables continue
      // during the build. The runner executes each statement on its own over
      // the unpooled migration connection, which CONCURRENTLY requires. A
      // failed build leaves an invalid index and no migration record, so the
      // rerun drops it first rather than letting IF NOT EXISTS keep it.
      sql: {
        postgres: `DROP INDEX CONCURRENTLY IF EXISTS documents_owner_email_lower_idx;
        CREATE INDEX CONCURRENTLY documents_owner_email_lower_idx ON documents (lower(owner_email));
        DROP INDEX CONCURRENTLY IF EXISTS document_shares_principal_lower_idx;
        CREATE INDEX CONCURRENTLY document_shares_principal_lower_idx ON document_shares (principal_type, lower(principal_id), resource_id);
        DROP INDEX CONCURRENTLY IF EXISTS document_sync_links_remote_page_idx;
        CREATE INDEX CONCURRENTLY document_sync_links_remote_page_idx ON document_sync_links (remote_page_id)`,
      },
    },
    {
      version: 116,
      name: "content-private-icon-references",
      sql: `CREATE TABLE IF NOT EXISTS content_private_icon_references (
        element_type TEXT NOT NULL,
        element_id TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_private_icon_reference_element_unique
        ON content_private_icon_references (element_type, element_id);
      CREATE INDEX IF NOT EXISTS content_private_icon_reference_asset_idx
        ON content_private_icon_references (asset_id);
      CREATE INDEX IF NOT EXISTS content_private_icon_reference_document_idx
        ON content_private_icon_references (document_id)`,
    },
    // Creates the core search tables and installs the triggers that keep
    // the document index fresh (docs/search-architecture.md).
    searchIndexMigration(documentSearchIndex, {
      version: 117,
      name: "search-index-documents",
    }),
    {
      version: 118,
      name: "content-document-create-request-digest",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS creation_request_digest TEXT`,
    },
    {
      version: 119,
      name: "content-document-create-context-snapshot",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS creation_creative_context TEXT`,
    },
    {
      version: 120,
      name: "content-document-imports",
      sql: `CREATE TABLE IF NOT EXISTS document_imports (
          document_id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          import_id TEXT NOT NULL,
          request_sha256 TEXT NOT NULL,
          source_name TEXT NOT NULL,
          source_format TEXT NOT NULL,
          source_bytes INTEGER NOT NULL,
          source_sha256 TEXT NOT NULL,
          original_blob TEXT NOT NULL,
          imported_title TEXT NOT NULL,
          imported_state_sha256 TEXT NOT NULL,
          report_json TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS document_imports_import_idx
          ON document_imports (import_id)`,
    },
    {
      version: 121,
      name: "content-comment-ai-run-identity",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS author_effort TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS submission_thread_id TEXT`,
    },
    {
      version: 122,
      name: "content-comment-property-targets",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_id TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_name TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_value TEXT;
        CREATE INDEX IF NOT EXISTS document_comments_document_idx
          ON document_comments (document_id, owner_email)`,
    },
    {
      version: 123,
      name: "content-comment-blocks-field-targets",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS field_id TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS field_name TEXT`,
    },
    {
      version: 124,
      name: "content-live-body-switch",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS live_body_switched_at TEXT`,
    },
    {
      version: 125,
      name: "content-live-copy-version",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS live_copy_version INTEGER`,
    },
    {
      version: 126,
      name: "builder-private-payload-cleanup-queue",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_id TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_name TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS property_value TEXT;
        CREATE INDEX IF NOT EXISTS document_comments_document_idx
          ON document_comments (document_id, owner_email);
        CREATE TABLE IF NOT EXISTS content_database_builder_blob_cleanup (
          blob_reference TEXT PRIMARY KEY,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`,
    },
    {
      version: 127,
      name: "builder-private-payload-cleanup-retries",
      sql: `ALTER TABLE content_database_builder_blob_cleanup
          ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE content_database_builder_blob_cleanup
          ADD COLUMN IF NOT EXISTS next_attempt_at TEXT NOT NULL DEFAULT '1970-01-01T00:00:00.000Z';
        CREATE INDEX IF NOT EXISTS content_database_builder_blob_cleanup_due_idx
          ON content_database_builder_blob_cleanup (next_attempt_at, created_at)`,
    },
    {
      version: 128,
      name: "content-document-body-steps",
      sql: `CREATE TABLE IF NOT EXISTS document_body_steps (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          document_id TEXT NOT NULL,
          body_revision INTEGER NOT NULL,
          start_offset INTEGER NOT NULL,
          end_offset INTEGER NOT NULL,
          text TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS document_body_steps_document_revision_idx
          ON document_body_steps (document_id, body_revision)`,
    },
    {
      version: 129,
      name: "content-comment-block-targets",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS block_id TEXT;
        ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS block_type TEXT`,
    },
    {
      version: 130,
      name: "content-live-body-opt-out",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS live_body_opted_out_at TEXT`,
    },
    {
      version: 131,
      name: "content-webhooks",
      sql: `CREATE TABLE IF NOT EXISTS content_webhooks (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT,
          scope_type TEXT NOT NULL,
          scope_id TEXT NOT NULL,
          url TEXT NOT NULL,
          events_json TEXT NOT NULL,
          property_ids_json TEXT,
          description TEXT,
          secret_scope TEXT NOT NULL,
          secret_scope_id TEXT NOT NULL,
          secret_key TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS content_webhooks_scope_idx
          ON content_webhooks (scope_type, scope_id);
        CREATE INDEX IF NOT EXISTS content_webhooks_creator_idx
          ON content_webhooks (created_by, created_at);
        CREATE TABLE IF NOT EXISTS content_webhook_deliveries (
          id TEXT PRIMARY KEY,
          sequence BIGSERIAL NOT NULL,
          webhook_id TEXT NOT NULL,
          event_type TEXT NOT NULL,
          document_id TEXT NOT NULL,
          database_id TEXT,
          payload_json TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          attempts INTEGER NOT NULL DEFAULT 0,
          next_attempt_at TEXT NOT NULL,
          lease_token TEXT,
          lease_expires_at TEXT,
          last_status_code INTEGER,
          last_error TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          delivered_at TEXT
        );
        CREATE INDEX IF NOT EXISTS content_webhook_deliveries_due_idx
          ON content_webhook_deliveries (status, next_attempt_at);
        CREATE INDEX IF NOT EXISTS content_webhook_deliveries_webhook_idx
          ON content_webhook_deliveries (webhook_id, sequence);
        CREATE INDEX IF NOT EXISTS content_webhook_deliveries_lease_idx
          ON content_webhook_deliveries (webhook_id, lease_expires_at)
          WHERE status = 'pending';
        CREATE INDEX IF NOT EXISTS content_webhook_deliveries_settled_idx
          ON content_webhook_deliveries (status, updated_at);
        CREATE INDEX IF NOT EXISTS content_webhook_deliveries_document_idx
          ON content_webhook_deliveries (document_id)`,
    },
    {
      version: 132,
      name: "content-property-value-generations",
      // A trigger stamps every write, so no writer can forget to. Existing
      // values keep a NULL generation, which reads as 0, until they change.
      // The function body is one quoted string: the runner splits on
      // semicolons outside quotes.
      sql: `CREATE SEQUENCE IF NOT EXISTS content_property_value_generation_seq;
        ALTER TABLE document_property_values ADD COLUMN IF NOT EXISTS generation BIGINT;
        CREATE OR REPLACE FUNCTION content_property_value_generation()
          RETURNS trigger
          LANGUAGE plpgsql
          AS 'BEGIN
            IF TG_OP = ''INSERT'' OR NEW.value_json IS DISTINCT FROM OLD.value_json THEN
              NEW.generation := nextval(''content_property_value_generation_seq'');
            ELSE
              NEW.generation := OLD.generation;
            END IF;
            RETURN NEW;
          END;';
        DROP TRIGGER IF EXISTS content_property_value_generation
          ON document_property_values;
        CREATE TRIGGER content_property_value_generation
          BEFORE INSERT OR UPDATE ON document_property_values
          FOR EACH ROW
          EXECUTE FUNCTION content_property_value_generation()`,
    },
    {
      version: 133,
      name: "content-property-value-tombstones",
      // Deleting a value records a new generation for that page and
      // property, so a cleared value can't make an old generation current
      // again. Each committed delete writes a number no reader has seen, so
      // the upsert replaces rather than keeping the larger one.
      sql: `CREATE TABLE IF NOT EXISTS document_property_value_tombstones (
          document_id TEXT NOT NULL,
          property_id TEXT NOT NULL,
          generation BIGINT NOT NULL,
          PRIMARY KEY (document_id, property_id)
        );
        CREATE INDEX IF NOT EXISTS document_property_value_tombstones_property_idx
          ON document_property_value_tombstones (property_id, document_id);
        CREATE OR REPLACE FUNCTION content_property_value_tombstone()
          RETURNS trigger
          LANGUAGE plpgsql
          AS 'BEGIN
            INSERT INTO document_property_value_tombstones
                (document_id, property_id, generation)
              SELECT document_id, property_id,
                  nextval(''content_property_value_generation_seq'')
                FROM (SELECT DISTINCT document_id, property_id
                  FROM deleted_values) AS cleared
            ON CONFLICT (document_id, property_id)
              DO UPDATE SET generation = EXCLUDED.generation;
            RETURN NULL;
          END;';
        DROP TRIGGER IF EXISTS content_property_value_tombstone
          ON document_property_values;
        CREATE TRIGGER content_property_value_tombstone
          AFTER DELETE ON document_property_values
          REFERENCING OLD TABLE AS deleted_values
          FOR EACH STATEMENT
          EXECUTE FUNCTION content_property_value_tombstone()`,
    },
    {
      version: 134,
      name: "content-preview-draft-base-content-hash",
      sql: `ALTER TABLE document_preview_drafts ADD COLUMN IF NOT EXISTS base_content_hash TEXT`,
    },
    {
      version: 135,
      name: "content-private-media-references",
      sql: `CREATE TABLE IF NOT EXISTS content_private_media_references (
        media_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_private_media_reference_unique
        ON content_private_media_references (document_id, media_id);
      CREATE INDEX IF NOT EXISTS content_private_media_reference_media_idx
        ON content_private_media_references (media_id)`,
    },
    {
      version: 136,
      name: "content-document-agent-text-locked",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS agent_text_locked INTEGER NOT NULL DEFAULT 0`,
    },
    {
      version: 137,
      name: "content-comment-author-client",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS author_client TEXT`,
    },
    {
      version: 138,
      name: "content-iso-time-defaults",
      // Times the database stamps itself take the app's ISO shape, and the
      // ones the old CURRENT_TIMESTAMP default already wrote are rewritten.
      // New time columns default to CONTENT_ISO_NOW_SQL
      // (iso-time-defaults.db.test.ts checks every column).
      sql: isoTimeDefaultsSql(DATABASE_STAMPED_TIMES),
    },
    // Queues every page to be embedded for question search. The capture
    // installed by version 117 records later changes for it too.
    semanticSearchMigration(documentSearchIndex, {
      version: 139,
      name: "search-embeddings-documents",
    }),
    semanticVectorStoreMigration({
      version: 140,
      name: "search-vectors-1024",
    }),
    {
      version: 141,
      name: "content-comment-attachments",
      sql: `ALTER TABLE document_comments ADD COLUMN IF NOT EXISTS attachments_json TEXT`,
    },
    {
      version: 142,
      name: "content-database-builder-autosaves",
      sql: `CREATE TABLE IF NOT EXISTS content_database_builder_autosaves (
        id TEXT PRIMARY KEY,
        source_id TEXT NOT NULL,
        database_item_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        state TEXT NOT NULL DEFAULT 'idle',
        reason TEXT,
        last_error TEXT,
        attempt_id TEXT,
        saved_edit_at TEXT,
        last_saved_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_database_builder_autosaves_source_item_unique
        ON content_database_builder_autosaves (source_id, database_item_id)`,
    },
    {
      version: 143,
      name: "content-database-builder-autosave-claimed-edit",
      sql: `ALTER TABLE content_database_builder_autosaves ADD COLUMN IF NOT EXISTS claimed_edit_at TEXT`,
    },
    {
      version: 144,
      name: "content-analytics-chart-citations",
      sql: `CREATE TABLE IF NOT EXISTS content_analytics_chart_citations (
        document_id TEXT NOT NULL,
        dashboard_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_analytics_chart_citation_unique
        ON content_analytics_chart_citations (document_id, dashboard_id);
      CREATE INDEX IF NOT EXISTS content_analytics_chart_citation_dashboard_idx
        ON content_analytics_chart_citations (dashboard_id)`,
    },
    {
      version: 145,
      name: "content-column-fills",
      sql: `CREATE TABLE IF NOT EXISTS content_column_fills (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        database_id TEXT NOT NULL,
        database_document_id TEXT NOT NULL,
        property_id TEXT NOT NULL,
        instruction TEXT NOT NULL,
        rewrite BOOLEAN NOT NULL DEFAULT FALSE,
        status TEXT NOT NULL DEFAULT 'running',
        total INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE INDEX IF NOT EXISTS content_column_fills_database_idx
        ON content_column_fills (database_id, created_at);
      CREATE INDEX IF NOT EXISTS content_column_fills_status_idx
        ON content_column_fills (status);
      CREATE UNIQUE INDEX IF NOT EXISTS content_column_fills_active_idx
        ON content_column_fills (database_id, property_id)
        WHERE status IN ('running', 'stopping');
      CREATE TABLE IF NOT EXISTS content_column_fill_cells (
        fill_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'waiting',
        base_generation BIGINT,
        task_id TEXT,
        agent_thread_id TEXT,
        run_id TEXT,
        attempt INTEGER NOT NULL DEFAULT 0,
        error TEXT,
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_column_fill_cells_cell_idx
        ON content_column_fill_cells (fill_id, document_id);
      CREATE INDEX IF NOT EXISTS content_column_fill_cells_status_idx
        ON content_column_fill_cells (fill_id, status, position)`,
    },
    {
      version: 146,
      name: "content-page-checks",
      sql: `CREATE TABLE IF NOT EXISTS content_page_checks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        sentence TEXT NOT NULL,
        parts TEXT NOT NULL,
        scope TEXT NOT NULL,
        wording_hash TEXT NOT NULL,
        paused BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE INDEX IF NOT EXISTS content_page_checks_document_idx
        ON content_page_checks (document_id, created_at);
      CREATE TABLE IF NOT EXISTS content_page_check_results (
        check_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        place_key TEXT NOT NULL,
        wording_hash TEXT NOT NULL,
        text_hash TEXT NOT NULL,
        finding TEXT NOT NULL,
        parts TEXT NOT NULL,
        checked_by TEXT NOT NULL,
        checked_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_page_check_results_place_idx
        ON content_page_check_results (check_id, place_key);
      CREATE INDEX IF NOT EXISTS content_page_check_results_document_idx
        ON content_page_check_results (document_id);
      CREATE TABLE IF NOT EXISTS content_page_check_skips (
        check_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        place_key TEXT NOT NULL,
        text_hash TEXT NOT NULL,
        skipped_by TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_page_check_skips_place_idx
        ON content_page_check_skips (check_id, place_key);
      CREATE INDEX IF NOT EXISTS content_page_check_skips_document_idx
        ON content_page_check_skips (document_id)`,
    },
    {
      version: 147,
      name: "content-page-check-questions",
      sql: `ALTER TABLE content_page_checks
        ADD COLUMN IF NOT EXISTS sure TEXT NOT NULL DEFAULT 'balanced';
      CREATE TABLE IF NOT EXISTS content_page_check_usage (
        document_id TEXT NOT NULL,
        day TEXT NOT NULL,
        questions INTEGER NOT NULL DEFAULT 0
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_page_check_usage_day_idx
        ON content_page_check_usage (document_id, day)`,
    },
    {
      version: 148,
      name: "content-forms",
      sql: `CREATE TABLE IF NOT EXISTS content_forms (
        database_id TEXT NOT NULL,
        view_id TEXT NOT NULL,
        -- guard:allow-plaintext-secret-column — a form's share link code its collection's editors copy again; it lets people answer that form and grants no access to the collection or any account
        link_token TEXT NOT NULL,
        canvas_document_id TEXT,
        audience TEXT NOT NULL DEFAULT 'signed_in',
        one_answer_per_person INTEGER NOT NULL DEFAULT 0,
        accepting_answers INTEGER NOT NULL DEFAULT 1,
        thank_you_message TEXT NOT NULL DEFAULT '',
        updated_by TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_forms_view_unique
        ON content_forms (database_id, view_id);
      CREATE UNIQUE INDEX IF NOT EXISTS content_forms_link_token_unique
        ON content_forms (link_token);
      CREATE TABLE IF NOT EXISTS content_form_submissions (
        id TEXT PRIMARY KEY,
        database_id TEXT NOT NULL,
        view_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        item_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        sender_kind TEXT NOT NULL,
        sender_email TEXT,
        idempotency_key TEXT NOT NULL,
        answers_digest TEXT NOT NULL,
        receipt_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_form_submissions_key_unique
        ON content_form_submissions (database_id, view_id, idempotency_key);
      CREATE INDEX IF NOT EXISTS content_form_submissions_form_idx
        ON content_form_submissions (database_id, view_id, created_at);
      CREATE INDEX IF NOT EXISTS content_form_submissions_sender_idx
        ON content_form_submissions (database_id, view_id, sender_email);
      CREATE INDEX IF NOT EXISTS content_form_submissions_document_idx
        ON content_form_submissions (document_id);
      CREATE TABLE IF NOT EXISTS content_form_drafts (
        database_id TEXT NOT NULL,
        view_id TEXT NOT NULL,
        sender_email TEXT NOT NULL,
        answers_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_form_drafts_sender_unique
        ON content_form_drafts (database_id, view_id, sender_email);
      CREATE INDEX IF NOT EXISTS content_form_drafts_updated_idx
        ON content_form_drafts (updated_at)`,
    },
    {
      version: 149,
      name: "content-t3-agent-requests",
      sql: `CREATE TABLE IF NOT EXISTS t3_agent_requests (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        document_id TEXT NOT NULL,
        thread_id TEXT NOT NULL,
        comment_id TEXT NOT NULL,
        agent TEXT NOT NULL,
        t3_thread_id TEXT,
        t3_thread_title TEXT,
        t3_thread_link TEXT,
        base_run_ordinal INTEGER,
        status TEXT NOT NULL DEFAULT 'sending',
        model TEXT,
        reply_comment_id TEXT,
        error TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS t3_agent_requests_comment_idx
        ON t3_agent_requests (comment_id, agent);
      CREATE INDEX IF NOT EXISTS t3_agent_requests_document_owner_idx
        ON t3_agent_requests (document_id, owner_email)`,
    },
    {
      version: 150,
      name: "content-page-links",
      sql: `CREATE TABLE IF NOT EXISTS content_page_links (
        source_document_id TEXT NOT NULL,
        target_document_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_page_link_unique
        ON content_page_links (source_document_id, target_document_id);
      CREATE INDEX IF NOT EXISTS content_page_link_target_idx
        ON content_page_links (target_document_id)`,
    },
    {
      version: 151,
      name: "content-page-names",
      sql: `CREATE TABLE IF NOT EXISTS content_page_names (
        document_id TEXT NOT NULL,
        name_key TEXT NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE UNIQUE INDEX IF NOT EXISTS content_page_name_unique
        ON content_page_names (document_id, name_key);
      CREATE INDEX IF NOT EXISTS content_page_name_key_idx
        ON content_page_names (name_key)`,
    },
    {
      version: 152,
      name: "content-document-full-width",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS full_width INTEGER NOT NULL DEFAULT 0`,
    },
    {
      version: 153,
      name: "content-document-version-names",
      sql: `ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS name TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS named_by TEXT;
      ALTER TABLE document_versions ADD COLUMN IF NOT EXISTS named_at TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS document_versions_owner_document_name_unique
        ON document_versions (owner_email, document_id, lower(name))
        WHERE name IS NOT NULL`,
    },
    {
      version: 154,
      name: "content-rules",
      sql: `CREATE TABLE IF NOT EXISTS content_rules (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        org_id TEXT,
        database_id TEXT NOT NULL,
        database_document_id TEXT NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        version INTEGER NOT NULL DEFAULT 1,
        trigger_json TEXT NOT NULL,
        condition_json TEXT,
        action_json TEXT NOT NULL,
        paused_reason TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      );
      CREATE INDEX IF NOT EXISTS content_rules_database_idx
        ON content_rules (database_id, created_at);
      CREATE TABLE IF NOT EXISTS content_rule_runs (
        id TEXT PRIMARY KEY,
        rule_id TEXT NOT NULL,
        rule_version INTEGER NOT NULL,
        database_id TEXT NOT NULL,
        document_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        actor_email TEXT,
        actor_kind TEXT NOT NULL,
        timezone TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        reason TEXT,
        last_error TEXT,
        repeat BOOLEAN NOT NULL DEFAULT FALSE,
        attempts INTEGER NOT NULL DEFAULT 0,
        next_attempt_at TEXT NOT NULL,
        -- guard:allow-plaintext-secret-column — the claim a worker holds on one rule run, random per claim and cleared when the run settles; it grants no access
        lease_token TEXT,
        lease_expires_at TEXT,
        created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        settled_at TEXT
      );
      CREATE INDEX IF NOT EXISTS content_rule_runs_due_idx
        ON content_rule_runs (status, next_attempt_at);
      CREATE INDEX IF NOT EXISTS content_rule_runs_rule_idx
        ON content_rule_runs (rule_id, created_at);
      CREATE INDEX IF NOT EXISTS content_rule_runs_database_idx
        ON content_rule_runs (database_id, created_at);
      CREATE INDEX IF NOT EXISTS content_rule_runs_settled_idx
        ON content_rule_runs (status, updated_at)`,
    },
    {
      version: 155,
      name: "content-rule-fills",
      sql: `ALTER TABLE content_column_fills ADD COLUMN IF NOT EXISTS rule_id TEXT;
      ALTER TABLE content_column_fills ADD COLUMN IF NOT EXISTS rule_run_id TEXT;
      ALTER TABLE content_rule_runs ADD COLUMN IF NOT EXISTS result_json TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS content_column_fills_hand_active_idx
        ON content_column_fills (database_id, property_id)
        WHERE status IN ('running', 'stopping') AND rule_run_id IS NULL;
      DROP INDEX IF EXISTS content_column_fills_active_idx;
      CREATE UNIQUE INDEX IF NOT EXISTS content_column_fills_rule_run_idx
        ON content_column_fills (rule_run_id)
        WHERE rule_run_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS content_column_fills_rule_idx
        ON content_column_fills (rule_id, created_at)
        WHERE rule_id IS NOT NULL`,
    },
    {
      version: 156,
      name: "content-t3-agent-request-runs",
      sql: `ALTER TABLE t3_agent_requests ADD COLUMN IF NOT EXISTS t3_run_id TEXT`,
    },
    {
      version: 157,
      name: "content-comments-copy-changed-to-review-kit",
      sql: {},
      run: copyCommentsTheReviewKitLacks,
    },
    {
      version: 158,
      name: "content-document-source-write-mode",
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_write_mode TEXT`,
    },
    semanticSearchMigration(documentSearchIndex, {
      version: 159,
      name: "search-embeddings-documents-text-model",
    }),
  ],
  { table: "content_migrations" },
);

async function copyCommentsTheReviewKitLacks(): Promise<MigrationRunResult> {
  try {
    const { pages, failed } = await copyChangedDocumentComments();
    console.info(
      `[db] Copied the comments on ${pages - failed.length} of ${pages} page(s) whose review kit copy had fallen behind`,
    );
    if (failed.length) return deferMigration();
  } catch (error) {
    console.error(
      "[db] Couldn't copy comments to the review kit; it runs again on the next start:",
      error instanceof Error ? error.message : error,
    );
    return deferMigration();
  }
}

export const runContentSourceMigrations = runMigrations(
  [
    {
      version: 1,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_mode TEXT`,
    },
    {
      version: 2,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_kind TEXT`,
    },
    {
      version: 3,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_path TEXT`,
    },
    {
      version: 4,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_root_path TEXT`,
    },
    {
      version: 5,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_updated_at TEXT`,
    },
    {
      version: 6,
      sql: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_write_mode TEXT`,
    },
  ],
  { table: "content_source_migrations" },
);

export async function runContentMigrations(
  nitroApp: Parameters<typeof runContentSchemaMigrations>[0],
): Promise<void> {
  // guard:allow-boot-data-work — boot already awaited these migrations, under this function's name
  await runContentSchemaMigrations(nitroApp);
  // guard:allow-boot-data-work — a Page save copies comment anchors in its own transaction, which can't create the kit's tables
  await prepareDocumentCommentMirror();
}

/**
 * The migration lists above are the authoritative source for tables, indexes,
 * and data transforms. Boot awaits only them. `ensureAdditiveColumns` and the
 * one-time data repairs moved to server/lib/startup-maintenance.ts, which
 * schedules them once per isolate right after boot instead of blocking the
 * first response — steady-state boots no longer pay for a schema probe and
 * repairs that are usually no-ops. Failures there log loudly and retry; they
 * are never silently dropped.
 */
export default async function contentDatabasePlugin(
  nitroApp: Parameters<typeof runContentMigrations>[0],
) {
  await runContentMigrations(nitroApp);
  await runContentSourceMigrations(nitroApp);
  void scheduleStartupMaintenance();
}
