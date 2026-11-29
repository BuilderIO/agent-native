import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  balancedContiguousShard,
  estimatedDurations,
  listedTestDescriptions,
  parseShard,
  ShardPlanError,
} from "./playwright-balanced-shard.ts";

const report = {
  suites: [
    {
      title: "slow.spec.ts",
      file: "slow.spec.ts",
      specs: [],
      suites: [
        {
          title: "matrix",
          specs: [
            { title: "a", tests: [{ projectName: "chromium" }] },
            { title: "b", tests: [{ projectName: "chromium" }] },
            { title: "c", tests: [{ projectName: "chromium" }] },
          ],
        },
      ],
    },
    {
      title: "fast.spec.ts",
      file: "fast.spec.ts",
      specs: [
        { title: "d", tests: [{ projectName: "chromium" }] },
        { title: "e", tests: [{ projectName: "chromium" }] },
        { title: "f", tests: [{ projectName: "chromium" }] },
      ],
    },
  ],
  errors: [],
};

const known = {
  "slow.spec.ts › matrix › a": 40,
  "slow.spec.ts › matrix › b": 40,
  "slow.spec.ts › matrix › c": 40,
  "fast.spec.ts › d": 10,
  "fast.spec.ts › e": 10,
};

test("lists tests in Playwright test-list format and run order", () => {
  assert.deepEqual(listedTestDescriptions(report), [
    "[chromium] › slow.spec.ts › matrix › a",
    "[chromium] › slow.spec.ts › matrix › b",
    "[chromium] › slow.spec.ts › matrix › c",
    "[chromium] › fast.spec.ts › d",
    "[chromium] › fast.spec.ts › e",
    "[chromium] › fast.spec.ts › f",
  ]);
});

test("unrecorded tests are estimated at the median recorded duration", () => {
  assert.deepEqual(
    estimatedDurations(listedTestDescriptions(report), known),
    [40, 40, 40, 10, 10, 40],
  );
});

test("shards are contiguous and cover every test exactly once", () => {
  const descriptions = listedTestDescriptions(report);
  const durations = estimatedDurations(descriptions, known);
  for (const total of [1, 2, 3, 4, 6, 9]) {
    const shards = Array.from({ length: total }, (_, index) =>
      balancedContiguousShard(descriptions, durations, {
        current: index + 1,
        total,
      }),
    );
    assert.deepEqual(shards.flat(), descriptions, `total ${total}`);
  }
});

test("cuts follow duration, not test count", () => {
  const descriptions = listedTestDescriptions(report);
  const durations = [40, 40, 40, 10, 10, 10];
  const shards = [1, 2].map((current) =>
    balancedContiguousShard(descriptions, durations, { current, total: 2 }),
  );
  assert.deepEqual(
    shards.map((shard) => shard.length),
    [2, 4],
  );
});

test("rejects malformed shards, list errors, and missing estimates", () => {
  assert.throws(() => parseShard("0/3"), ShardPlanError);
  assert.throws(() => parseShard("4/3"), ShardPlanError);
  assert.throws(() => parseShard("3"), ShardPlanError);
  assert.throws(
    () => listedTestDescriptions({ errors: [{ message: "No tests found." }] }),
    ShardPlanError,
  );
  assert.throws(
    () => balancedContiguousShard(["a", "b"], [1], { current: 1, total: 1 }),
    ShardPlanError,
  );
});

test("the CLI exits 2 when Playwright listed nothing", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      fileURLToPath(new URL("./playwright-balanced-shard.ts", import.meta.url)),
      "--shard=1/2",
      `--durations=${fileURLToPath(new URL("./design-e2e-test-durations.json", import.meta.url))}`,
    ],
    { input: JSON.stringify({ suites: [], errors: [] }), encoding: "utf8" },
  );
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
});
