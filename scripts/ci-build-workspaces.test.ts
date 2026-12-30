import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildPasses,
  isPrerenderConfig,
  parseShard,
  parseWorkspaceFilters,
  shardNames,
} from "./ci-build-workspaces.ts";

test("routes full snapshot builds through the serialized workspace builder", () => {
  const workflow = readFileSync(".github/workflows/auto-publish.yml", "utf8");
  assert.match(
    workflow,
    /- name: Build all packages\n\s+if: steps\.snapshot\.outputs\.changed == 'true'\n\s+run: node --experimental-strip-types scripts\/ci-build-workspaces\.ts --full[\s\S]*?- name: Publish nightly packages sequentially/,
  );
  assert.match(
    workflow,
    /- name: Build all packages\n\s+run: node --experimental-strip-types scripts\/ci-build-workspaces\.ts --full[\s\S]*?- name: Publish dev snapshot packages sequentially/,
  );
});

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
  for (const total of [1, 2, 3, 4]) {
    const built = Array.from({ length: total }, (_, i) =>
      shardNames(names, { index: i + 1, total }),
    ).flat();
    assert.deepEqual(built.sort(), [...names].sort());
  }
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
