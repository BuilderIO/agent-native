import assert from "node:assert/strict";
import test from "node:test";

import { prepareCalendarQaFixture } from "./qa-calendar-fixture.ts";

const now = new Date("2026-12-01T12:00:00.000Z");

test("seeds an empty QA account using its display time zone", async () => {
  let seedInput: unknown;
  const result = await prepareCalendarQaFixture({
    now,
    displayTimeZone: "America/Los_Angeles",
    browserTimeZone: "UTC",
    seed: async (input) => {
      seedInput = input;
      return { created: true, calendarCount: 3, eventCount: 6 };
    },
  });

  assert.deepEqual(seedInput, {
    anchorDate: "2026-12-01",
    timeZone: "America/Los_Angeles",
  });
  assert.deepEqual(result, {
    prepared: true,
    anchorDate: "2026-12-01",
    timeZone: "America/Los_Angeles",
    created: true,
    calendarCount: 3,
    eventCount: 6,
  });
});

test("uses the browser time zone when no display zone is configured", async () => {
  let seedInput: unknown;
  await prepareCalendarQaFixture({
    now,
    displayTimeZone: null,
    browserTimeZone: "America/Los_Angeles",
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

test("fails clearly when fixture seeding leaves no calendar", async () => {
  await assert.rejects(
    prepareCalendarQaFixture({
      now,
      displayTimeZone: "UTC",
      browserTimeZone: "UTC",
      seed: async () => ({ created: false, calendarCount: 0, eventCount: 0 }),
    }),
    /Calendar QA fixture has no available calendar/,
  );
});

test("accepts a connected account without adding sample data", async () => {
  const result = await prepareCalendarQaFixture({
    now,
    displayTimeZone: "UTC",
    browserTimeZone: "UTC",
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
