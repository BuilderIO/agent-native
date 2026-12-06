import assert from "node:assert/strict";
import test from "node:test";

import type {
  CalendarQaFixtureSeedInput,
  CalendarQaFixtureSeedResult,
} from "./qa-calendar-fixture.ts";

const now = new Date("2026-12-01T12:00:00.000Z");
let prepareCalendarQaFixture:
  | ((input: {
      now: Date;
      displayTimeZone: string | null;
      browserTimeZone: string;
      reload: () => Promise<void>;
      seed: (
        seedInput: CalendarQaFixtureSeedInput,
      ) => Promise<CalendarQaFixtureSeedResult>;
    }) => Promise<{
      prepared: true;
      anchorDate: string;
      timeZone: string;
      created: boolean;
      calendarCount: number;
      eventCount: number;
      refused?: "connected-account";
    }>)
  | undefined;
let shouldPrepareCalendarQaFixture:
  | ((app: string, readOnlyMode: boolean) => boolean)
  | undefined;
try {
  ({ prepareCalendarQaFixture, shouldPrepareCalendarQaFixture } =
    await import("./qa-calendar-fixture.ts"));
} catch (error) {
  if (
    !(error instanceof Error) ||
    !("code" in error) ||
    error.code !== "ERR_MODULE_NOT_FOUND"
  )
    throw error;
}

function fixtureHelper() {
  assert.equal(typeof prepareCalendarQaFixture, "function");
  return prepareCalendarQaFixture!;
}

await test("prepares writable Calendar-2 targets and skips unrelated or read-only targets", () => {
  assert.equal(typeof shouldPrepareCalendarQaFixture, "function");
  assert.equal(shouldPrepareCalendarQaFixture!("calendar-2", false), true);
  assert.equal(shouldPrepareCalendarQaFixture!("calendar-2", true), false);
  assert.equal(shouldPrepareCalendarQaFixture!("forms-2", false), false);
});

await test("seeds an empty QA account using its display time zone and reloads", async () => {
  let seedInput: unknown;
  const operations: string[] = [];
  const result = await fixtureHelper()({
    now,
    displayTimeZone: "America/Los_Angeles",
    browserTimeZone: "UTC",
    seed: async (input) => {
      seedInput = input;
      operations.push("seed");
      return { created: true, calendarCount: 3, eventCount: 6 };
    },
    reload: async () => {
      operations.push("reload");
    },
  });

  assert.deepEqual(seedInput, {
    anchorDate: "2026-12-01",
    timeZone: "America/Los_Angeles",
  });
  assert.deepEqual(operations, ["seed", "reload"]);
  assert.deepEqual(result, {
    prepared: true,
    anchorDate: "2026-12-01",
    timeZone: "America/Los_Angeles",
    created: true,
    calendarCount: 3,
    eventCount: 6,
  });
});

await test("uses the browser time zone when no display zone is configured", async () => {
  let seedInput: unknown;
  await fixtureHelper()({
    now,
    displayTimeZone: null,
    browserTimeZone: "America/Los_Angeles",
    reload: async () => {},
    seed: async (input) => {
      seedInput = input;
      return { created: true, calendarCount: 3, eventCount: 6 };
    },
  });

  assert.deepEqual(seedInput, {
    anchorDate: "2026-12-01",
    timeZone: "America/Los_Angeles",
  });
});

await test("fails clearly when fixture seeding leaves no calendar", async () => {
  const operations: string[] = [];
  await assert.rejects(
    fixtureHelper()({
      now,
      displayTimeZone: "UTC",
      browserTimeZone: "UTC",
      reload: async () => {
        operations.push("reload");
      },
      seed: async () => ({ created: false, calendarCount: 0, eventCount: 0 }),
    }),
    /Calendar QA fixture has no available calendar/,
  );
  assert.deepEqual(operations, []);
});

await test("accepts a connected account without adding sample data", async () => {
  const result = await fixtureHelper()({
    now,
    displayTimeZone: "UTC",
    browserTimeZone: "UTC",
    reload: async () => {},
    seed: async () => ({
      created: false,
      calendarCount: 0,
      eventCount: 0,
      refused: "connected-account",
    }),
  });

  assert.deepEqual(result, {
    prepared: true,
    anchorDate: "2026-12-01",
    timeZone: "UTC",
    created: false,
    calendarCount: 0,
    eventCount: 0,
    refused: "connected-account",
  });
});
