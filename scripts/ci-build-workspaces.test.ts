import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

import {
  buildPasses,
  isPrerenderConfig,
  parseShard,
  parseWorkspaceFilters,
  shardNames,
} from "./ci-build-workspaces.ts";

test("recognizes a React Router config that prerenders", () => {
  assert.equal(
    isPrerenderConfig("export default { ssr: true, prerender: { paths } };"),
    true,
  );
  assert.equal(isPrerenderConfig("export default { ssr: true };"), false);
});

test("builds prerendering apps last and one at a time", () => {
  assert.deepEqual(
    buildPasses({
      full: true,
      filters: [],
      prerenderPackages: ["@agent-native/docs", "clips"],
      rootPackage: "agentnative",
    }),
    [
      [
        "-r",
        "--filter",
        "!agentnative",
        "--filter",
        "!@agent-native/docs",
        "--filter",
        "!clips",
        "--filter",
        "!./community-templates/**",
        "run",
        "build",
      ],
      [
        "-r",
        "--workspace-concurrency=1",
        "--filter",
        "@agent-native/docs",
        "--filter",
        "clips",
        "run",
        "build",
      ],
    ],
  );
});

test("keeps community templates in the parallel pass when included", () => {
  assert.deepEqual(
    buildPasses({
      full: true,
      includeCommunityTemplates: true,
      filters: [],
      prerenderPackages: ["@agent-native/docs", "community-prerender"],
      rootPackage: "agentnative",
    }),
    [
      [
        "-r",
        "--filter",
        "!agentnative",
        "--filter",
        "!@agent-native/docs",
        "--filter",
        "!community-prerender",
        "run",
        "build",
      ],
      [
        "-r",
        "--workspace-concurrency=1",
        "--filter",
        "@agent-native/docs",
        "--filter",
        "community-prerender",
        "run",
        "build",
      ],
    ],
  );
});

test("keeps the affected selection and no-bail mode in both passes", () => {
  assert.deepEqual(
    buildPasses({
      full: false,
      filters: ["...{packages/core}..."],
      prerenderPackages: ["clips"],
      rootPackage: "agentnative",
    }),
    [
      [
        "-r",
        "--no-bail",
        "--if-present",
        "--filter",
        "...{packages/core}...",
        "--filter",
        "!agentnative",
        "--filter",
        "!clips",
        "run",
        "build",
      ],
      [
        "-r",
        "--no-bail",
        "--if-present",
        "--workspace-concurrency=1",
        "--filter",
        "clips",
        "run",
        "build",
      ],
    ],
  );
});

test("runs a single pass when nothing selected prerenders", () => {
  assert.deepEqual(
    buildPasses({
      full: false,
      filters: ["...{templates/mail}..."],
      prerenderPackages: [],
      rootPackage: "agentnative",
    }),
    [
      [
        "-r",
        "--no-bail",
        "--if-present",
        "--filter",
        "...{templates/mail}...",
        "--filter",
        "!agentnative",
        "run",
        "build",
      ],
    ],
  );
});

test("deals each heavy app to a different shard", () => {
  const names = [
    "@agent-native/docs",
    "a",
    "b",
    "content",
    "dispatch",
    "slides",
    "z",
  ];
  assert.deepEqual(
    [2, 3, 4].map((index) =>
      shardNames(names, { index, total: 4 }).filter((n) =>
        ["content", "dispatch", "slides"].includes(n),
      ),
    ),
    [["content"], ["dispatch"], ["slides"]],
  );
});

test("refuses missing or malformed workspace filters", () => {
  assert.throws(() => parseWorkspaceFilters(undefined), /--full/);
  assert.throws(() => parseWorkspaceFilters('{"a":1}'), /JSON array/);
  assert.deepEqual(parseWorkspaceFilters('["a...", "b"]'), ["a...", "b"]);
});

test("shards cover every workspace exactly once", () => {
  const names = ["d", "a", "@agent-native/docs", "c", "b", "e"];
  const parts = [1, 2, 3].map((index) =>
    shardNames(names, { index, total: 3 }),
  );
  assert.deepEqual(parts, [
    ["@agent-native/docs"],
    ["a", "c", "e"],
    ["b", "d"],
  ]);
  assert.deepEqual(parseShard(["--shard=2/3"]), { index: 2, total: 3 });
  assert.throws(() => parseShard(["--shard=4/3"]));
  assert.deepEqual(
    [1, 2].map((index) => shardNames(["a", "b", "c"], { index, total: 2 })),
    [["a", "c"], ["b"]],
  );
});

test("snapshot publish jobs build through the helper with community templates", () => {
  const workflow = parse(
    readFileSync(".github/workflows/auto-publish.yml", "utf8"),
  ) as {
    jobs: Record<string, { steps: { name?: string; run?: string }[] }>;
  };

  for (const jobName of ["publish-nightly", "publish-dev-snapshot"]) {
    const steps = workflow.jobs[jobName].steps;
    const buildSteps = steps.filter(
      (step) => step.name === "Build all packages",
    );
    assert.equal(buildSteps.length, 1, `${jobName} builds exactly once`);
    assert.equal(
      String(buildSteps[0].run).trim(),
      "node --experimental-strip-types scripts/ci-build-workspaces.ts --full --include-community-templates",
      jobName,
    );
    const next = steps[steps.indexOf(buildSteps[0]) + 1];
    assert.match(
      String(next?.name),
      /^Publish .* sequentially$/,
      `${jobName} publishes immediately after the build`,
    );
  }
});
