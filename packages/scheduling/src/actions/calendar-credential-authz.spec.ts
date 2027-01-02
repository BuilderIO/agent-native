import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { closeDbExec, createGetDb, getDbExec } from "@agent-native/core/db";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as schema from "../schema/index.js";
import { setSchedulingContext } from "../server/context.js";
import { registerCalendarProvider } from "../server/providers/registry.js";
import disconnectCalendar from "./disconnect-calendar.js";
import getEventType from "./get-event-type.js";
import listSelectedCalendars from "./list-selected-calendars.js";
import refreshBusyTimes from "./refresh-busy-times.js";
import setDestinationCalendar from "./set-destination-calendar.js";
import toggleSelectedCalendar from "./toggle-selected-calendar.js";

const OWNER_EMAIL = "owner@example.com";
const OUTSIDER_EMAIL = "outsider@example.com";
const CREDENTIAL_ID = "credential-owner-1";
const TEST_PROVIDER_KIND = "test_calendar_provider";

type SqlStatement = string | { sql: string; args?: unknown[] };

function postgresSql(sql: string): string {
  let index = 0;
  // raw-sql-ok: renumbers ? placeholders; no values enter the text
  return sql.replace(/\?/g, () => "$" + ++index);
}

async function execute(statement: SqlStatement) {
  if (typeof statement === "string")
    return getDbExec().execute(postgresSql(statement));
  return getDbExec().execute({
    ...statement,
    sql: postgresSql(statement.sql),
  });
}

const listCalendars = vi.fn(async () => [
  { externalId: "primary-cal", name: "Primary", primary: true },
  { externalId: "team-cal", name: "Team", primary: false },
]);

beforeAll(() => {
  registerCalendarProvider({
    kind: TEST_PROVIDER_KIND,
    label: "Test Calendar",
    startOAuth: async () => ({ authUrl: "https://example.test/auth" }),
    completeOAuth: async () => ({
      externalEmail: OWNER_EMAIL,
      calendars: [],
    }),
    listCalendars,
    getBusy: async () => [],
    createEvent: async () => ({ externalId: "event-1" }),
    updateEvent: async () => ({ iCalSequence: 1 }),
    deleteEvent: async () => {},
  });
});

let dbDir: string;
let currentUser: string | undefined;

