import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { closeDbExec, createGetDb, getDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import {
  ForbiddenError,
  registerShareableResource,
} from "@agent-native/core/sharing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import * as schema from "../schema/index.js";
import { setSchedulingContext } from "../server/context.js";
import addDateOverride from "./add-date-override.js";
import removeDateOverride from "./remove-date-override.js";

const OWNER_EMAIL = "owner@example.com";
const OUTSIDER_EMAIL = "outsider@example.com";
const SCHEDULE_ID = "schedule-1";
const OVERRIDE_DATE = "2026-08-01";
const EXISTING_OVERRIDE_ID = "override-1";

type SqlStatement = string | { sql: string; args?: unknown[] };

function postgresSql(sql: string): string {
  let index = 0;
  // raw-sql-ok: test helper rewrites ? placeholders to positional $N params for PGlite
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

let dbDir: string;

beforeEach(async () => {
  dbDir = mkdtempSync(join(tmpdir(), "scheduling-schedule-authz-test-"));
  process.env.DATABASE_URL = `pglite:${dbDir}`;
  await execute(`
    CREATE TABLE schedules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      is_default BOOLEAN NOT NULL DEFAULT false,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      owner_email TEXT NOT NULL DEFAULT 'local@localhost',
      org_id TEXT,
      visibility TEXT NOT NULL DEFAULT 'private'
    );
  `);
  await execute(`
    CREATE TABLE date_overrides (
      id TEXT PRIMARY KEY,
      schedule_id TEXT NOT NULL,
      date TEXT NOT NULL,
      intervals TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
  `);
  await execute(`
    CREATE TABLE schedule_shares (
      id TEXT PRIMARY KEY,
      resource_id TEXT NOT NULL,
      principal_type TEXT NOT NULL,
      principal_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      notified_at TEXT
    );
  `);
  await execute({
    sql: `INSERT INTO schedules (
      id, name, timezone, is_default, created_at, updated_at, owner_email, visibility
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      SCHEDULE_ID,
      "Work Hours",
      "UTC",
      false,
      "2026-01-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
      OWNER_EMAIL,
      "private",
    ],
  });
  await execute({
    sql: `INSERT INTO date_overrides (id, schedule_id, date, intervals, created_at)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      EXISTING_OVERRIDE_ID,
      SCHEDULE_ID,
      OVERRIDE_DATE,
      JSON.stringify([{ startTime: "09:00", endTime: "17:00" }]),
      "2026-01-01T00:00:00.000Z",
    ],
  });

  const db = createGetDb(schema)();
  setSchedulingContext({
    getDb: () => db,
    schema,
    getCurrentUserEmail: () => undefined,
  });
  registerShareableResource({
    type: "schedule",
    resourceTable: schema.schedules,
    sharesTable: schema.scheduleShares,
    displayName: "Schedule",
    getDb: () => db,
  });
});

afterEach(async () => {
  await closeDbExec();
  rmSync(dbDir, { recursive: true, force: true });
});

async function overridesForSchedule(): Promise<
  { id: string; date: string; intervals: string }[]
> {
  const { rows } = await execute({
    sql: "SELECT id, date, intervals FROM date_overrides WHERE schedule_id = ? ORDER BY id",
    args: [SCHEDULE_ID],
  });
  return rows.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    date: String(row.date),
    intervals: String(row.intervals),
  }));
}

describe("add-date-override authorization", () => {
  it("rejects a caller without schedule access and leaves overrides unchanged", async () => {
    await expect(
      runWithRequestContext({ userEmail: OUTSIDER_EMAIL }, () =>
        addDateOverride.run({
          scheduleId: SCHEDULE_ID,
          date: "2026-09-01",
          intervals: [{ startTime: "10:00", endTime: "12:00" }],
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await overridesForSchedule()).toEqual([
      {
        id: EXISTING_OVERRIDE_ID,
        date: OVERRIDE_DATE,
        intervals: JSON.stringify([{ startTime: "09:00", endTime: "17:00" }]),
      },
    ]);
  });

  it("allows the owning user to add an override", async () => {
    await runWithRequestContext({ userEmail: OWNER_EMAIL }, () =>
      addDateOverride.run({
        scheduleId: SCHEDULE_ID,
        date: "2026-09-01",
        intervals: [{ startTime: "10:00", endTime: "12:00" }],
      }),
    );
    const overrides = await overridesForSchedule();
    expect(overrides).toContainEqual({
      id: expect.any(String),
      date: "2026-09-01",
      intervals: JSON.stringify([{ startTime: "10:00", endTime: "12:00" }]),
    });
  });
});

describe("remove-date-override authorization", () => {
  it("rejects a caller without schedule access and keeps the override", async () => {
    await expect(
      runWithRequestContext({ userEmail: OUTSIDER_EMAIL }, () =>
        removeDateOverride.run({
          scheduleId: SCHEDULE_ID,
          date: OVERRIDE_DATE,
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await overridesForSchedule()).toHaveLength(1);
  });

  it("allows the owning user to remove an override", async () => {
    await runWithRequestContext({ userEmail: OWNER_EMAIL }, () =>
      removeDateOverride.run({
        scheduleId: SCHEDULE_ID,
        date: OVERRIDE_DATE,
      }),
    );
    expect(await overridesForSchedule()).toEqual([]);
  });
});
