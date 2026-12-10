import assert from "node:assert/strict";
import test from "node:test";

import { prepareCalendarQaFixture } from "./qa-calendar-fixture.ts";

const now = new Date("2026-12-05T12:00:00.000Z");

await test("seeds and reloads a Calendar-2 QA account using its display time zone", async () => {
  let seedInput: unknown;
  const operations: string[] = [];
  const result = await prepareCalendarQaFixture({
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
    anchorDate: "2026-12-05",
    timeZone: "America/Los_Angeles",
  });
  assert.deepEqual(operations, ["seed", "reload"]);
  assert.equal(result.prepared, true);
});

await test("uses the browser time zone when the account has no display zone", async () => {
  let seedInput: unknown;
  await prepareCalendarQaFixture({
    now,
    displayTimeZone: null,
    browserTimeZone: "America/Los_Angeles",
    seed: async (input) => {
      seedInput = input;
      return { created: true, calendarCount: 3, eventCount: 6 };
    },
    reload: async () => undefined,
  });

  assert.deepEqual(seedInput, {
    anchorDate: "2026-12-05",
    timeZone: "America/Los_Angeles",
  });
});

await test("accepts a connected account without adding sample calendars", async () => {
  const operations: string[] = [];
  const result = await prepareCalendarQaFixture({
    now,
    displayTimeZone: "UTC",
    browserTimeZone: "UTC",
    seed: async () => {
      operations.push("seed");
      return {
        created: false,
        calendarCount: 0,
        eventCount: 0,
        refused: "connected-account",
      };
    },
    reload: async () => {
      operations.push("reload");
    },
  });

  assert.deepEqual(operations, ["seed", "reload"]);
  assert.equal(result.refused, "connected-account");
});

await test("fails instead of verifying an empty calendar after seeding", async () => {
  let reloaded = false;
  await assert.rejects(
    prepareCalendarQaFixture({
      now,
      displayTimeZone: "UTC",
      browserTimeZone: "UTC",
      seed: async () => ({ created: false, calendarCount: 0, eventCount: 0 }),
      reload: async () => {
        reloaded = true;
      },
    }),
    /Calendar QA fixture has no available calendar/,
  );
  assert.equal(reloaded, false);
});
