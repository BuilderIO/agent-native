import { createRequire } from "node:module";

import { eq, getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { PGlite } = createRequire(
  new URL("../../../../packages/core/package.json", import.meta.url),
)("@electric-sql/pglite");
let client: Awaited<ReturnType<typeof PGlite.create>>;
let db: ReturnType<typeof drizzle>;

vi.mock("@agent-native/core/server/request-context", () => ({
  runWithRequestContext: async (_ctx: unknown, fn: () => Promise<unknown>) =>
    fn(),
}));
vi.mock("../../actions/finalize-meeting.js", () => ({
  default: { run: vi.fn() },
}));
vi.mock("../db/index.js", async () => ({
  getDb: () => db,
  schema: await import("../db/schema.js"),
}));

import { meetings, recordingTranscripts } from "../db/schema.js";
import { runStaleMeetingSweepOnce } from "./stale-meeting-sweeper.js";

const NOW_MS = Date.parse("2026-12-01T17:00:00.000Z");

function minutesFromNow(minutes: number): string {
  return new Date(NOW_MS + minutes * 60_000).toISOString();
}

function createTable(
  name: string,
  table: Parameters<typeof getTableColumns>[0],
) {
  const columns = Object.values(getTableColumns(table)).map(
    (column) => `"${column.name}" ${column.getSQLType()}`,
  );
  return `CREATE TABLE ${name} (${columns.join(", ")});`;
}

async function insertMeeting(row: {
  id: string;
  recordingId: string;
  actualStart: string;
  actualEnd: string | null;
  scheduledEnd: string | null;
  updatedAt: string;
}) {
  await client.query(
    `INSERT INTO clips_meetings
      (id, owner_email, visibility, recording_id, actual_start, actual_end,
       scheduled_end, transcript_status, updated_at, capture_stop_revision)
      VALUES ($1, 'owner@example.com', 'private', $2, $3, $4, $5, 'pending', $6, 0)`,
    [
      row.id,
      row.recordingId,
      row.actualStart,
      row.actualEnd,
      row.scheduledEnd,
      row.updatedAt,
    ],
  );
}

async function insertTranscript(recordingId: string, updatedAt: string) {
  await client.query(
    `INSERT INTO recording_transcripts
      (recording_id, owner_email, language, full_text, status, updated_at)
      VALUES ($1, 'owner@example.com', 'en', 'Maya: Let''s start.', 'ready', $2)`,
    [recordingId, updatedAt],
  );
}

async function meetingRows(id: string) {
  return db
    .select({
      transcriptStatus: meetings.transcriptStatus,
      actualEnd: meetings.actualEnd,
    })
    .from(meetings)
    .where(eq(meetings.id, id));
}

beforeAll(async () => {
  client = await PGlite.create("memory://");
  db = drizzle(client);
  await client.exec(
    createTable("clips_meetings", meetings) +
      createTable("recording_transcripts", recordingTranscripts),
  );
}, 60_000);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW_MS);
  await client.exec(
    `DELETE FROM clips_meetings; DELETE FROM recording_transcripts;`,
  );
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await client.close();
});

describe("stale-meeting-sweeper on meetings that are still recording", () => {
  it("leaves a calendar meeting recording for three minutes pending", async () => {
    await insertMeeting({
      id: "live-calendar",
      recordingId: "rec-live-calendar",
      actualStart: minutesFromNow(-3),
      actualEnd: null,
      scheduledEnd: minutesFromNow(27),
      updatedAt: minutesFromNow(-3),
    });
    await insertTranscript("rec-live-calendar", minutesFromNow(0));

    await runStaleMeetingSweepOnce();

    expect(await meetingRows("live-calendar")).toEqual([
      {
        transcriptStatus: "pending",
        actualEnd: null,
      },
    ]);
  });

  it("leaves an ad hoc meeting recording for three minutes pending", async () => {
    await insertMeeting({
      id: "live-adhoc",
      recordingId: "rec-live-adhoc",
      actualStart: minutesFromNow(-3),
      actualEnd: null,
      scheduledEnd: null,
      updatedAt: minutesFromNow(-3),
    });
    await insertTranscript("rec-live-adhoc", minutesFromNow(0));

    await runStaleMeetingSweepOnce();

    expect(await meetingRows("live-adhoc")).toEqual([
      {
        transcriptStatus: "pending",
        actualEnd: null,
      },
    ]);
  });

  it("still restores an ended meeting whose notes run stalled", async () => {
    await insertMeeting({
      id: "ended-stalled",
      recordingId: "rec-ended-stalled",
      actualStart: minutesFromNow(-40),
      actualEnd: minutesFromNow(-10),
      scheduledEnd: minutesFromNow(-10),
      updatedAt: minutesFromNow(-10),
    });
    await insertTranscript("rec-ended-stalled", minutesFromNow(-10));

    await runStaleMeetingSweepOnce();

    expect(await meetingRows("ended-stalled")).toEqual([
      {
        transcriptStatus: "failed",
        actualEnd: minutesFromNow(-10),
      },
    ]);
  });
});
