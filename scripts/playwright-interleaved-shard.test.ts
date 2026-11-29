import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  interleavedShard,
  listedTestDescriptions,
  parseShard,
  ShardPlanError,
} from "./playwright-interleaved-shard.ts";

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
      ],
    },
  ],
  errors: [],
};

test("lists tests in Playwright test-list format", () => {
  assert.deepEqual(listedTestDescriptions(report), [
    "[chromium] › slow.spec.ts › matrix › a",
    "[chromium] › slow.spec.ts › matrix › b",
    "[chromium] › slow.spec.ts › matrix › c",
    "[chromium] › fast.spec.ts › d",
    "[chromium] › fast.spec.ts › e",
  ]);
});

test("every listed test runs in exactly one shard", () => {
  const descriptions = listedTestDescriptions(report);
  for (const total of [1, 2, 3, 5, 7]) {
    const assigned = Array.from({ length: total }, (_, index) =>
      interleavedShard(descriptions, { current: index + 1, total }),
    ).flat();
    assert.deepEqual([...assigned].sort(), [...descriptions].sort());
  }
});

test("one file's tests spread across shards instead of filling one", () => {
  const descriptions = listedTestDescriptions(report);
  const shards = [1, 2, 3].map((current) =>
    interleavedShard(descriptions, { current, total: 3 }),
  );
  for (const shard of shards) {
    assert.equal(
      shard.filter((line) => line.includes("slow.spec.ts")).length,
      1,
    );
  }
});

test("rejects malformed shards and list errors", () => {
  assert.throws(() => parseShard("0/3"), ShardPlanError);
  assert.throws(() => parseShard("4/3"), ShardPlanError);
  assert.throws(() => parseShard("3"), ShardPlanError);
  assert.throws(
    () => listedTestDescriptions({ errors: [{ message: "No tests found." }] }),
    ShardPlanError,
  );
});

test("the CLI exits 2 when Playwright listed nothing", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      fileURLToPath(
        new URL("./playwright-interleaved-shard.ts", import.meta.url),
      ),
      "--shard=1/2",
    ],
    { input: JSON.stringify({ suites: [], errors: [] }), encoding: "utf8" },
  );
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
});
