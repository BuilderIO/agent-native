import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  getDbExec,
  getRuntimeDatabaseUrl,
  runMigrations,
  sql,
} from "@agent-native/core/db";
import { registerIdentityColumns } from "@agent-native/core/org";

import type { DatabaseFixtureHost } from "../../../../scripts/filmstrip-seed/database.ts";
import { enableCalendarCaptureFixture } from "../capture-fixture.js";

registerIdentityColumns([
  {
    table: "calendar_studio_tasks",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Calendar tasks belong to the user who created them.",
  },
  {
    table: "calendar_studio_agent_drafts",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Calendar drafts belong to the signed-in person reviewing them.",
  },
  {
    table: "calendar_studio_silent_prep_briefs",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Private prep briefs belong to the user who requested them.",
  },
  {
    table: "calendar_studio_scheduling_links",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Private scheduling links belong to the user who created them.",
  },
  {
    table: "calendar_studio_scheduling_bookings",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Scheduling bookings belong to the user who owns the link.",
  },
  {
    table: "calendar_studio_event_blocks",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Event block mappings belong to the user who created them.",
  },
  {
    table: "calendar_studio_calendar_event_block_rules",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason: "Calendar-pair blocking rules belong to the user who created them.",
  },
  {
    table: "calendar_studio_events",
    column: "organizer_email",
    emailChange: "retain",
    offboard: "retain",
    reason:
      "Organizer addresses come from provider event data; event ownership is tracked separately.",
  },
  {
    table: "calendar_studio_scheduling_bookings",
    column: "guest_email",
    emailChange: "retain",
    offboard: "retain",
    reason:
      "The external guest who booked; never the owner. The booking row itself is deleted through owner_email.",
  },
]);

