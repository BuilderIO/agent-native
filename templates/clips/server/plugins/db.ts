import { randomUUID } from "node:crypto";

import {
  runMigrations,
  deferMigration,
  getDbExec,
  ensureAdditiveColumns,
  type MigrationRunResult,
} from "@agent-native/core/db";
import { registerEvent } from "@agent-native/core/event-bus";
import {
  searchIndexMigration,
  semanticSearchMigration,
  semanticVectorStoreMigration,
} from "@agent-native/core/search";
import { z } from "zod";

import * as schema from "../db/schema.js";
import "../db/index.js";
import {
  meetingSearchIndex,
  recordingSearchIndex,
  transcriptSearchIndex,
} from "../db/search.js";
import {
  captureMarkersMigration,
  captureSessionPendingOutcomeMigration,
  captureTablesMigration,
} from "../lib/capture-tables-schema.js";
import { orderMigrationsByVersion } from "../lib/migration-order.js";
import { recordingMediaCleanupMigration } from "../lib/recording-media-cleanup-schema.js";
import {
  uploadLeaseExpiry,
  waitingStorageLeaseExpiry,
} from "../lib/upload-lease.js";
import { viewerCopyMigration } from "../lib/viewer-copy-schema.js";
import "../lib/hosted-clip-allowance.js";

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

async function retypeBooleanColumnsOnPostgres(): Promise<void> {
  const exec = getDbExec();
  const alters: Array<[string, string, boolean]> = [
    ["recordings", "has_audio", true],
    ["recordings", "has_camera", false],
    ["recordings", "enable_comments", true],
    ["recordings", "enable_reactions", true],
    ["recordings", "enable_downloads", true],
    ["recordings", "animated_thumbnail_enabled", true],
    ["spaces", "is_all_company", false],
    ["recording_comments", "resolved", false],
    ["recording_viewers", "counted_view", false],
    ["recording_viewers", "cta_clicked", false],
    ["meeting_participants", "is_organizer", false],
    ["clips_meetings", "share_transcript", false],
  ];
  const typesByColumn = new Map<string, string>();
  try {
    const probe = await exec.execute({
      sql: `SELECT table_name, column_name, data_type
            FROM information_schema.columns
            WHERE table_name = ANY($1::text[]) AND column_name = ANY($2::text[])`,
      args: [
        `{${[...new Set(alters.map(([t]) => t))].join(",")}}`,
        `{${[...new Set(alters.map(([, c]) => c))].join(",")}}`,
      ],
    });
    for (const row of probe.rows as Array<{
      table_name?: string;
      column_name?: string;
      data_type?: string;
    }>) {
      if (row.table_name && row.column_name && row.data_type) {
        typesByColumn.set(
          `${row.table_name}.${row.column_name}`,
          row.data_type,
        );
      }
    }
  } catch (err) {
    console.warn(
      "[db] batched boolean-column probe failed; retrying per column:",
      (err as Error)?.message ?? err,
    );
  }

  for (const [table, column, defaultTrue] of alters) {
    try {
      const known = typesByColumn.get(`${table}.${column}`);
      if (known === "boolean") continue;
      if (!known && typesByColumn.size > 0) continue;
      const def = defaultTrue ? "TRUE" : "FALSE";
      await exec.execute(
        `ALTER TABLE ${table} ALTER COLUMN ${column} DROP DEFAULT, ALTER COLUMN ${column} TYPE BOOLEAN USING (${column} <> 0), ALTER COLUMN ${column} SET DEFAULT ${def}`,
      );
      console.log(`[db] Retyped ${table}.${column} → BOOLEAN`);
    } catch (err) {
      console.warn(
        `[db] Could not retype ${table}.${column}:`,
        (err as Error)?.message ?? err,
      );
    }
  }
}

const RECORDING_ORG_ID_BACKFILL_BATCH_SIZE = 250;
const RECORDING_ORG_ID_BACKFILL_LEASE_MS = 30_000;
const RECORDING_ORG_ID_BACKFILL_DELAY_MS = 100;
const RECORDING_ORG_ID_BACKFILL_LEASE_KEY = "recording-org-id";
const recordingOrgIdBackfillHolder = randomUUID();

async function acquireRecordingOrgIdBackfillLease(): Promise<boolean> {
  const exec = getDbExec();
  const now = Date.now();
  const expiresAt = now + RECORDING_ORG_ID_BACKFILL_LEASE_MS;
  await exec.execute({
    sql: `INSERT INTO clips_backfill_leases (lease_key, holder, expires_at)
      VALUES ($1, $2, $3)
      ON CONFLICT (lease_key) DO UPDATE SET
        holder = excluded.holder,
        expires_at = excluded.expires_at
      WHERE clips_backfill_leases.expires_at <= $4`,
    args: [
      RECORDING_ORG_ID_BACKFILL_LEASE_KEY,
      recordingOrgIdBackfillHolder,
      expiresAt,
      now,
    ],
  });
  const result = await exec.execute({
    sql: `SELECT holder FROM clips_backfill_leases
      WHERE lease_key = $1 AND holder = $2 AND expires_at > $3`,
    args: [
      RECORDING_ORG_ID_BACKFILL_LEASE_KEY,
      recordingOrgIdBackfillHolder,
      now,
    ],
  });
  return result.rows.length > 0;
}

async function renewRecordingOrgIdBackfillLease(): Promise<boolean> {
  const result = await getDbExec().execute({
    sql: `UPDATE clips_backfill_leases
      SET expires_at = $1
      WHERE lease_key = $2 AND holder = $3 AND expires_at > $4`,
    args: [
      Date.now() + RECORDING_ORG_ID_BACKFILL_LEASE_MS,
      RECORDING_ORG_ID_BACKFILL_LEASE_KEY,
      recordingOrgIdBackfillHolder,
      Date.now(),
    ],
  });
  return result.rowsAffected > 0;
}

async function backfillRecordingOrgIdsInBatches(): Promise<void> {
  if (!(await acquireRecordingOrgIdBackfillLease())) return;
  const exec = getDbExec();
  try {
    for (;;) {
      if (!(await renewRecordingOrgIdBackfillLease())) return;
      // guard:allow-unscoped — this is a leased, bounded one-time repair over
      // historical recordings whose org id was never populated.
      const result = await exec.execute({
        sql: `UPDATE recordings
          SET org_id = workspace_id
          WHERE id IN (
            SELECT id FROM recordings
            WHERE org_id IS NULL AND workspace_id IS NOT NULL
            ORDER BY id
            LIMIT $1
          )`,
        args: [RECORDING_ORG_ID_BACKFILL_BATCH_SIZE],
      });
      if (result.rowsAffected === 0) return;
      await new Promise<void>((resolve) =>
        setTimeout(resolve, RECORDING_ORG_ID_BACKFILL_DELAY_MS),
      );
    }
  } catch (err) {
    console.warn(
      "[db] recording org-id backfill failed; it will retry in a later process:",
      (err as Error)?.message ?? err,
    );
  } finally {
    await exec
      .execute({
        sql: `DELETE FROM clips_backfill_leases
          WHERE lease_key = $1 AND holder = $2`,
        args: [
          RECORDING_ORG_ID_BACKFILL_LEASE_KEY,
          recordingOrgIdBackfillHolder,
        ],
      })
      .catch(() => undefined);
  }
}

function scheduleRecordingOrgIdBackfill(): void {
  const timer = setTimeout(() => {
    backfillRecordingOrgIdsInBatches().catch((err) => {
      console.warn(
        "[db] recording org-id backfill failed; it will retry in a later process:",
        err instanceof Error ? err.message : err,
      );
    });
  }, 1_000);
  if (typeof timer.unref === "function") timer.unref();
}

// Convention: every new migration below MUST set a unique `name:` slug (see
// packages/core/src/db/migrations.ts for the full rationale). Version numbers
// alone are not a safe identity across parallel branches that each extend
// this list independently — see the v41 incident documented on v41 below.
const mediaCleanupMigration = {
  version: 99,
  name: "recording-durable-media-cleanup",
  sql: recordingMediaCleanupMigration,
}; // raw-sql-ok: fixed additive DDL with no runtime interpolation; the shared definition is exercised on PostgreSQL and PGlite.