beforeEach(async () => {
  listCalendars.mockClear();
  dbDir = mkdtempSync(join(tmpdir(), "scheduling-credential-authz-test-"));
  process.env.DATABASE_URL = `pglite:${dbDir}`;
  await execute(`
    CREATE TABLE scheduling_credentials (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      user_email TEXT,
      team_id TEXT,
      app_id TEXT,
      oauth_token_id TEXT,
      display_name TEXT,
      external_email TEXT,
      invalid BOOLEAN NOT NULL DEFAULT false,
      is_default BOOLEAN NOT NULL DEFAULT false,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  await execute(`
    CREATE TABLE selected_calendars (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      external_id TEXT NOT NULL,
      integration TEXT NOT NULL,
      event_type_id TEXT,
      created_at TEXT NOT NULL
    );
  `);
  await execute(`
    CREATE TABLE destination_calendars (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      integration TEXT NOT NULL,
      external_id TEXT NOT NULL,
      primary_email TEXT,
      event_type_id TEXT,
      created_at TEXT NOT NULL
    );
  `);
  await execute(`
    CREATE TABLE calendar_cache (
      id TEXT PRIMARY KEY,
      credential_id TEXT NOT NULL,
      cache_key TEXT NOT NULL UNIQUE,
      window_start TEXT NOT NULL,
      window_end TEXT NOT NULL,
      busy_json TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  await execute(`
    CREATE TABLE event_types (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT,
      length INTEGER NOT NULL DEFAULT 30,
      durations TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      hidden BOOLEAN NOT NULL DEFAULT false,
      color TEXT,
      scheduling_type TEXT NOT NULL DEFAULT 'personal',
      team_id TEXT,
      locations TEXT,
      custom_fields TEXT,
      schedule_id TEXT,
      minimum_booking_notice INTEGER NOT NULL DEFAULT 0,
      before_event_buffer INTEGER NOT NULL DEFAULT 0,
      after_event_buffer INTEGER NOT NULL DEFAULT 0,
      slot_interval INTEGER,
      period_type TEXT NOT NULL DEFAULT 'rolling',
      period_days INTEGER DEFAULT 60,
      period_start_date TEXT,
      period_end_date TEXT,
      seats_per_time_slot INTEGER,
      requires_confirmation BOOLEAN NOT NULL DEFAULT false,
      disable_guests BOOLEAN NOT NULL DEFAULT false,
      hide_calendar_notes BOOLEAN NOT NULL DEFAULT false,
      success_redirect_url TEXT,
      booking_limits TEXT,
      lock_time_zone_toggle BOOLEAN NOT NULL DEFAULT false,
      recurring_event TEXT,
      event_name TEXT,
      metadata TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    );
  `);

  const db = createGetDb(schema)();
  currentUser = OWNER_EMAIL;
  setSchedulingContext({
    getDb: () => db,
    schema,
    getCurrentUserEmail: () => currentUser,
  });

  const now = new Date().toISOString();
  await execute({
    sql: `INSERT INTO scheduling_credentials (
      id, type, user_email, app_id, is_default, invalid, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      CREDENTIAL_ID,
      TEST_PROVIDER_KIND,
      OWNER_EMAIL,
      TEST_PROVIDER_KIND,
      false,
      false,
      now,
      now,
    ],
  });
});

afterEach(async () => {
  await closeDbExec();
  rmSync(dbDir, { recursive: true, force: true });
});

async function selectedCalendarCount(): Promise<number> {
  const { rows } = await execute("SELECT * FROM selected_calendars");
  return rows.length;
}

async function destinationCalendarCount(): Promise<number> {
  const { rows } = await execute("SELECT * FROM destination_calendars");
  return rows.length;
}

async function credentialCount(): Promise<number> {
  const { rows } = await execute("SELECT * FROM scheduling_credentials");
  return rows.length;
}

describe("calendar credential ownership", () => {
  it("keeps another user's calendar list and selection flags private", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO selected_calendars (
        id, credential_id, user_email, external_id, integration, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "selected-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        "primary-cal",
        TEST_PROVIDER_KIND,
        now,
      ],
    });
    await execute({
      sql: `INSERT INTO destination_calendars (
        id, credential_id, user_email, integration, external_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "destination-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        TEST_PROVIDER_KIND,
        "team-cal",
        now,
      ],
    });

    currentUser = OUTSIDER_EMAIL;
    await expect(
      listSelectedCalendars.run({ credentialId: CREDENTIAL_ID }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(listCalendars).not.toHaveBeenCalled();

    currentUser = OWNER_EMAIL;
    const result = await listSelectedCalendars.run({
      credentialId: CREDENTIAL_ID,
    });
    expect(listCalendars).toHaveBeenCalledWith({
      credentialId: CREDENTIAL_ID,
    });
    expect(result.calendars).toEqual([
      {
        externalId: "primary-cal",
        name: "Primary",
        primary: true,
        isSelected: true,
        isDestination: false,
      },
      {
        externalId: "team-cal",
        name: "Team",
        primary: false,
        isSelected: false,
        isDestination: true,
      },
    ]);
  });

  it("refuses to disconnect another user's credential", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO selected_calendars (
        id, credential_id, user_email, external_id, integration, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "selected-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        "primary-cal",
        TEST_PROVIDER_KIND,
        now,
      ],
    });
    await execute({
      sql: `INSERT INTO destination_calendars (
        id, credential_id, user_email, integration, external_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "destination-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        TEST_PROVIDER_KIND,
        "primary-cal",
        now,
      ],
    });

    currentUser = OUTSIDER_EMAIL;
    await expect(
      disconnectCalendar.run({ credentialId: CREDENTIAL_ID }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(await credentialCount()).toBe(1);
    expect(await selectedCalendarCount()).toBe(1);
    expect(await destinationCalendarCount()).toBe(1);

    currentUser = OWNER_EMAIL;
    await expect(
      disconnectCalendar.run({ credentialId: CREDENTIAL_ID }),
    ).resolves.toEqual({ ok: true });
    expect(await credentialCount()).toBe(0);
    expect(await selectedCalendarCount()).toBe(0);
    expect(await destinationCalendarCount()).toBe(0);
  });

  it("refuses to toggle selections on another user's credential", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO selected_calendars (
        id, credential_id, user_email, external_id, integration, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "selected-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        "primary-cal",
        TEST_PROVIDER_KIND,
        now,
      ],
    });

    currentUser = OUTSIDER_EMAIL;
    await expect(
      toggleSelectedCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "team-cal",
        include: true,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      toggleSelectedCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "primary-cal",
        include: false,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(await selectedCalendarCount()).toBe(1);

    currentUser = OWNER_EMAIL;
    await expect(
      toggleSelectedCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "team-cal",
        include: true,
      }),
    ).resolves.toEqual({ ok: true });
    expect(await selectedCalendarCount()).toBe(2);
    await expect(
      toggleSelectedCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "team-cal",
        include: false,
      }),
    ).resolves.toEqual({ ok: true });
    expect(await selectedCalendarCount()).toBe(1);
  });

  it("refuses to overwrite another user's destination calendar", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO destination_calendars (
        id, credential_id, user_email, integration, external_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [
        "destination-1",
        CREDENTIAL_ID,
        OWNER_EMAIL,
        TEST_PROVIDER_KIND,
        "primary-cal",
        now,
      ],
    });

    currentUser = OUTSIDER_EMAIL;
    await expect(
      setDestinationCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "team-cal",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    const before = await execute(
      "SELECT external_id FROM destination_calendars",
    );
    expect(before.rows[0]?.external_id).toBe("primary-cal");

    currentUser = OWNER_EMAIL;
    await expect(
      setDestinationCalendar.run({
        credentialId: CREDENTIAL_ID,
        externalId: "team-cal",
      }),
    ).resolves.toEqual({ ok: true });
    const after = await execute(
      "SELECT external_id FROM destination_calendars",
    );
    expect(after.rows).toHaveLength(1);
    expect(after.rows[0]?.external_id).toBe("team-cal");
  });

  it("refuses to bust another user's calendar cache", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO calendar_cache (
        id, credential_id, cache_key, window_start, window_end, busy_json, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: ["cache-1", CREDENTIAL_ID, "key-1", now, now, "[]", now, now],
    });

    currentUser = OUTSIDER_EMAIL;
    await expect(
      refreshBusyTimes.run({ userEmail: OWNER_EMAIL }),
    ).rejects.toMatchObject({ statusCode: 403 });
    const remaining = await execute("SELECT * FROM calendar_cache");
    expect(remaining.rows).toHaveLength(1);

    currentUser = OWNER_EMAIL;
    await expect(
      refreshBusyTimes.run({ userEmail: OWNER_EMAIL.toUpperCase() }),
    ).resolves.toEqual({ ok: true, credentialsBusted: 1 });
    const cleared = await execute("SELECT * FROM calendar_cache");
    expect(cleared.rows).toHaveLength(0);
  });

  it("redacts credential ids from public event type slug responses", async () => {
    const now = new Date().toISOString();
    await execute({
      sql: `INSERT INTO event_types (
        id, title, slug, length, locations, created_at, updated_at, owner_email
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        "event-type-public",
        "Public Meeting",
        "public-meeting",
        30,
        JSON.stringify([
          {
            kind: "zoom",
            credentialId: CREDENTIAL_ID,
            label: "Zoom",
          },
        ]),
        now,
        now,
        OWNER_EMAIL,
      ],
    });

    currentUser = undefined;
    const result = await getEventType.run({
      slug: "public-meeting",
      ownerEmail: OWNER_EMAIL,
    });
    expect(result.eventType?.locations).toEqual([
      { kind: "zoom", label: "Zoom" },
    ]);
  });
});