export const runCalendarStudioMigrations = runMigrations(
  [
    {
      version: 1,
      name: "calendar-studio-calendars",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_calendars (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT 'blue',
          visible BOOLEAN NOT NULL DEFAULT true,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now(),
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_cal_owner_name_uq
          ON calendar_studio_calendars (owner_email, name);
        CREATE INDEX IF NOT EXISTS calendar_studio_cal_owner_created_idx
          ON calendar_studio_calendars (owner_email, created_at, name)
      `,
    },
    {
      version: 2,
      name: "calendar-studio-events",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_events (
          id TEXT PRIMARY KEY,
          calendar_id TEXT NOT NULL,
          title TEXT NOT NULL,
          start_at TEXT NOT NULL,
          end_at TEXT NOT NULL,
          all_day BOOLEAN NOT NULL DEFAULT false,
          location TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '',
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now(),
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_event_owner_start_idx
          ON calendar_studio_events (owner_email, start_at);
        CREATE INDEX IF NOT EXISTS calendar_studio_event_owner_calendar_start_idx
          ON calendar_studio_events (owner_email, calendar_id, start_at)
      `,
    },
    {
      version: 3,
      name: "calendar-studio-scheduling-links",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_scheduling_links (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          slug TEXT NOT NULL,
          availability_type TEXT NOT NULL,
          duration_minutes INTEGER NOT NULL,
          time_zone TEXT NOT NULL,
          one_off_start_at TEXT,
          one_off_end_at TEXT,
          weekly_availability JSONB NOT NULL DEFAULT '[]'::jsonb,
          description TEXT NOT NULL DEFAULT '',
          location TEXT NOT NULL DEFAULT '',
          is_active BOOLEAN NOT NULL DEFAULT true,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now(),
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_sched_owner_slug_uq
          ON calendar_studio_scheduling_links (owner_email, slug);
        CREATE INDEX IF NOT EXISTS calendar_studio_sched_owner_updated_idx
          ON calendar_studio_scheduling_links (owner_email, updated_at)
      `,
    },
    {
      version: 4,
      name: "calendar-studio-scheduling-bookings",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_scheduling_bookings (
          id TEXT PRIMARY KEY,
          scheduling_link_id TEXT NOT NULL,
          calendar_event_id TEXT NOT NULL,
          guest_name TEXT NOT NULL,
          guest_email TEXT NOT NULL,
          start_at TEXT NOT NULL,
          end_at TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_booking_owner_start_uq
          ON calendar_studio_scheduling_bookings (owner_email, start_at);
        CREATE INDEX IF NOT EXISTS calendar_studio_booking_owner_end_idx
          ON calendar_studio_scheduling_bookings (owner_email, end_at);
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_booking_event_uq
          ON calendar_studio_scheduling_bookings (calendar_event_id)
      `,
    },
    {
      version: 5,
      name: "calendar-studio-scheduling-link-expiration",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS expires_at TEXT
      `,
    },
    {
      version: 6,
      name: "calendar-studio-booking-management-token",
      sql: `
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS management_token_hash TEXT;
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_booking_management_token_uq
          ON calendar_studio_scheduling_bookings (management_token_hash)
          WHERE management_token_hash IS NOT NULL
      `,
    },
    {
      version: 7,
      name: "calendar-studio-event-color-id",
      sql: `
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS color_id TEXT
      `,
    },
    {
      version: 8,
      name: "calendar-studio-event-blocks",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_event_blocks (
          id TEXT PRIMARY KEY,
          source_event_id TEXT NOT NULL,
          destination_calendar_id TEXT NOT NULL,
          blocked_event_id TEXT NOT NULL,
          details TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_event_block_owner_source_destination_uq
          ON calendar_studio_event_blocks (owner_email, source_event_id, destination_calendar_id);
        CREATE INDEX IF NOT EXISTS calendar_studio_event_block_owner_source_idx
          ON calendar_studio_event_blocks (owner_email, source_event_id)
      `,
    },
    {
      version: 9,
      name: "calendar-studio-scheduling-booking-window",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS minimum_notice_minutes INTEGER;
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS maximum_window_days INTEGER;
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS booking_window_expanded BOOLEAN NOT NULL DEFAULT true;
        UPDATE calendar_studio_scheduling_links
          SET maximum_window_days = 28
          WHERE availability_type = 'recurring' AND maximum_window_days IS NULL
      `,
    },
    {
      version: 10,
      name: "calendar-studio-scheduling-single-use",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS single_use BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS first_booked_at TEXT;
        UPDATE calendar_studio_scheduling_links AS link
          SET first_booked_at = bookings.first_booked_at
          FROM (
            SELECT scheduling_link_id, owner_email, MIN(created_at) AS first_booked_at
            FROM calendar_studio_scheduling_bookings
            GROUP BY scheduling_link_id, owner_email
          ) AS bookings
          WHERE link.id = bookings.scheduling_link_id
            AND link.owner_email = bookings.owner_email
            AND link.first_booked_at IS NULL
      `,
    },
    {
      version: 11,
      name: "calendar-studio-scheduling-booking-reasons",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_scheduling_booking_changes (
          id TEXT PRIMARY KEY,
          scheduling_link_id TEXT NOT NULL,
          booking_id TEXT NOT NULL,
          action TEXT NOT NULL,
          reason TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_booking_change_owner_created_idx
          ON calendar_studio_scheduling_booking_changes (owner_email, created_at);
        CREATE INDEX IF NOT EXISTS calendar_studio_booking_change_link_created_idx
          ON calendar_studio_scheduling_booking_changes (scheduling_link_id, created_at)
      `,
    },
    {
      version: 12,
      name: "calendar-studio-scheduling-meeting-link",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS meeting_url TEXT NOT NULL DEFAULT ''
      `,
    },
    {
      version: 13,
      name: "calendar-studio-phone-booking",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS phone_call BOOLEAN NOT NULL DEFAULT false;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS guest_phone TEXT
      `,
    },
    {
      version: 14,
      name: "calendar-studio-booking-questions",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS booking_questions JSONB NOT NULL DEFAULT '[]'::jsonb;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS booking_question_answers JSONB NOT NULL DEFAULT '[]'::jsonb
      `,
    },
    {
      version: 15,
      name: "calendar-studio-avoid-conflicts",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS avoid_conflicts BOOLEAN NOT NULL DEFAULT true
      `,
    },
    {
      version: 16,
      name: "calendar-studio-booking-provider-event",
      sql: `
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_event_ref TEXT
      `,
    },
    {
      version: 17,
      name: "calendar-studio-scheduling-provider-destination",
      sql: `
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS provider_destination JSONB;
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS trashed_at TEXT;
        ALTER TABLE calendar_studio_scheduling_links
          ADD COLUMN IF NOT EXISTS trashed_original_slug TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_destination JSONB;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_status TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_failure TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_change_reason TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_lease_id TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_lease_until TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_event_id TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_input_hash TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_target_start_at TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_target_end_at TEXT;
        ALTER TABLE calendar_studio_scheduling_bookings
          ADD COLUMN IF NOT EXISTS provider_payload JSONB;
        CREATE TABLE IF NOT EXISTS calendar_studio_scheduling_cancellation_receipts (
          token_hash TEXT PRIMARY KEY, owner_email TEXT NOT NULL,
          link_id TEXT NOT NULL, cancelled_at TEXT NOT NULL, booking_snapshot JSONB,
          outcome TEXT NOT NULL DEFAULT 'cancelled', provider_input_hash TEXT
        )
      `,
    },
    {
      version: 18,
      name: "calendar-studio-hold-groups",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_hold_groups (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          duration_minutes INTEGER NOT NULL,
          is_recurring_availability BOOLEAN NOT NULL DEFAULT false,
          weekdays JSONB NOT NULL DEFAULT '[]'::jsonb,
          time_zone TEXT NOT NULL,
          time_ranges JSONB NOT NULL DEFAULT '[]'::jsonb,
          status TEXT NOT NULL DEFAULT 'active',
          calendar_id TEXT NOT NULL,
          visible BOOLEAN NOT NULL DEFAULT true,
          owner_email TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now(),
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_hold_group_owner_status_idx
          ON calendar_studio_hold_groups (owner_email, status)
      `,
    },
    {
      version: 19,
      name: "calendar-studio-calendar-event-block-rules",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_calendar_event_block_rules (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          source_calendar_id TEXT NOT NULL,
          destination_calendar_id TEXT NOT NULL,
          details TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT now(),
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_calendar_block_rule_owner_source_destination_uq
          ON calendar_studio_calendar_event_block_rules (owner_email, source_calendar_id, destination_calendar_id);
        ALTER TABLE calendar_studio_event_blocks
          ADD COLUMN IF NOT EXISTS source_calendar_id TEXT;
        CREATE INDEX IF NOT EXISTS calendar_studio_event_block_owner_source_calendar_destination_idx
          ON calendar_studio_event_blocks (owner_email, source_calendar_id, destination_calendar_id)
      `,
    },
    {
      version: 20,
      name: "calendar-studio-sync-states",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_sync_states (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          connection_id TEXT NOT NULL,
          calendar_id TEXT NOT NULL,
          -- guard:allow-plaintext-secret-column - Google Calendar incremental sync cursor (nextSyncToken), not a credential
          sync_token TEXT,
          updated_at TEXT NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS calendar_studio_sync_state_uq
          ON calendar_studio_sync_states (owner_email, connection_id, calendar_id)
      `,
    },
    {
      version: 21,
      name: "calendar-studio-sync-state-events",
      sql: `
        ALTER TABLE calendar_studio_sync_states
          ADD COLUMN IF NOT EXISTS events_json TEXT
      `,
    },
    {
      version: 22,
      name: "calendar-studio-event-write-stamps",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_event_write_stamps (
          owner_email TEXT NOT NULL,
          calendar_id TEXT NOT NULL,
          written_at BIGINT NOT NULL,
          PRIMARY KEY (owner_email, calendar_id)
        )
      `,
    },
    {
      version: 23,
      name: "calendar-studio-sync-state-revision",
      sql: `
        ALTER TABLE calendar_studio_sync_states
          ADD COLUMN IF NOT EXISTS revision TEXT NOT NULL DEFAULT 'legacy'
      `,
    },
    {
      version: 24,
      name: "calendar-studio-range-snapshots",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_range_snapshots (
          owner_email TEXT NOT NULL,
          range_key TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          saved_at TEXT NOT NULL,
          PRIMARY KEY (owner_email, range_key)
        )
      `,
    },
    {
      version: 25,
      name: "calendar-studio-push-channels",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_push_channels (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          calendar_id TEXT NOT NULL,
          connection_id TEXT NOT NULL,
          token_hash TEXT NOT NULL,
          resource_id TEXT,
          status TEXT NOT NULL,
          error_code TEXT,
          expires_at BIGINT,
          dirty_at BIGINT,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_push_channels_owner_idx
          ON calendar_studio_push_channels (owner_email, calendar_id)
      `,
    },
    {
      version: 26,
      name: "calendar-studio-provider-call-counts",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_provider_call_counts (
          action TEXT NOT NULL,
          owner_hash TEXT NOT NULL,
          range_hash TEXT NOT NULL,
          outcome TEXT NOT NULL,
          count BIGINT NOT NULL DEFAULT 0,
          PRIMARY KEY (action, owner_hash, range_hash, outcome)
        )
      `,
    },
    {
      version: 27,
      name: "calendar-studio-event-availability-visibility",
      sql: `
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS transparency TEXT;
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS visibility TEXT
      `,
    },
    {
      version: 28,
      name: "calendar-studio-event-attendees-rsvp",
      sql: `
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS attendees_json TEXT;
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS organizer_email TEXT;
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS organizer_display_name TEXT;
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS organizer_self BOOLEAN;
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS response_status TEXT
      `,
    },
    {
      version: 29,
      name: "calendar-studio-event-attachments",
      sql: `
        ALTER TABLE calendar_studio_events
          ADD COLUMN IF NOT EXISTS attachments_json TEXT
      `,
    },
    {
      version: 30,
      name: "calendar-studio-event-block-series",
      sql: `
        ALTER TABLE calendar_studio_event_blocks
          ADD COLUMN IF NOT EXISTS source_series_id TEXT;
        ALTER TABLE calendar_studio_event_blocks
          ADD COLUMN IF NOT EXISTS source_original_start_at TEXT;
        CREATE INDEX IF NOT EXISTS calendar_studio_event_block_owner_source_series_idx
          ON calendar_studio_event_blocks (owner_email, source_calendar_id, source_series_id, source_original_start_at)
      `,
    },
    {
      version: 31,
      name: "calendar-studio-silent-prep-briefs",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_silent_prep_briefs (
          owner_email TEXT NOT NULL,
          org_id TEXT NOT NULL,
          event_id TEXT NOT NULL,
          pending_request_id TEXT,
          pending_bot JSONB,
          pending_expires_at BIGINT,
          ready_request_id TEXT,
          ready_brief JSONB,
          PRIMARY KEY (owner_email, org_id, event_id)
        )
      `,
    },
    {
      version: 32,
      name: "calendar-studio-agent-drafts",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_agent_drafts (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          org_id TEXT NOT NULL,
          thread_id TEXT NOT NULL,
          expires_at BIGINT NOT NULL,
          chat_eligible BOOLEAN NOT NULL DEFAULT false,
          write_args JSONB NOT NULL
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_agent_draft_owner_thread_idx
          ON calendar_studio_agent_drafts (owner_email, org_id, thread_id, expires_at)
      `,
    },
    {
      version: 33,
      name: "calendar-studio-tasks",
      sql: `
        CREATE TABLE IF NOT EXISTS calendar_studio_tasks (
          id TEXT PRIMARY KEY,
          owner_email TEXT NOT NULL,
          title TEXT NOT NULL,
          details TEXT NOT NULL DEFAULT '',
          due_date TEXT,
          completed BOOLEAN NOT NULL DEFAULT false,
          created_at TEXT NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS calendar_studio_task_owner_created_idx
          ON calendar_studio_tasks (owner_email, created_at)
      `,
    },
  ],
  { table: "calendar_studio_migrations" },
);

export default async function calendarStudioDatabasePlugin(
  nitroApp: DatabaseFixtureHost,
): Promise<void> {
  // guard:allow-boot-data-work - Event reads and writes require the color column and block relation table.
  await runCalendarStudioMigrations(nitroApp);
  if (
    process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT === "local" &&
    process.env.HOST === "127.0.0.1" &&
    process.env.NITRO_HOST === "127.0.0.1"
  ) {
    const path = resolve("../../scripts/filmstrip-seed/database.ts");
    if (existsSync(path)) {
      const fixture = (await import(
        pathToFileURL(path).href
      )) as typeof import("../../../../scripts/filmstrip-seed/database.ts");
      const stop = await fixture.startDatabaseFilmstripFixture(
        "calendar-2",
        getRuntimeDatabaseUrl(),
        getDbExec,
        sql,
      );
      if (stop) {
        const disable = enableCalendarCaptureFixture();
        nitroApp?.hooks?.hook("close", async () => {
          disable();
          await stop();
        });
      }
    }
  }
}