const captureTablesMigrationEntry = {
  version: 111,
  name: "clips-agent-motion-capture",
  sql: captureTablesMigration,
}; // raw-sql-ok: fixed additive DDL with no runtime interpolation; motion-capture.test.ts runs the same definition on PGlite.

const captureSessionPendingOutcomeEntry = {
  version: 112,
  name: "clips-capture-session-pending-outcome",
  sql: captureSessionPendingOutcomeMigration,
}; // raw-sql-ok: fixed additive DDL with no runtime interpolation; db.spec.ts and motion-capture.test.ts apply it on PGlite.

const captureMarkersMigrationEntry = {
  version: 113,
  name: "clips-capture-markers",
  sql: captureMarkersMigration,
}; // raw-sql-ok: fixed additive DDL with no runtime interpolation; db.spec.ts and motion-capture.test.ts apply it on PGlite.

export const migrations = runMigrations(
  orderMigrationsByVersion([
    {
      version: 1,
      sql: `CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT 'My Workspace',
      slug TEXT NOT NULL,
      brand_color TEXT NOT NULL DEFAULT '#18181B',
      brand_logo_url TEXT,
      default_visibility TEXT NOT NULL DEFAULT 'public',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 2,
      sql: `CREATE TABLE IF NOT EXISTS workspace_members (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'creator',
      invited_at TEXT,
      joined_at TEXT
    )`,
    },
    {
      version: 3,
      sql: `CREATE TABLE IF NOT EXISTS invites (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'creator',
      token TEXT NOT NULL,
      invited_by TEXT NOT NULL,
      expires_at TEXT,
      accepted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 4,
      sql: `CREATE TABLE IF NOT EXISTS spaces (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#18181B',
      icon_emoji TEXT,
      is_all_company BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 5,
      sql: `CREATE TABLE IF NOT EXISTS space_members (
      id TEXT PRIMARY KEY,
      space_id TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'contributor'
    )`,
    },
    {
      version: 6,
      sql: `CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      parent_id TEXT,
      space_id TEXT,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      name TEXT NOT NULL DEFAULT 'Untitled folder',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 7,
      sql: `CREATE TABLE IF NOT EXISTS recordings (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      folder_id TEXT,
      space_ids TEXT NOT NULL DEFAULT '[]',
      title TEXT NOT NULL DEFAULT 'Untitled recording',
      title_source TEXT NOT NULL DEFAULT 'default',
      source_app_name TEXT,
      source_window_title TEXT,
      description TEXT NOT NULL DEFAULT '',
      thumbnail_url TEXT,
      animated_thumbnail_url TEXT,
      filmstrip_url TEXT,
      filmstrip_frame_count INTEGER NOT NULL DEFAULT 0,
      filmstrip_columns INTEGER NOT NULL DEFAULT 0,
      filmstrip_rows INTEGER NOT NULL DEFAULT 0,
      filmstrip_frame_width INTEGER NOT NULL DEFAULT 0,
      filmstrip_frame_height INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      video_url TEXT,
      video_format TEXT NOT NULL DEFAULT 'webm',
      video_size_bytes INTEGER NOT NULL DEFAULT 0,
      width INTEGER NOT NULL DEFAULT 0,
      height INTEGER NOT NULL DEFAULT 0,
      has_audio BOOLEAN NOT NULL DEFAULT TRUE,
      has_camera BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'uploading',
      upload_progress INTEGER NOT NULL DEFAULT 0,
      failure_reason TEXT,
      edits_json TEXT NOT NULL DEFAULT '{}',
      chapters_json TEXT NOT NULL DEFAULT '[]',
      password TEXT,
      expires_at TEXT,
      enable_comments BOOLEAN NOT NULL DEFAULT TRUE,
      enable_reactions BOOLEAN NOT NULL DEFAULT TRUE,
      enable_downloads BOOLEAN NOT NULL DEFAULT TRUE,
      default_speed TEXT NOT NULL DEFAULT '1.2',
      animated_thumbnail_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      archived_at TEXT,
      trashed_at TEXT,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 8,
      sql: `CREATE TABLE IF NOT EXISTS recording_shares (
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
      version: 9,
      sql: `CREATE TABLE IF NOT EXISTS recording_tags (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      tag TEXT NOT NULL
    )`,
    },
    {
      version: 10,
      sql: `CREATE TABLE IF NOT EXISTS recording_transcripts (
      recording_id TEXT PRIMARY KEY,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      language TEXT NOT NULL DEFAULT 'en',
      segments_json TEXT NOT NULL DEFAULT '[]',
      full_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      failure_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 11,
      sql: `CREATE TABLE IF NOT EXISTS recording_ctas (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#18181B',
      placement TEXT NOT NULL DEFAULT 'throughout',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 12,
      sql: `CREATE TABLE IF NOT EXISTS recording_comments (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      thread_id TEXT NOT NULL,
      parent_id TEXT,
      author_email TEXT NOT NULL,
      author_name TEXT,
      content TEXT NOT NULL,
      video_timestamp_ms INTEGER NOT NULL DEFAULT 0,
      emoji_reactions_json TEXT NOT NULL DEFAULT '{}',
      resolved BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 13,
      sql: `CREATE TABLE IF NOT EXISTS recording_reactions (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      viewer_email TEXT,
      viewer_name TEXT,
      emoji TEXT NOT NULL,
      video_timestamp_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 14,
      sql: `CREATE TABLE IF NOT EXISTS recording_viewers (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      viewer_email TEXT,
      viewer_name TEXT,
      first_viewed_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      last_viewed_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      total_watch_ms INTEGER NOT NULL DEFAULT 0,
      completed_pct INTEGER NOT NULL DEFAULT 0,
      counted_view BOOLEAN NOT NULL DEFAULT FALSE,
      cta_clicked BOOLEAN NOT NULL DEFAULT FALSE
    )`,
    },
    {
      version: 15,
      sql: `CREATE TABLE IF NOT EXISTS recording_events (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      viewer_id TEXT,
      kind TEXT NOT NULL,
      timestamp_ms INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 16,
      sql: `CREATE TABLE IF NOT EXISTS organization_settings (
      organization_id TEXT PRIMARY KEY,
      brand_color TEXT NOT NULL DEFAULT '#18181B',
      brand_logo_url TEXT,
      default_visibility TEXT NOT NULL DEFAULT 'public',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 17,
      sql: `CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      organization_id TEXT,
      title TEXT NOT NULL DEFAULT 'Untitled meeting',
      scheduled_start TEXT,
      scheduled_end TEXT,
      actual_start TEXT,
      actual_end TEXT,
      platform TEXT NOT NULL DEFAULT 'adhoc',
      join_url TEXT,
      calendar_event_id TEXT,
      recording_id TEXT,
      user_notes_md TEXT NOT NULL DEFAULT '',
      transcript_status TEXT NOT NULL DEFAULT 'idle',
      summary_md TEXT NOT NULL DEFAULT '',
      bullets_json TEXT NOT NULL DEFAULT '[]',
      action_items_json TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL DEFAULT 'adhoc',
      reminder_fired_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      archived_at TEXT,
      trashed_at TEXT,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 18,
      sql: `CREATE TABLE IF NOT EXISTS meeting_shares (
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
      version: 19,
      sql: `CREATE TABLE IF NOT EXISTS meeting_participants (
      id TEXT PRIMARY KEY,
      meeting_id TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT,
      is_organizer BOOLEAN NOT NULL DEFAULT FALSE,
      attended_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 20,
      sql: `CREATE TABLE IF NOT EXISTS meeting_action_items (
      id TEXT PRIMARY KEY,
      meeting_id TEXT NOT NULL,
      assignee_email TEXT,
      text TEXT NOT NULL,
      due_date TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 21,
      sql: `CREATE TABLE IF NOT EXISTS calendar_accounts (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      external_account_id TEXT NOT NULL,
      display_name TEXT,
      email TEXT,
      access_token_secret_ref TEXT,
      refresh_token_secret_ref TEXT,
      last_synced_at TEXT,
      last_sync_error TEXT,
      status TEXT NOT NULL DEFAULT 'connected',
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 22,
      sql: `CREATE TABLE IF NOT EXISTS calendar_account_shares (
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
      version: 23,
      sql: `CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      calendar_account_id TEXT NOT NULL,
      external_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      start TEXT NOT NULL,
      "end" TEXT NOT NULL,
      organizer_email TEXT,
      join_url TEXT,
      location TEXT,
      attendees_json TEXT NOT NULL DEFAULT '[]',
      meeting_id TEXT,
      provider_updated_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    )`,
    },
    {
      version: 24,
      sql: `CREATE TABLE IF NOT EXISTS dictations (
      id TEXT PRIMARY KEY,
      full_text TEXT NOT NULL DEFAULT '',
      cleaned_text TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      audio_url TEXT,
      source TEXT NOT NULL DEFAULT 'fn-hold',
      target_app TEXT,
      started_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      cleanup_version BIGINT NOT NULL DEFAULT 0,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 25,
      sql: `CREATE TABLE IF NOT EXISTS dictation_shares (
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
      version: 26,
      sql: `CREATE TABLE IF NOT EXISTS clips_meetings (
      id TEXT PRIMARY KEY,
      organization_id TEXT,
      title TEXT NOT NULL DEFAULT 'Untitled meeting',
      scheduled_start TEXT,
      scheduled_end TEXT,
      actual_start TEXT,
      actual_end TEXT,
      platform TEXT NOT NULL DEFAULT 'adhoc',
      join_url TEXT,
      calendar_event_id TEXT,
      recording_id TEXT,
      user_notes_md TEXT NOT NULL DEFAULT '',
      transcript_status TEXT NOT NULL DEFAULT 'idle',
      summary_md TEXT NOT NULL DEFAULT '',
      bullets_json TEXT NOT NULL DEFAULT '[]',
      action_items_json TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL DEFAULT 'adhoc',
      reminder_fired_at TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      archived_at TEXT,
      trashed_at TEXT,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 27,
      sql: `CREATE TABLE IF NOT EXISTS clips_meeting_shares (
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
      version: 28,
      sql: `CREATE TABLE IF NOT EXISTS clips_dictations (
      id TEXT PRIMARY KEY,
      full_text TEXT NOT NULL DEFAULT '',
      cleaned_text TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      audio_url TEXT,
      source TEXT NOT NULL DEFAULT 'fn-hold',
      target_app TEXT,
      started_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      cleanup_version BIGINT NOT NULL DEFAULT 0,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    )`,
    },
    {
      version: 29,
      sql: `CREATE TABLE IF NOT EXISTS clips_dictation_shares (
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
      version: 30,
      sql: `CREATE INDEX IF NOT EXISTS clips_meetings_owner_email_idx ON clips_meetings (owner_email)`,
    },
    {
      version: 31,
      sql: `CREATE INDEX IF NOT EXISTS clips_meetings_scheduled_start_idx ON clips_meetings (scheduled_start)`,
    },
    {
      version: 32,
      sql: `CREATE INDEX IF NOT EXISTS clips_meetings_reminder_fired_at_idx ON clips_meetings (reminder_fired_at)`,
    },
    {
      version: 33,
      sql: `CREATE INDEX IF NOT EXISTS clips_dictations_owner_started_idx ON clips_dictations (owner_email, started_at)`,
    },
    {
      version: 34,
      sql: `CREATE TABLE IF NOT EXISTS clips_vocabulary (
        id TEXT PRIMARY KEY,
        term TEXT NOT NULL,
        replacement TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 0.5,
        uses_count INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        org_id TEXT,
        visibility TEXT NOT NULL DEFAULT 'private'
      )`,
    },
    {
      version: 35,
      sql: `CREATE INDEX IF NOT EXISTS clips_vocabulary_owner_email_idx ON clips_vocabulary (owner_email)`,
    },
    {
      version: 36,
      sql: `CREATE TABLE IF NOT EXISTS clips_vocabulary_shares (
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
      version: 37,
      sql: `CREATE INDEX IF NOT EXISTS clips_vocabulary_shares_resource_idx ON clips_vocabulary_shares (resource_id)`,
    },
    {
      version: 38,
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS title_source TEXT NOT NULL DEFAULT 'default'`,
    },
    {
      version: 39,
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS source_app_name TEXT`,
    },
    {
      version: 40,
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS source_window_title TEXT`,
    },
    {
      version: 41,
      name: "recordings-comments-shares-hot-path-indexes",
      sql: [
        `CREATE INDEX IF NOT EXISTS recordings_owner_workspace_created_idx ON recordings (owner_email, workspace_id, created_at)`,
        `CREATE INDEX IF NOT EXISTS recordings_owner_org_created_idx ON recordings (owner_email, org_id, created_at)`,
        `CREATE INDEX IF NOT EXISTS recordings_workspace_id_idx ON recordings (workspace_id)`,
        `CREATE INDEX IF NOT EXISTS recording_comments_recording_created_idx ON recording_comments (recording_id, created_at)`,
        `CREATE INDEX IF NOT EXISTS recording_shares_resource_principal_idx ON recording_shares (resource_id, principal_type, principal_id)`,
        `CREATE INDEX IF NOT EXISTS clips_meeting_shares_resource_principal_idx ON clips_meeting_shares (resource_id, principal_type, principal_id)`,
        `CREATE INDEX IF NOT EXISTS clips_dictation_shares_resource_principal_idx ON clips_dictation_shares (resource_id, principal_type, principal_id)`,
        `CREATE INDEX IF NOT EXISTS calendar_account_shares_resource_principal_idx ON calendar_account_shares (resource_id, principal_type, principal_id)`,
      ].join("; "),
    },
    {
      version: 42,
      sql: [
        `CREATE TABLE IF NOT EXISTS recording_browser_diagnostics (
          recording_id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL DEFAULT 'local@localhost',
          workspace_id TEXT NOT NULL,
          org_id TEXT,
          session_id TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'browser-recorder',
          phase TEXT NOT NULL DEFAULT 'recording',
          page_url TEXT,
          user_agent TEXT,
          started_at TEXT NOT NULL,
          ended_at TEXT NOT NULL,
          console_logs_json TEXT NOT NULL DEFAULT '[]',
          network_requests_json TEXT NOT NULL DEFAULT '[]',
          redaction_version INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        )`,
        `CREATE INDEX IF NOT EXISTS recording_browser_diagnostics_owner_idx ON recording_browser_diagnostics (owner_email, updated_at)`,
      ].join("; "),
    },
    {
      version: 43,
      sql: [
        `CREATE TABLE IF NOT EXISTS slack_installations (
          id TEXT PRIMARY KEY,
          team_id TEXT NOT NULL,
          team_name TEXT,
          enterprise_id TEXT,
          enterprise_name TEXT,
          api_app_id TEXT,
          bot_user_id TEXT,
          bot_token_secret_ref TEXT NOT NULL,
          secret_scope TEXT NOT NULL,
          secret_scope_id TEXT NOT NULL,
          scope TEXT,
          installed_by_slack_user_id TEXT,
          owner_email TEXT NOT NULL,
          org_id TEXT,
          status TEXT NOT NULL DEFAULT 'connected',
          last_error TEXT,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        )`,
        `CREATE INDEX IF NOT EXISTS slack_installations_team_status_idx ON slack_installations (team_id, status)`,
        `CREATE INDEX IF NOT EXISTS slack_installations_team_app_status_idx ON slack_installations (team_id, api_app_id, status)`,
        `CREATE INDEX IF NOT EXISTS slack_installations_owner_idx ON slack_installations (owner_email, created_at)`,
        `CREATE INDEX IF NOT EXISTS slack_installations_org_idx ON slack_installations (org_id, created_at)`,
      ].join("; "),
    },
    {
      version: 44,
      sql: [
        `CREATE TABLE IF NOT EXISTS recording_bug_reports (
          recording_id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL DEFAULT 'local@localhost',
          workspace_id TEXT NOT NULL,
          org_id TEXT,
          project_id TEXT,
          title TEXT,
          description TEXT NOT NULL DEFAULT '',
          severity TEXT NOT NULL DEFAULT 'normal',
          source_url TEXT,
          page_title TEXT,
          app_version TEXT,
          environment TEXT,
          reporter_email TEXT,
          reporter_name TEXT,
          reporter_id TEXT,
          metadata_json TEXT NOT NULL DEFAULT '{}',
          submitted_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        )`,
        `CREATE INDEX IF NOT EXISTS recording_bug_reports_owner_idx ON recording_bug_reports (owner_email, updated_at)`,
        `CREATE INDEX IF NOT EXISTS recording_bug_reports_project_idx ON recording_bug_reports (project_id, updated_at)`,
      ].join("; "),
    },
    {
      version: 45,
      name: "recording-transcripts-retry-count",
      sql: `ALTER TABLE recording_transcripts ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0`,
    },
    {
      version: 46,
      name: "recording-views-per-view-log",
      sql: [
        `CREATE TABLE IF NOT EXISTS recording_views (
          id TEXT PRIMARY KEY,
          recording_id TEXT NOT NULL,
          viewer_id TEXT NOT NULL,
          viewer_key TEXT,
          view_session_id TEXT,
          viewer_email TEXT,
          viewer_name TEXT,
          viewed_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        )`,
        `CREATE INDEX IF NOT EXISTS recording_views_recording_idx ON recording_views (recording_id, viewed_at)`,
      ].join("; "),
    },
    {
      version: 47,
      name: "recording-views-session-idempotency",
      sql: [
        `ALTER TABLE recording_views ADD COLUMN IF NOT EXISTS viewer_key TEXT`,
        `ALTER TABLE recording_views ADD COLUMN IF NOT EXISTS view_session_id TEXT`,
        `CREATE UNIQUE INDEX IF NOT EXISTS recording_views_session_unique_idx ON recording_views (recording_id, viewer_key, view_session_id)`,
      ].join("; "),
    },
    {
      version: 48,
      name: "recording-viewers-canonical-viewer-key",
      sql: [
        `ALTER TABLE recording_viewers ADD COLUMN IF NOT EXISTS viewer_key TEXT`,
        `CREATE UNIQUE INDEX IF NOT EXISTS recording_viewers_recording_viewer_key_unique_idx ON recording_viewers (recording_id, viewer_key)`,
      ].join("; "),
    },
    {
      version: 49,
      name: "clips-meetings-share-transcript",
      sql: `ALTER TABLE clips_meetings ADD COLUMN IF NOT EXISTS share_transcript INTEGER NOT NULL DEFAULT 0`,
    },
    {
      version: 50,
      name: "clips-public-organization-default",
      // Earlier releases persisted the old private default into org rows.
      // Normalize that state once; the org setting remains an explicit override.
      // guard:allow-unscoped — startup migration normalizes legacy defaults across organizations.
      sql: [
        `UPDATE workspaces SET default_visibility = 'public' WHERE default_visibility = 'private' AND updated_at = created_at`,
        `UPDATE organization_settings SET default_visibility = 'public' WHERE default_visibility = 'private' AND updated_at = created_at`,
      ].join("; "),
    },
    {
      version: 51,
      name: "recording-agent-views",
      sql: [
        `CREATE TABLE IF NOT EXISTS recording_agent_views (
          id TEXT PRIMARY KEY,
          recording_id TEXT NOT NULL,
          agent_key TEXT NOT NULL,
          agent_label TEXT,
          view_session_id TEXT NOT NULL,
          first_seen_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          last_seen_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          request_count INTEGER NOT NULL DEFAULT 1
        )`,
        `CREATE UNIQUE INDEX IF NOT EXISTS recording_agent_views_session_unique_idx ON recording_agent_views (recording_id, agent_key, view_session_id)`,
        `CREATE INDEX IF NOT EXISTS recording_agent_views_recording_idx ON recording_agent_views (recording_id, last_seen_at)`,
      ].join("; "),
    },
    {
      version: 52,
      name: "recording-loom-import-claim-lease",
      sql: [
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS loom_import_claim_id TEXT`,
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS loom_import_claimed_at TEXT`,
      ].join("; "),
    },
    {
      version: 53,
      name: "recording-upload-lease",
      // Grant every pre-lease in-progress recording one full lease horizon so
      // the reaper can reach rows the old session-keyed sweeps could never
      // select. Backfilling `updated_at` instead would hand a live upload an
      // already-expired lease and reap it before its next chunk lands, so
      // pre-lease rows get the same horizon any other row gets. Long-stranded
      // rows are terminated one horizon after this runs.
      // Idempotent: the UPDATE only touches NULL leases.
      // guard:allow-unscoped — startup migration backfills every owner's rows.
      sql: [
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS upload_lease_expires_at TEXT`,
        `CREATE INDEX IF NOT EXISTS recordings_upload_lease_idx ON recordings (status, upload_lease_expires_at)`,
        `UPDATE recordings SET upload_lease_expires_at = '${uploadLeaseExpiry()}' WHERE upload_lease_expires_at IS NULL AND status IN ('uploading', 'processing')`,
      ].join("; "),
    },
    {
      version: 54,
      name: "recording-upload-attempt-fence",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS upload_attempt_id TEXT`,
    },
    {
      version: 55,
      name: "recording-upload-generation-fence",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS upload_generation_id TEXT`,
    },
    {
      version: 56,
      name: "recording-agent-views-user-agent",
      sql: `ALTER TABLE recording_agent_views ADD COLUMN IF NOT EXISTS user_agent TEXT`,
    },
    {
      version: 57,
      name: "recording-agent-views-clear-placeholder-label",
      // Rows written before the user-agent column stored the literal placeholder
      // 'Agent' for any agent the user-agent patterns could not name, which is
      // indistinguishable from an agent that really is called "Agent". NULL is
      // the one value that means "we don't know", so unnamed history renders as
      // unknown too.
      // guard:allow-unscoped — startup migration normalizes a legacy placeholder across all rows.
      sql: `UPDATE recording_agent_views SET agent_label = NULL WHERE agent_label = 'Agent'`,
    },
    {
      version: 58,
      name: "recording-playback-positions",
      sql: `CREATE TABLE IF NOT EXISTS recording_playback_positions (
      id TEXT PRIMARY KEY,
      recording_id TEXT NOT NULL,
      viewer_key TEXT NOT NULL,
      viewer_email TEXT,
      position_ms INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS recording_playback_positions_recording_viewer_key_unique_idx
      ON recording_playback_positions (recording_id, viewer_key)`,
    },
    {
      version: 59,
      name: "backfill-recording-org-id",
      sql: `CREATE TABLE IF NOT EXISTS clips_backfill_leases (
        lease_key TEXT PRIMARY KEY,
        holder TEXT NOT NULL,
        expires_at BIGINT NOT NULL
      )`,
    },
    {
      version: 60,
      name: "backfill-legacy-clips-tables",
      // Run-only: this copies legacy rows forward in a way SQL alone cannot
      // express. It used to sit in the plugin body and re-ran on every cold
      // start; nothing writes the legacy tables any more, so it is a one-time
      // historical migration and belongs here. A throw leaves it unrecorded
      // and it retries on the next boot.
      sql: {},
      run: backfillLegacyClipsTables,
    },
    {
      version: 61,
      name: "sync-workspaces-to-organizations",
      sql: {},
      run: syncWorkspacesToOrganizations,
    },
    {
      version: 62,
      name: "retype-boolean-columns-postgres",
      sql: {},
      run: retypeBooleanColumnsOnPostgres,
    },
    {
      version: 63,
      name: "recording-org-id-backfill-lease-table",
      sql: `CREATE TABLE IF NOT EXISTS clips_backfill_leases (
        lease_key TEXT PRIMARY KEY,
        holder TEXT NOT NULL,
        expires_at BIGINT NOT NULL
      )`,
    },
    {
      version: 64,
      name: "recording-transcripts-failure-code",
      sql: `ALTER TABLE recording_transcripts ADD COLUMN failure_code TEXT`,
    },
    {
      version: 65,
      name: "recording-media-updated-at",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS media_updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)`,
    },
    {
      version: 66,
      name: "recording-comment-mentions",
      sql: `ALTER TABLE recording_comments ADD COLUMN IF NOT EXISTS mentions_json TEXT`,
    },
    {
      version: 67,
      name: "clips-transactional-email-sql-store",
      sql: [
        `CREATE TABLE IF NOT EXISTS clips_transactional_email_jobs (
          logical_key TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          state TEXT NOT NULL,
          recipient TEXT NOT NULL,
          recording_ids_json TEXT NOT NULL,
          share_id TEXT,
          requested_by TEXT,
          month TEXT,
          generated_summary TEXT,
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          ai_dispatched_at TEXT,
          ai_claimed_by TEXT,
          ready_at TEXT,
          sending_at TEXT,
          sent_at TEXT,
          cancelled_at TEXT,
          failed_at TEXT,
          last_error TEXT,
          lease_until TEXT,
          lease_token TEXT
        )`,
        `CREATE INDEX IF NOT EXISTS clips_transactional_email_jobs_state_created_idx ON clips_transactional_email_jobs (state, created_at)`,
        `CREATE TABLE IF NOT EXISTS clips_transactional_email_configs (
          id TEXT PRIMARY KEY,
          config_json TEXT NOT NULL
        )`,
      ].join("; "),
    },
    {
      version: 68,
      name: "recording-thumbnail-status",
      sql: [
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS thumbnail_status TEXT`,
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS thumbnail_failure_reason TEXT`,
        `CREATE INDEX IF NOT EXISTS recordings_thumbnail_status_idx ON recordings (status, thumbnail_status)`,
      ].join("; "),
    },
    {
      version: 69,
      name: "clips-meeting-end-reason",
      sql: `ALTER TABLE clips_meetings ADD COLUMN IF NOT EXISTS end_reason TEXT`,
    },
    {
      version: 70,
      name: "clips-backfill-leases-expires-at-bigint",
      sql: `
        -- guard:allow-destructive-ddl — widen legacy int4 timestamp storage to preserve Date.now() values
        ALTER TABLE clips_backfill_leases ALTER COLUMN expires_at TYPE BIGINT
      `,
    },
    {
      version: 71,
      name: "share-tables-notified-at",
      sql: `
        ALTER TABLE IF EXISTS recording_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS clips_meeting_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS clips_dictation_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS clips_vocabulary_shares ADD COLUMN IF NOT EXISTS notified_at TEXT;
        ALTER TABLE IF EXISTS calendar_account_shares ADD COLUMN IF NOT EXISTS notified_at TEXT
      `,
    },
    {
      version: 72,
      name: "clips-intake-sessions",
      sql: `CREATE TABLE IF NOT EXISTS clips_intake_sessions (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        recording_id TEXT,
        status TEXT NOT NULL DEFAULT 'open',
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE INDEX IF NOT EXISTS clips_intake_sessions_expires_idx
        ON clips_intake_sessions (status, expires_at)`,
    },
    {
      version: 73,
      name: "recording-browser-diagnostics-interaction-events",
      sql: `ALTER TABLE recording_browser_diagnostics ADD COLUMN IF NOT EXISTS interaction_events_json TEXT NOT NULL DEFAULT '[]'`,
    },
    {
      version: 74,
      name: "recording-failure-codes-platform",
      sql: `
        ALTER TABLE recordings ADD COLUMN IF NOT EXISTS failure_code TEXT;
        ALTER TABLE recordings ADD COLUMN IF NOT EXISTS recording_platform TEXT;
      `,
    },
    {
      version: 75,
      name: "recording-failure-backfill-cursor",
      sql: `ALTER TABLE clips_backfill_leases ADD COLUMN IF NOT EXISTS cursor_id TEXT`,
    },
    {
      version: 76,
      name: "recording-failure-backfill-completion",
      sql: `ALTER TABLE clips_backfill_leases ADD COLUMN IF NOT EXISTS completed_at TEXT`,
    },
    {
      version: 77,
      name: "recording-share-password-version",
      // guard:allow-unscoped — initializes each row from its existing token scope.
      // Keep the DDL atomic; the migration runner splits SQL on semicolons.
      sql: `
        DO 'BEGIN
          EXECUTE ''ALTER TABLE recordings ADD COLUMN IF NOT EXISTS share_password_version TEXT'';
          EXECUTE ''UPDATE recordings
            SET share_password_version = ''''legacy:'''' || updated_at
            WHERE share_password_version IS NULL'';
          EXECUTE ''ALTER TABLE recordings ALTER COLUMN share_password_version SET DEFAULT ''''initial'''''';
          EXECUTE ''ALTER TABLE recordings ALTER COLUMN share_password_version SET NOT NULL'';
          EXECUTE format(
            ''CREATE OR REPLACE FUNCTION public.clips_recordings_rotate_share_password_version()
              RETURNS trigger
              LANGUAGE plpgsql
              AS %L'',
            $function$BEGIN
              IF NEW.password IS DISTINCT FROM OLD.password THEN
                NEW.share_password_version := ''password-change:'' || COALESCE(NEW.share_password_version, OLD.share_password_version, ''initial'');
              END IF;
              RETURN NEW;
            END;$function$
          );
          BEGIN
            EXECUTE ''CREATE TRIGGER clips_recordings_rotate_share_password_version
              BEFORE UPDATE OF password ON public.recordings
              FOR EACH ROW
              EXECUTE FUNCTION public.clips_recordings_rotate_share_password_version()'';
          EXCEPTION WHEN duplicate_object THEN
            NULL;
          END;
        END';
      `,
    },
    {
      version: 78,
      name: "recording-kind-screenshots",
      // Additive. Existing rows are videos; `image_url` stays NULL for videos.
      sql: [
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'video'`,
        `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS image_url TEXT`,
      ].join("; "),
    },
    {
      version: 79,
      name: "screenshot-base-image",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS base_image_url TEXT`,
    },
    {
      version: 80,
      name: "recording-waiting-storage-lease",
      // Rows parked for storage were saved with no lease, which the reaper
      // never selects, so they waited forever. Idempotent: NULL leases only.
      // guard:allow-unscoped — startup migration backfills every owner's rows.
      sql: `UPDATE recordings SET upload_lease_expires_at = '${waitingStorageLeaseExpiry()}' WHERE upload_lease_expires_at IS NULL AND status = 'uploading' AND failure_reason IS NOT NULL`,
    },
    {
      version: 81,
      name: "recording-context-items",
      // Additive. Mirrors `recordingContextItems` in server/db/schema.ts; keep
      // the partial unique index predicate identical to the schema's.
      sql: `CREATE TABLE IF NOT EXISTS recording_context_items (
        id TEXT PRIMARY KEY,
        recording_id TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'screen_history',
        label TEXT,
        requested_seconds INTEGER NOT NULL,
        original_started_at TEXT NOT NULL,
        original_ended_at TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        status TEXT NOT NULL,
        media_recording_id TEXT,
        duration_ms INTEGER,
        width INTEGER,
        height INTEGER,
        error TEXT,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS recording_context_items_active_recording_unique_idx
        ON recording_context_items (recording_id)
        WHERE status <> 'removed';
      CREATE INDEX IF NOT EXISTS recording_context_items_pending_idx
        ON recording_context_items (created_at)
        WHERE status = 'pending'`,
    },
    {
      version: 82,
      name: "recording-context-pending-footage",
      // Additive. Mirrors `pendingMediaRecordingId` in server/db/schema.ts.
      sql: `ALTER TABLE recording_context_items ADD COLUMN IF NOT EXISTS pending_media_recording_id TEXT`,
    },
    {
      version: 83,
      name: "recording-context-footage-indexes",
      // Additive. The in-use check looks up items by either footage column.
      // Mirrors the indexes on `recordingContextItems` in server/db/schema.ts.
      sql: `CREATE INDEX IF NOT EXISTS recording_context_items_media_recording_idx
        ON recording_context_items (media_recording_id);
      CREATE INDEX IF NOT EXISTS recording_context_items_pending_media_recording_idx
        ON recording_context_items (pending_media_recording_id)`,
    },
    {
      version: 84,
      name: "recording-context-captured-device",
      // Additive. Mirrors `capturedDeviceId` in server/db/schema.ts. NULL rows
      // predate device scoping and stay visible to every device's queue.
      sql: `ALTER TABLE recording_context_items ADD COLUMN IF NOT EXISTS captured_device_id TEXT`,
    },
    {
      version: 85,
      name: "clips-dictation-cleanup-version",
      sql: [
        `ALTER TABLE IF EXISTS dictations ADD COLUMN IF NOT EXISTS cleanup_version BIGINT NOT NULL DEFAULT 0`,
        `ALTER TABLE IF EXISTS clips_dictations ADD COLUMN IF NOT EXISTS cleanup_version BIGINT NOT NULL DEFAULT 0`,
      ].join("; "),
    },
    {
      version: 86,
      name: "recording-browser-diagnostics-app-activity",
      // Additive. Mirrors `appActivitySummaryJson` and `appActivityBlobJson`
      // in server/db/schema.ts.
      sql: [
        `ALTER TABLE recording_browser_diagnostics ADD COLUMN IF NOT EXISTS app_activity_summary_json TEXT`,
        `ALTER TABLE recording_browser_diagnostics ADD COLUMN IF NOT EXISTS app_activity_blob_json TEXT`,
      ].join("; "),
    },
    {
      version: 87,
      name: "clips-hosted-clip-allowances",
      sql: `CREATE TABLE IF NOT EXISTS clips_hosted_clip_allowances (
        recording_id TEXT PRIMARY KEY,
        identity_key TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('reserved', 'consumed', 'released')),
        ip_prefix TEXT,
        quota_bytes BIGINT NOT NULL DEFAULT 0 CHECK (quota_bytes >= 0),
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        consumed_at TEXT,
        released_at TEXT
      );
      CREATE INDEX IF NOT EXISTS clips_hosted_allowances_identity_created_idx
        ON clips_hosted_clip_allowances (identity_key, created_at);
      CREATE INDEX IF NOT EXISTS clips_hosted_allowances_user_created_idx
        ON clips_hosted_clip_allowances (user_id, created_at);
      CREATE INDEX IF NOT EXISTS clips_hosted_allowances_ip_created_idx
        ON clips_hosted_clip_allowances (ip_prefix, created_at);
      CREATE INDEX IF NOT EXISTS clips_hosted_allowances_created_idx
        ON clips_hosted_clip_allowances (created_at)`,
    },
    {
      version: 88,
      name: "clips-recording-storage-mode",
      sql: `ALTER TABLE recordings
        ADD COLUMN IF NOT EXISTS storage_mode TEXT
        CHECK (storage_mode IN ('own', 'hosted'))`,
    },
    {
      version: 89,
      name: "recording-transcripts-source",
      // Additive. Mirrors `source` on `recordingTranscripts` in server/db/schema.ts.
      sql: `ALTER TABLE recording_transcripts ADD COLUMN IF NOT EXISTS source TEXT`,
    },
    {
      version: 90,
      name: "recording-transcripts-import-id",
      // Additive. Mirrors `importId` on `recordingTranscripts` in server/db/schema.ts.
      sql: `ALTER TABLE recording_transcripts ADD COLUMN IF NOT EXISTS import_id TEXT`,
    },
    {
      version: 91,
      name: "recording-context-capture-audio",
      // Nullable so existing requests can fall back to their originating device.
      sql: `ALTER TABLE recording_context_items ADD COLUMN IF NOT EXISTS include_microphone BOOLEAN;
      ALTER TABLE recording_context_items ADD COLUMN IF NOT EXISTS include_system_audio BOOLEAN`,
    },
    {
      version: 92,
      name: "recording-transcript-versions",
      // Mirrors `recordingTranscriptVersions` in server/db/schema.ts.
      sql: `CREATE TABLE IF NOT EXISTS recording_transcript_versions (
        id TEXT PRIMARY KEY,
        recording_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        language TEXT NOT NULL,
        segments_json TEXT NOT NULL,
        full_text TEXT NOT NULL,
        status TEXT NOT NULL,
        source TEXT,
        import_id TEXT,
        reason TEXT NOT NULL,
        replaced_by TEXT,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE INDEX IF NOT EXISTS recording_transcript_versions_recording_created_idx
        ON recording_transcript_versions (recording_id, created_at)`,
    },
    {
      version: 93,
      name: "meeting-capture-stop-revision",
      sql: `ALTER TABLE clips_meetings ADD COLUMN IF NOT EXISTS capture_stop_revision INTEGER NOT NULL DEFAULT 0`,
    },
    {
      version: 94,
      name: "recording-agent-frames",
      // Additive. Mirrors `recordingAgentFrames` in server/db/schema.ts.
      sql: `CREATE TABLE IF NOT EXISTS recording_agent_frames (
        id TEXT PRIMARY KEY,
        recording_id TEXT NOT NULL,
        at_ms INTEGER NOT NULL,
        media_key TEXT NOT NULL,
        storage_url TEXT NOT NULL,
        storage_provider TEXT NOT NULL,
        storage_id TEXT,
        size_bytes INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS recording_agent_frames_recording_at_unique_idx
        ON recording_agent_frames (recording_id, at_ms)`,
    },
    {
      version: 95,
      name: "recording-content-bindings",
      // Mirrors `recordingContentBindings` in server/db/schema.ts. `state` has
      // no CHECK so later lifecycle states need no migration.
      sql: `CREATE TABLE IF NOT EXISTS recording_content_bindings (
        id TEXT PRIMARY KEY,
        recording_id TEXT NOT NULL,
        content_app TEXT NOT NULL,
        document_id TEXT NOT NULL,
        block_id TEXT,
        origin TEXT NOT NULL CHECK (origin IN ('upload', 'link')),
        state TEXT NOT NULL DEFAULT 'active',
        state_changed_at TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS recording_content_bindings_recording_document_unique_idx
        ON recording_content_bindings (recording_id, content_app, document_id);
      CREATE INDEX IF NOT EXISTS recording_content_bindings_document_idx
        ON recording_content_bindings (content_app, document_id)`,
    },
    {
      version: 96,
      name: "recording-content-binding-upload-key",
      sql: `ALTER TABLE recording_content_bindings ADD COLUMN IF NOT EXISTS upload_key TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS recording_content_bindings_upload_key_unique_idx
        ON recording_content_bindings (content_app, document_id, created_by, upload_key)`,
    },
    {
      version: 97,
      name: "recording-content-binding-upload-file",
      sql: `ALTER TABLE recording_content_bindings ADD COLUMN IF NOT EXISTS upload_mime_type TEXT;
      ALTER TABLE recording_content_bindings ADD COLUMN IF NOT EXISTS upload_size_bytes BIGINT`,
    },
    {
      version: 98,
      name: "recording-content-binding-upload-start-failed",
      sql: `ALTER TABLE recording_content_bindings ADD COLUMN IF NOT EXISTS upload_start_failed_at TEXT`,
    },
    mediaCleanupMigration,
    {
      version: 100,
      name: "recording-source-head-sha256",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS source_head_sha256 TEXT;
      CREATE INDEX IF NOT EXISTS recordings_source_head_idx
        ON recordings (source_head_sha256) WHERE source_head_sha256 IS NOT NULL`,
    },
    {
      version: 101,
      name: "recording-comment-idempotency-key",
      sql: `ALTER TABLE recording_comments ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
      CREATE UNIQUE INDEX IF NOT EXISTS recording_comments_idempotency_key_unique_idx
        ON recording_comments (author_email, idempotency_key)`,
    },
    {
      version: 102,
      name: "recording-transcript-earlier-audio-removed-at",
      sql: `ALTER TABLE recording_transcripts ADD COLUMN IF NOT EXISTS earlier_audio_removed_at TEXT`,
    },
    {
      version: 103,
      name: "recording-rich-tracks",
      // Additive. Mirrors `recordings.mediaFormat`/`richManifestUrl`/`richBytes`
      // and `recordingTracks` in server/db/schema.ts.
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS media_format TEXT NOT NULL DEFAULT 'flat';
      ALTER TABLE recordings ADD COLUMN IF NOT EXISTS rich_manifest_url TEXT;
      ALTER TABLE recordings ADD COLUMN IF NOT EXISTS rich_bytes BIGINT NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS recording_tracks (
        id TEXT PRIMARY KEY,
        recording_id TEXT NOT NULL,
        track TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        url TEXT NOT NULL,
        content_type TEXT NOT NULL,
        bytes BIGINT NOT NULL DEFAULT 0,
        start_ms INTEGER NOT NULL DEFAULT 0,
        end_ms INTEGER NOT NULL DEFAULT 0,
        complete BOOLEAN NOT NULL DEFAULT FALSE,
        meta_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
        updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
      );
      CREATE UNIQUE INDEX IF NOT EXISTS recording_tracks_recording_track_unique_idx
        ON recording_tracks (recording_id, track)`,
    },
    {
      version: 104,
      name: "recording-made-by",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS made_by TEXT;
      ALTER TABLE recordings ADD COLUMN IF NOT EXISTS made_by_agent TEXT`,
    },
    {
      version: 105,
      name: "calendar-enabled-calendars",
      sql: `ALTER TABLE calendar_accounts ADD COLUMN IF NOT EXISTS enabled_calendar_ids_json TEXT;
      ALTER TABLE calendar_events ADD COLUMN IF NOT EXISTS calendar_id TEXT`,
    },
    {
      version: 108,
      name: "organization-enforce-default-visibility",
      sql: `ALTER TABLE organization_settings ADD COLUMN IF NOT EXISTS enforce_default_visibility BOOLEAN NOT NULL DEFAULT FALSE`,
    },
    {
      version: 106,
      name: "recording-comments-copy-to-review-kit",
      sql: {},
      run: async () => {},
    },
    {
      version: 107,
      name: "recording-comments-copy-to-review-kit-again",
      sql: {},
      run: async () => {},
    },
    {
      version: 109,
      name: "recording-comments-add-missing-to-review-kit",
      sql: {},
      run: async () => {},
    },
    {
      version: 110,
      name: "recording-capture-metadata",
      sql: `ALTER TABLE recordings ADD COLUMN IF NOT EXISTS capture_metadata_json TEXT`,
    },
    captureTablesMigrationEntry,
    captureSessionPendingOutcomeEntry,
    captureMarkersMigrationEntry,
    searchIndexMigration(recordingSearchIndex, {
      version: 114,
      name: "search-index-recordings",
    }),
    searchIndexMigration(transcriptSearchIndex, {
      version: 115,
      name: "search-index-recording-transcripts",
    }),
    searchIndexMigration(meetingSearchIndex, {
      version: 116,
      name: "search-index-meetings",
    }),
    semanticSearchMigration(recordingSearchIndex, {
      version: 117,
      name: "search-embeddings-recordings",
    }),
    semanticSearchMigration(transcriptSearchIndex, {
      version: 118,
      name: "search-embeddings-recording-transcripts",
    }),
    semanticSearchMigration(meetingSearchIndex, {
      version: 119,
      name: "search-embeddings-meetings",
    }),
    semanticVectorStoreMigration({
      version: 120,
      name: "search-vectors-1024",
    }),
    viewerCopyMigration,
    {
      version: 122,
      name: "clips-brain-export-discovery",
      // Clips can boot before core creates application_state. Keep this
      // migration pending until the index can actually be built.
      run: async (exec) => {
        const { rows } = await exec.execute(
          "SELECT to_regclass('application_state') IS NOT NULL AS ready",
        );
        if (!rows[0]?.ready) return deferMigration();
      },
      sql: `CREATE INDEX IF NOT EXISTS clips_brain_export_discovery_idx
        ON application_state (updated_at, key, session_id)
        WHERE key LIKE 'clips-brain-export-%'`,
    },
  ]),
  { table: "clips_migrations" },
);

async function syncWorkspacesToOrganizations(): Promise<MigrationRunResult> {
  const exec = getDbExec();

  const hasTable = async (name: string): Promise<boolean> => {
    try {
      const r = await exec.execute({
        sql: `SELECT 1 FROM information_schema.tables WHERE table_name = $1 LIMIT 1`,
        args: [name],
      });
      return (r.rows?.length ?? 0) > 0;
    } catch {
      return false;
    }
  };

  if (
    !(await hasTable("workspaces")) ||
    !(await hasTable("organizations")) ||
    !(await hasTable("org_members")) ||
    !(await hasTable("organization_settings"))
  ) {
    // As a tracked migration this must NOT be recorded as applied when the
    // framework's org tables simply have not been created yet — recording it
    // would mean the sync never runs and historical workspaces never become
    // organizations. Deferring leaves the entry pending so the next boot
    // retries it, without logging a startup failure.
    return deferMigration();
  }

  // 1) Copy workspaces → organizations. Use the workspace id as the org id
  //    so every downstream FK (`spaces.workspace_id`, `recordings.workspace_id`,
  //    etc.) already points at the right org without a remap. The framework
  //    `organizations` table has a simple shape: id, name, created_by, created_at.
  // guard:allow-unscoped — schema migration backfill — system-level by design
  try {
    await exec.execute(`
      INSERT INTO organizations (id, name, created_by, created_at)
      SELECT
        w.id,
        w.name,
        w.owner_email,
        EXTRACT(EPOCH FROM COALESCE(w.created_at::TIMESTAMPTZ, NOW())) * 1000
      FROM workspaces w
      WHERE NOT EXISTS (SELECT 1 FROM organizations o WHERE o.id = w.id)
    `);
  } catch (err) {
    console.warn(
      `[db] workspaces → organizations sync failed:`,
      (err as Error)?.message ?? err,
    );
  }

  // 2) Copy workspaces → organization_settings (brand fields sidecar).
  // guard:allow-unscoped — schema migration backfill — system-level by design
  try {
    await exec.execute(`
      INSERT INTO organization_settings (organization_id, brand_color, brand_logo_url, default_visibility, created_at, updated_at)
      SELECT w.id, w.brand_color, w.brand_logo_url, w.default_visibility, w.created_at, w.updated_at
      FROM workspaces w
      WHERE NOT EXISTS (
        SELECT 1 FROM organization_settings os WHERE os.organization_id = w.id
      )
    `);
  } catch (err) {
    console.warn(
      `[db] workspaces → organization_settings sync failed:`,
      (err as Error)?.message ?? err,
    );
  }

  try {
    await exec.execute(`
      INSERT INTO org_members (id, org_id, email, role, joined_at)
      SELECT
        'ownr-' || w.id,
        w.id,
        w.owner_email,
        'admin',
        EXTRACT(EPOCH FROM NOW()) * 1000
      FROM workspaces w
      WHERE NOT EXISTS (
        SELECT 1 FROM org_members m
        WHERE m.org_id = w.id AND LOWER(m.email) = LOWER(w.owner_email)
      )
    `);
  } catch (err) {
    console.warn(
      `[db] workspace owners → org_members sync failed:`,
      (err as Error)?.message ?? err,
    );
  }

  try {
    await exec.execute(`
      INSERT INTO org_members (id, org_id, email, role, joined_at)
      SELECT
        wm.id,
        wm.workspace_id,
        wm.email,
        CASE WHEN wm.role = 'admin' THEN 'admin' ELSE 'member' END,
        EXTRACT(EPOCH FROM NOW()) * 1000
      FROM workspace_members wm
      WHERE NOT EXISTS (
        SELECT 1 FROM org_members m
        WHERE m.org_id = wm.workspace_id AND LOWER(m.email) = LOWER(wm.email)
      )
    `);
  } catch (err) {
    console.warn(
      `[db] workspace_members → org_members sync failed:`,
      (err as Error)?.message ?? err,
    );
  }

  try {
    await exec.execute(`
      INSERT INTO org_invitations (id, org_id, email, invited_by, created_at, status)
      SELECT
        i.id,
        i.workspace_id,
        i.email,
        i.invited_by,
        EXTRACT(EPOCH FROM NOW()) * 1000,
        CASE WHEN i.accepted_at IS NOT NULL THEN 'accepted' ELSE 'pending' END
      FROM invites i
      WHERE NOT EXISTS (
        SELECT 1 FROM org_invitations x WHERE x.id = i.id
      )
    `);
  } catch (err) {
    console.warn(
      `[db] invites → org_invitations sync failed:`,
      (err as Error)?.message ?? err,
    );
  }

  try {
    await exec.execute(`
      INSERT INTO settings (key, value, updated_at)
      SELECT
        'u:' || LOWER(sub.email) || ':active-org-id',
        '{"orgId":"' || sub.org_id || '"}',
        EXTRACT(EPOCH FROM NOW()) * 1000
      FROM (
        SELECT DISTINCT ON (LOWER(email)) email, org_id
        FROM org_members
        ORDER BY LOWER(email), joined_at DESC
      ) sub
      WHERE NOT EXISTS (
        SELECT 1 FROM settings s
        WHERE s.key = 'u:' || LOWER(sub.email) || ':active-org-id'
      )
    `);
  } catch (err) {
    console.warn(
      `[db] active-org-id user-setting backfill failed:`,
      (err as Error)?.message ?? err,
    );
  }
}

function assertSafeIdentifier(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`Unsafe SQL identifier: ${name}`);
  }
  return name;
}

async function tableExists(name: string): Promise<boolean> {
  const exec = getDbExec();
  assertSafeIdentifier(name);

  try {
    const result = await exec.execute({
      sql: `SELECT 1 FROM information_schema.tables WHERE table_name = $1 LIMIT 1`,
      args: [name],
    });
    return (result.rows?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

async function tableHasColumns(
  name: string,
  columns: readonly string[],
): Promise<boolean> {
  const exec = getDbExec();
  assertSafeIdentifier(name);

  if (!(await tableExists(name))) return false;

  try {
    const result = await exec.execute({
      sql: `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
      args: [name],
    });
    const present = new Set(
      (result.rows as Array<{ column_name?: string }>).map(
        (row) => row.column_name,
      ),
    );
    return columns.every((column) => present.has(column));
  } catch {
    return false;
  }
}

async function backfillLegacyClipsTables(): Promise<void> {
  const exec = getDbExec();

  const meetingColumns = [
    "id",
    "organization_id",
    "title",
    "scheduled_start",
    "scheduled_end",
    "actual_start",
    "actual_end",
    "platform",
    "join_url",
    "calendar_event_id",
    "recording_id",
    "user_notes_md",
    "transcript_status",
    "summary_md",
    "bullets_json",
    "action_items_json",
    "source",
    "reminder_fired_at",
    "created_at",
    "updated_at",
    "archived_at",
    "trashed_at",
    "owner_email",
    "org_id",
    "visibility",
  ] as const;
  const shareColumns = [
    "id",
    "resource_id",
    "principal_type",
    "principal_id",
    "role",
    "created_by",
    "created_at",
  ] as const;
  const dictationColumns = [
    "id",
    "full_text",
    "cleaned_text",
    "duration_ms",
    "audio_url",
    "source",
    "target_app",
    "started_at",
    "created_at",
    "updated_at",
    "owner_email",
    "org_id",
    "visibility",
  ] as const;

  // guard:allow-unscoped — additive schema backfill from legacy Clips table.
  try {
    if (
      (await tableHasColumns("meetings", meetingColumns)) &&
      (await tableHasColumns("clips_meetings", meetingColumns))
    ) {
      const cols = meetingColumns.join(", ");
      await exec.execute(`
        INSERT INTO clips_meetings (${cols})
        SELECT ${cols}
        FROM meetings m
        WHERE NOT EXISTS (
          SELECT 1 FROM clips_meetings cm WHERE cm.id = m.id
        )
      `);
    }
  } catch (err) {
    console.warn(
      "[db] legacy meetings → clips_meetings backfill failed:",
      (err as Error)?.message ?? err,
    );
  }

  // guard:allow-unscoped — additive schema backfill from legacy Clips shares.
  try {
    if (
      (await tableHasColumns("meeting_shares", shareColumns)) &&
      (await tableHasColumns("clips_meeting_shares", shareColumns)) &&
      (await tableExists("clips_meetings"))
    ) {
      const cols = shareColumns.join(", ");
      await exec.execute(`
        INSERT INTO clips_meeting_shares (${cols})
        SELECT ${cols}
        FROM meeting_shares s
        WHERE EXISTS (
          SELECT 1 FROM clips_meetings cm WHERE cm.id = s.resource_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM clips_meeting_shares cms WHERE cms.id = s.id
        )
      `);
    }
  } catch (err) {
    console.warn(
      "[db] legacy meeting_shares → clips_meeting_shares backfill failed:",
      (err as Error)?.message ?? err,
    );
  }

  // guard:allow-unscoped — additive schema backfill from legacy Clips table.
  try {
    if (
      (await tableHasColumns("dictations", dictationColumns)) &&
      (await tableHasColumns("clips_dictations", dictationColumns))
    ) {
      const cols = dictationColumns.join(", ");
      await exec.execute(`
        INSERT INTO clips_dictations (${cols})
        SELECT ${cols}
        FROM dictations d
        WHERE NOT EXISTS (
          SELECT 1 FROM clips_dictations cd WHERE cd.id = d.id
        )
      `);
    }
  } catch (err) {
    console.warn(
      "[db] legacy dictations → clips_dictations backfill failed:",
      (err as Error)?.message ?? err,
    );
  }

  // guard:allow-unscoped — additive schema backfill from legacy Clips shares.
  try {
    if (
      (await tableHasColumns("dictation_shares", shareColumns)) &&
      (await tableHasColumns("clips_dictation_shares", shareColumns)) &&
      (await tableExists("clips_dictations"))
    ) {
      const cols = shareColumns.join(", ");
      await exec.execute(`
        INSERT INTO clips_dictation_shares (${cols})
        SELECT ${cols}
        FROM dictation_shares s
        WHERE EXISTS (
          SELECT 1 FROM clips_dictations cd WHERE cd.id = s.resource_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM clips_dictation_shares cds WHERE cds.id = s.id
        )
      `);
    }
  } catch (err) {
    console.warn(
      "[db] legacy dictation_shares → clips_dictation_shares backfill failed:",
      (err as Error)?.message ?? err,
    );
  }
}

/**
 * The migration list above is the authoritative source for tables, indexes,
 * and data transforms. `ensureAdditiveColumns` runs after it (and after the
 * other startup backfills) as a belt-and-braces safety net: a column added to
 * schema.ts without a matching hand-written ALTER migration silently 500s
 * every query touching a pre-existing production table. It only ever adds
 * missing columns — never drops, renames, or retypes anything — and any
 * failure here is logged and swallowed so it can never fail boot.
 */
export default async (nitroApp: any): Promise<void> => {
  await migrations(nitroApp);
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
  scheduleRecordingOrgIdBackfill();

  registerEvent({
    name: "clip.created",
    description:
      "A new screen recording (clip) was created and is ready to view.",
    payloadSchema: z.object({
      clipId: z.string(),
      title: z.string().optional(),
      createdBy: z.string().optional(),
      duration: z.number().optional(),
      url: z.string().optional(),
    }) as any,
  });

  registerEvent({
    name: "clip.shared",
    description:
      "A clip's organization was shared with a new member via invite.",
    payloadSchema: z.object({
      clipId: z.string().optional(),
      sharedWith: z.string(),
      sharedBy: z.string().optional(),
    }) as any,
  });

  registerEvent({
    name: "clip.viewed",
    description: "A clip was viewed by someone.",
    payloadSchema: z.object({
      clipId: z.string(),
      viewerEmail: z.string().nullable().optional(),
      viewedAt: z.string(),
    }) as any,
  });

  registerEvent({
    name: "calendar-synced",
    description:
      "Fires once per calendar account at the end of a successful sync-calendars run. Useful for UI toasts and downstream automations.",
    payloadSchema: z.object({
      accountId: z.string(),
      ownerEmail: z.string().nullable().optional(),
      eventCount: z.number(),
      meetingsCreated: z.number(),
      syncedAt: z.string(),
    }) as any,
  });
};
