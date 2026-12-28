import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  assertFullCoverage,
  assertVisualTestPackages,
  catalogContractPlan,
  cliEntryCoreSpecs,
  isShardableTestScript,
  laneNeedsBrowser,
  partitionTargetedWeighted,
  partitionWeighted,
  readChangedPaths,
  requiresFullCoreFastTests,
  toolSearchBenchmarkCoreSpecs,
  weighTests,
} from "./ci-test-lanes.ts";
import {
  collectTimings,
  mergeTimingFiles,
  loadTimings,
  WALL_RATIO_PREFIX,
} from "./ci-test-timings.ts";

const pkgs = (...entries: Array<[string, number]>) =>
  entries.map(([name, files]) => ({ name, files }));

test("visual filters require all component suites and preserve Toolkit sharding", () => {
  const packages = pkgs(
    ["@agent-native/design-system", 20],
    ["@agent-native/design-system-react", 1],
    ["@agent-native/toolkit", 880],
  );
  const filters = packages.map(({ name }) => name);
  assertVisualTestPackages(filters, packages);
  assert.throws(
    () => assertVisualTestPackages(filters, packages.slice(1)),
    /Missing shared visual test package/,
  );
  assertVisualTestPackages(["...{packages/toolkit}"], []);
  const minimums = new Map([["@agent-native/toolkit", 2]]);
  const lanes = partitionTargetedWeighted(
    packages.map((pkg) => ({
      ...pkg,
      shardable: pkg.name === "@agent-native/toolkit",
    })),
    3,
    0,
    "changed",
    [],
    minimums,
  );
  assertFullCoverage(lanes, packages, false, minimums);
  assert.equal(lanes.length, 3);
});

test("gives a package a core shard would push past a fair share its own lane", () => {
  const rest = pkgs(["design", 850], ["a", 400], ["b", 300], ["c", 200]);
  const lanes = partitionWeighted(rest, 4, 1200);
  const design = lanes.find((lane) => lane.packages.includes("design"));
  assert.deepEqual(design?.packages, ["design"]);
  assert.equal(design?.coreShard, "");
  assert.deepEqual(
    lanes
      .map((lane) => lane.coreShard)
      .filter(Boolean)
      .sort(),
    ["1/3", "2/3", "3/3"],
  );
  assert.ok(Math.max(...lanes.map((lane) => lane.files)) <= 850);
  assertFullCoverage(lanes, rest, true);
});

test("shards core across every lane when no package dominates", () => {
  const rest = pkgs(["a", 200], ["b", 150], ["c", 100]);
  const lanes = partitionWeighted(rest, 3, 900);
  assert.deepEqual(lanes.map((lane) => lane.coreShard).sort(), [
    "1/3",
    "2/3",
    "3/3",
  ]);
  assertFullCoverage(lanes, rest, true);
});

test("keeps a solo lane only when it shrinks the largest lane", () => {
  const rest = pkgs(["x", 5000], ["y", 5000]);
  const lanes = partitionWeighted(rest, 2, 100);
  assert.deepEqual(lanes.map((lane) => lane.coreShard).sort(), ["1/2", "2/2"]);
  assert.equal(Math.max(...lanes.map((lane) => lane.files)), 5050);
  assertFullCoverage(lanes, rest, true);
});

test("balances packages without core and never solos them", () => {
  const rest = pkgs(["design", 850], ["a", 100]);
  const lanes = partitionWeighted(rest, 5, null);
  assert.equal(lanes.length, 2);
  assert.ok(lanes.every((lane) => lane.coreShard === ""));
  assertFullCoverage(lanes, rest);
});

test("uses one core shard for a one-file changed selection", () => {
  const rest = pkgs(["design", 8]);
  const lanes = partitionTargetedWeighted(rest, 5, 1, "changed", [
    "src/example.test.ts",
  ]);

  assert.equal(lanes.length, 1);
  assert.equal(lanes[0]?.coreShard, "1/1");
  assert.equal(lanes[0]?.coreMode, "changed");
  assertFullCoverage(lanes, rest, true);
  assert.throws(() => partitionTargetedWeighted(rest, 5, 1, "changed", []));
});

test("does not create a core lane for an empty changed selection", () => {
  const lanes = partitionTargetedWeighted([], 5, 0, "changed");
  assert.deepEqual(lanes, []);
  assertFullCoverage(lanes, []);
});

test("falls back to all core tests for fixture, config, and instruction changes", () => {
  assert.equal(
    requiresFullCoreFastTests([
      "packages/core/src/templates/default/app/config.json",
    ]),
    true,
  );
  assert.equal(
    requiresFullCoreFastTests(["packages/core/src/vitest-config.ts"]),
    true,
  );
  assert.equal(requiresFullCoreFastTests(["vitest.shared.ts"]), true);
  assert.equal(requiresFullCoreFastTests([".agents/skills/qa/SKILL.md"]), true);
  assert.equal(requiresFullCoreFastTests(["AGENTS.md"]), true);
  assert.equal(requiresFullCoreFastTests(["README.md"]), false);
  assert.equal(
    requiresFullCoreFastTests(["packages/core/docs/content/deployment.mdx"]),
    false,
  );
});

void test("includes disk-referenced CLI tests for Core source and launcher changes", () => {
  const specs = [
    "src/cli/create-tui.spec.ts",
    "src/cli/deploy-build.spec.ts",
    "src/cli/telemetry-routing.spec.ts",
    "src/cli/typecheck-ancestor.spec.ts",
    "src/cli/typecheck-command.spec.ts",
    "src/cli/typecheck-path-permissions.spec.ts",
  ];
  for (const changed of [
    "packages/core/src/cli/index.ts",
    "packages/core/src/cli/process.ts",
    "packages/core/src/cli/react-router-command.ts",
    "packages/core/src/shared/optional-peer.ts",
    "packages/core/bin/agent-native.js",
  ]) {
    assert.deepEqual(cliEntryCoreSpecs([changed]), specs, changed);
  }
  assert.deepEqual(
    cliEntryCoreSpecs(["packages/core/src/cli/index.spec.ts"]),
    [],
  );
  assert.deepEqual(cliEntryCoreSpecs(["packages/other/src/index.ts"]), []);
  assert.equal(requiresFullCoreFastTests(["packages/core/package.json"]), true);
});

test("runs each Core file once and keeps the unsharded mail suite on its own lane", () => {
  const specs = [
    "src/vite/client.spec.ts",
    "src/mcp/directory-template-profiles.spec.ts",
  ];
  const lanes = partitionWeighted(
    pkgs(["mail", 200]),
    3,
    2,
    undefined,
    weighTests("packages/core", specs, null),
  );

  assert.equal(lanes.length, 3);
  assert.deepEqual(
    lanes.flatMap((lane) => lane.coreFiles ?? []).sort(),
    [...specs].sort(),
  );
  // oracle-change: the workflow installs the workspace on every lane since #11188.
  assertFullCoverage(lanes, [{ name: "mail" }], true);
  assert.deepEqual(
    lanes.filter((lane) => !lane.coreShard).map((lane) => lane.packages),
    [["mail"]],
  );
});

void test("catalog consumers do not depend on the docs site or mod CLIs", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const readManifest = (file: string) =>
    JSON.parse(readFileSync(join(root, file), "utf8"));
  const excluded = new Set(
    ["docs", "mods", "an-mod"].map(
      (dir) => readManifest(`packages/${dir}/package.json`).name,
    ),
  );
  const files = globSync(
    ["packages/*/package.json", "templates/*/package.json"],
    { cwd: root },
  );
  assert.ok(files.some((file) => file.startsWith("templates")));
  assert.ok(files.some((file) => file.startsWith("packages")));
  for (const file of files) {
    const manifest = readManifest(file);
    if (excluded.has(manifest.name)) continue;
    for (const field of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies",
    ]) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        assert.ok(
          !excluded.has(name),
          `${file} depends on ${name}, revisit catalog selection`,
        );
      }
    }
  }
});

void test("runs the catalog contract specs for workspace changes that can reach a template", (t) => {
  const root = mkdtempSync(join(tmpdir(), "standalone-e2e-catalog-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const runners = [
    "templates/analytics-2/e2e/thread-layout.ts",
    "templates/mail/e2e/daily/run.ts",
    "packages/core/e2e/run.ts",
  ];
  for (const runner of runners) {
    mkdirSync(join(root, runner, ".."), { recursive: true });
    writeFileSync(join(root, runner), "console.log(process.argv.slice(2));");
  }
  writeFileSync(
    join(root, "templates/mail/e2e/helper.ts"),
    "export const args = process.argv.slice(2);",
  );
  const specs = [
    "src/action-conformance-inventory.spec.ts",
    "src/mcp/advertised-tool-annotations.spec.ts",
    "src/mcp/mcp-read-app-views.spec.ts",
    "src/mcp/instructions-name-advertised-tools.spec.ts",
    "src/mcp/hidden-inline-apps.spec.ts",
  ];
  const specsWithoutHiddenInline = specs.filter(
    (spec) => spec !== "src/mcp/hidden-inline-apps.spec.ts",
  );
  for (const changed of [
    "templates/mail/actions/send-email.ts",
    "templates/mail/actions/e2e/inspect-catalog.ts",
    "templates/mail/e2e/helper.ts",
    "templates/mail/e2e/unreadable.ts",
    "templates/content/server/lib/chatgpt-directory-tools.ts",
    "templates/slides/shared/api.ts",
    "templates/design/app/lib/design-tokens.ts",
    "templates/mail/agent-native.json",
    "templates/mail/package.json",
    "templates/shared-config.ts",
    "packages/core/src/server/agent-chat-plugin.ts",
    "packages/core/src/resources/actions/delete-resource.ts",
    "packages/core/src/coding-tools/index.ts",
    "packages/core/src/mcp/server.ts",
    "packages/core/src/triggers/actions.ts",
    "packages/core/src/notifications/actions.ts",
    // A package that registers tools into the plugin from outside core.
    "packages/creative-context/src/actions/x.ts",
    // A package no list could have named in advance.
    "packages/made-up-package/src/lib/register-tools.ts",
  ]) {
    assert.deepEqual(
      catalogContractPlan([changed], root).specs,
      specs,
      changed,
    );
  }
  for (const changed of [
    "templates/forms/server/plugins/agent-chat.ts",
    "templates/newapp/actions/create-thing.ts",
    "templates/newapp/scripts/run-task.ts",
  ]) {
    assert.deepEqual(
      catalogContractPlan([changed], root).specs,
      specsWithoutHiddenInline,
      changed,
    );
  }
  assert.equal(
    catalogContractPlan(["templates/forms/server/plugins/agent-chat.ts"], root)
      .apps,
    "forms",
  );
  assert.equal(
    catalogContractPlan(
      [
        "templates/mail/actions/send-email.ts",
        "templates/forms/actions/save-form.ts",
      ],
      root,
    ).apps,
    "forms,mail",
  );
  assert.equal(
    catalogContractPlan(
      [
        "templates/mail/actions/send-email.ts",
        "packages/core/src/mcp/server.ts",
      ],
      root,
    ).apps,
    "",
  );
  assert.deepEqual(
    catalogContractPlan(
      ["packages/docs/app/store.tsx", "templates/forms/actions/save-form.ts"],
      root,
    ),
    { apps: "forms", specs: specsWithoutHiddenInline },
  );
  assert.deepEqual(
    catalogContractPlan(
      ["packages/mods/src/cli.ts", "packages/toolkit/src/index.ts"],
      root,
    ),
    { apps: "", specs },
  );
  assert.deepEqual(
    catalogContractPlan(
      [
        "mods/figcraft/008-fig-export-warning.patch",
        "packages/docs/public/mods/index.json",
      ],
      root,
    ),
    { apps: "", specs: [] },
  );
  for (const unrelated of [
    "templates/mail/actions/send-email.test.ts",
    ...runners,
    "templates/mail/app/routes/inbox.spec.tsx",
    "packages/creative-context/src/actions/x.spec.ts",
    "packages/core/src/server/agent-chat-plugin.lifecycle.spec.ts",
    "templates/mail/server/types.d.ts",
    "templates/mail/app/global.css",
    "templates/mail/public/logo.svg",
    "packages/made-up-package/assets/icon.png",
    "packages/docs/app/store.tsx",
    "packages/mods/desktop/store/listings.ts",
    "packages/an-mod/cli.js",
    "templates/mail/README.md",
    "packages/core/docs/content/external-agents-catalog.mdx",
    "packages/core/CHANGELOG.md",
    ".changeset/declare-coding-tool-mcp-annotations.md",
    "docs/guide.md",
    "community-templates/demo/actions/do-thing.ts",
  ]) {
    assert.deepEqual(
      catalogContractPlan([unrelated], root).specs,
      [],
      unrelated,
    );
  }
  assert.deepEqual(
    catalogContractPlan([
      "packages/core/docs/content/external-agents-catalog.mdx",
      "templates/mail/README.md",
      ".changeset/declare-coding-tool-mcp-annotations.md",
    ]).specs,
    [],
    "a docs-only change",
  );
});

test("runs the tool-search benchmark only for template action and shared changes", () => {
  const spec = ["src/agent/tool-search.benchmark.spec.ts"];
  for (const changed of [
    "templates/mail/actions/manage-draft.ts",
    "templates/newapp/actions/nested/create-thing.ts",
    "templates/mail/shared/automation-schema.ts",
  ]) {
    assert.deepEqual(toolSearchBenchmarkCoreSpecs([changed]), spec, changed);
  }
  for (const unrelated of [
    "templates/mail/actions/manage-draft.spec.ts",
    "templates/mail/shared/automation-schema.spec.ts",
    "templates/mail/app/routes/inbox.tsx",
    "templates/mail/server/lib/automations.ts",
    "templates/mail/actions/README.md",
    "packages/core/src/agent/tool-search.ts",
    "packages/creative-context/src/actions/x.ts",
  ]) {
    assert.deepEqual(toolSearchBenchmarkCoreSpecs([unrelated]), [], unrelated);
  }
});

test("refuses lanes that skip or repeat a core shard", () => {
  const lane = (coreShard: string, packages: string[] = []) => ({
    lane: "lane",
    filters: "",
    packages,
    packageShards: [],
    files: 1,
    coreShard,
    coreMode: coreShard ? ("full" as const) : ("" as const),
  });
  assert.throws(
    () => assertFullCoverage([lane("1/2"), lane("1/2")], [], true),
    /missing or duplicated/,
  );
  assert.throws(
    () => assertFullCoverage([lane("1/3"), lane("2/3")], [], true),
    /missing or duplicated/,
  );
});

test("shards a Vitest package heavier than a fair lane share", () => {
  const rest = [
    { name: "design", files: 900, shardable: true },
    { name: "a", files: 300 },
    { name: "b", files: 300 },
  ];
  const lanes = partitionWeighted(rest, 6, 900);
  const designShards = lanes
    .flatMap((lane) => lane.packageShards)
    .filter((shard) => shard.name === "design")
    .map((shard) => shard.shard)
    .sort();
  assert.deepEqual(designShards, ["1/6", "2/6", "3/6", "4/6", "5/6", "6/6"]);
  assert.ok(lanes.every((lane) => !lane.packages.includes("design")));
  assert.ok(Math.max(...lanes.map((lane) => lane.files)) <= 450);
  assertFullCoverage(lanes, rest, true);
});

test("a configured shard minimum splits Toolkit across separate lanes without changing other work", (t) => {
  const root = mkdtempSync(join(tmpdir(), "ci-package-shards-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [dir, name, files, script] of [
    ["toolkit", "@agent-native/toolkit", 2, "vitest --run"],
    ["other", "other", 12, "vitest --run"],
    ["tiny", "tiny", 1, "vitest --run"],
    ["custom", "custom", 1, "node --test"],
  ] as const) {
    const workspace = join(root, "packages", dir);
    mkdirSync(workspace, { recursive: true });
    writeFileSync(
      join(workspace, "package.json"),
      JSON.stringify({ name, scripts: { test: script } }),
    );
    for (let index = 0; index < files; index++) {
      writeFileSync(join(workspace, `fixture-${index}.spec.ts`), "");
    }
  }

  const toolkit = "@agent-native/toolkit";
  const planner = fileURLToPath(new URL("./ci-test-lanes.ts", import.meta.url));
  const env: NodeJS.ProcessEnv = { ...process.env, LANES: "2" };
  delete env.GITHUB_OUTPUT;
  delete env.GITHUB_STEP_SUMMARY;
  delete env.CI_WORKSPACE_FILTERS;
  delete env.CI_MIN_PACKAGE_SHARDS;
  const run = (minimums?: string) =>
    spawnSync(process.execPath, ["--experimental-strip-types", planner], {
      cwd: root,
      encoding: "utf8",
      env:
        minimums === undefined
          ? env
          : { ...env, CI_MIN_PACKAGE_SHARDS: minimums },
    });
  const matrix = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 0, result.stderr);
    const output = result.stdout
      .split("\n")
      .find((line) => line.startsWith("matrix="));
    assert.ok(output);
    return (
      JSON.parse(output.slice("matrix=".length)) as {
        include: ReturnType<typeof partitionWeighted>;
      }
    ).include;
  };
  const baseline = matrix(run());
  // oracle-change: check whole packages and their weights on the emitted lanes.
  assert.deepEqual(baseline.flatMap((lane) => lane.packages).sort(), [
    toolkit,
    "custom",
    "tiny",
  ]);

  const sharded = matrix(run(JSON.stringify({ [toolkit]: 2 })));
  assert.equal(sharded.length, baseline.length);
  assert.ok(sharded.every((lane) => !lane.packages.includes(toolkit)));
  const toolkitShards = sharded.map((lane) =>
    lane.packageShards
      .filter((shard) => shard.name === toolkit)
      .map((shard) => shard.shard),
  );
  assert.deepEqual(toolkitShards.sort(), [["1/2"], ["2/2"]]);
  const otherWork = (lanes: ReturnType<typeof partitionWeighted>) =>
    lanes
      .flatMap((lane) => [
        ...lane.packages.filter((name) => name !== toolkit),
        ...lane.packageShards
          .filter(({ name }) => name !== toolkit)
          .map(({ name, shard }) => `${name}:${shard}`),
      ])
      .sort();
  assert.deepEqual(otherWork(sharded), otherWork(baseline));
  assert.deepEqual(matrix(run("{}")), baseline);

  // A non-Vitest package can take minutes even when it has just one file.
  const summary = {
    executionStatus: {
      [join(root, "packages/custom")]: { status: "passed", duration: 600_000 },
    },
  };
  writeFileSync(join(root, "pnpm-exec-summary.json"), JSON.stringify(summary));
  env.CI_TEST_TIMINGS = join(root, "timings.json");
  writeFileSync(env.CI_TEST_TIMINGS, JSON.stringify(collectTimings(root)));
  const custom = matrix(run()).find((lane) => lane.packages.includes("custom"));
  assert.equal(custom?.files, 600);
  delete env.CI_TEST_TIMINGS;

  for (const [input, error] of [
    ["{", /CI_MIN_PACKAGE_SHARDS.*JSON/],
    ["[]", /CI_MIN_PACKAGE_SHARDS.*object/],
    [JSON.stringify({ [toolkit]: "2" }), /CI_MIN_PACKAGE_SHARDS.*integer/],
    [JSON.stringify({ [toolkit]: 3 }), /CI_MIN_PACKAGE_SHARDS.*integer/],
    ['{"unknown":2}', /CI_MIN_PACKAGE_SHARDS.*unknown/],
    ['{"custom":2}', /CI_MIN_PACKAGE_SHARDS.*custom.*shardable/],
    ['{"tiny":2}', /CI_MIN_PACKAGE_SHARDS.*tiny.*2/],
  ] as const) {
    const result = run(input);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, error);
    assert.equal(result.stdout, "");
  }
});

void test("keeps required Toolkit shards on distinct lanes in each planning mode", () => {
  const toolkit = {
    name: "@agent-native/toolkit",
    files: 200,
    shardable: true,
  };
  const minimums = new Map([[toolkit.name, 2]]);
  const weighted = [...pkgs(["big-a", 1000]), toolkit];
  const solo = [...weighted, ...pkgs(["big-b", 1000])];
  for (const { label, lanes, work, coreFiles } of [
    {
      label: "no Core",
      lanes: partitionWeighted(weighted, 2, null, minimums),
      work: weighted,
      coreFiles: 0,
    },
    {
      label: "solo search",
      lanes: partitionWeighted(solo, 3, 10, minimums),
      work: solo,
      coreFiles: 10,
    },
    {
      label: "targeted Core",
      lanes: partitionTargetedWeighted(
        weighted,
        2,
        1,
        "changed",
        ["a.spec.ts"],
        minimums,
      ),
      work: weighted,
      coreFiles: 1,
    },
  ]) {
    assertFullCoverage(lanes, work, coreFiles, minimums);
    const toolkitShards = lanes
      .map((lane) =>
        lane.packageShards
          .filter(({ name }) => name === toolkit.name)
          .map(({ shard }) => shard),
      )
      .filter((shards) => shards.length > 0);
    assert.deepEqual(toolkitShards.sort(), [["1/2"], ["2/2"]], label);
    assert.equal(
      lanes.reduce((count, lane) => count + lane.files, 0),
      work.reduce((count, pkg) => count + pkg.files, coreFiles),
      label,
    );
  }
});

test("shards a Vitest script behind a pnpm prefix such as Design's bridge codegen", () => {
  assert.equal(isShardableTestScript("vitest --run"), true);
  assert.equal(
    isShardableTestScript("pnpm codegen:bridge && vitest --run"),
    true,
  );
  assert.equal(isShardableTestScript("tsx scripts/run.ts"), false);
  assert.equal(isShardableTestScript("pnpm build && tsx run-tests.ts"), false);
  assert.equal(isShardableTestScript("vitestx --run"), false);
  assert.equal(isShardableTestScript("vitest --run && tsc"), false);
  assert.equal(isShardableTestScript("vitest --run; echo done"), false);
  assert.equal(isShardableTestScript("vitest --run | tee out.log"), false);
  assert.equal(isShardableTestScript("vitest --run\necho done"), false);
  assert.equal(isShardableTestScript("vitest --run # note"), false);
  assert.equal(isShardableTestScript("vitest\t--run"), true);
});

// oracle-change: remove tests for the deleted Slides 2 template
test("shards a targeted package alongside changed core tests", () => {
  const rest = [{ name: "design", files: 800, shardable: true }];
  const lanes = partitionTargetedWeighted(rest, 4, 4, "changed", [
    "src/a.test.ts",
    "src/b.test.ts",
    "src/c.test.ts",
    "src/d.test.ts",
  ]);
  assert.equal(lanes.flatMap((lane) => lane.packageShards).length, 4);
  assertFullCoverage(lanes, rest, true);
});

test("refuses lanes that skip, repeat, or also run a sharded package whole", () => {
  const lane = (
    packageShards: Array<{ name: string; shard: string }>,
    packages: string[] = [],
  ) => ({
    lane: "lane",
    filters: "",
    packages,
    packageShards,
    files: 1,
    coreShard: "",
    coreMode: "" as const,
  });
  const expected = [{ name: "design" }];
  assert.throws(
    () =>
      assertFullCoverage([lane([{ name: "design", shard: "1/2" }])], expected),
    /design test shards are missing or duplicated/,
  );
  assert.throws(
    () =>
      assertFullCoverage(
        [
          lane([{ name: "design", shard: "1/2" }], ["design"]),
          lane([{ name: "design", shard: "2/2" }]),
        ],
        expected,
      ),
    /design test shards are missing or duplicated/,
  );
  assert.throws(
    () =>
      assertFullCoverage(
        [
          lane([
            { name: "design", shard: "1/2" },
            { name: "design", shard: "2/2" },
          ]),
        ],
        expected,
        undefined,
        new Map([["design", 2]]),
      ),
    /design must run on at least 2 distinct lanes/,
  );
  assertFullCoverage(
    [
      lane([{ name: "design", shard: "1/2" }]),
      lane([{ name: "design", shard: "2/2" }]),
    ],
    expected,
  );
});

test("reads changed paths in a blobless clone without fetching blobs", () => {
  const root = mkdtempSync(join(tmpdir(), "ci-test-lanes-blobless-"));
  const sourcePath = join(root, "source");
  const clonePath = join(root, "clone");
  const git = (cwd: string, ...args: string[]) => {
    const result = spawnSync("git", ["-C", cwd, ...args], {
      encoding: "utf8",
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    assert.equal(
      result.status,
      0,
      `git ${args.join(" ")} failed: ${result.stderr}`,
    );
    return result.stdout.trim();
  };

  try {
    mkdirSync(sourcePath);
    git(sourcePath, "init", "--quiet");
    git(sourcePath, "config", "user.name", "CI Test Lanes Test");
    git(sourcePath, "config", "user.email", "ci-test-lanes@example.invalid");
    const body = Array.from({ length: 40 }, (_, line) => `line ${line}\n`);
    writeFileSync(join(sourcePath, "old.ts"), body.join(""));
    git(sourcePath, "add", "--all");
    git(sourcePath, "commit", "--quiet", "-m", "base");
    const baseSha = git(sourcePath, "rev-parse", "HEAD");
    rmSync(join(sourcePath, "old.ts"));
    writeFileSync(join(sourcePath, "new.ts"), [...body, "edited\n"].join(""));
    git(sourcePath, "add", "--all");
    git(sourcePath, "commit", "--quiet", "-m", "head");

    git(
      root,
      "clone",
      "--quiet",
      "--filter=blob:none",
      "--no-checkout",
      "--upload-pack",
      "git -c uploadpack.allowFilter=true upload-pack",
      `file://${sourcePath}`,
      clonePath,
    );
    git(
      clonePath,
      "remote",
      "set-url",
      "origin",
      "https://invalid.example/none.git",
    );

    assert.deepEqual(readChangedPaths(baseSha, clonePath).sort(), [
      "new.ts",
      "old.ts",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("packs core by measured seconds so heavy files land on different lanes", () => {
  const heavy = (file: string) => ({ file, weight: 100 });
  const light = (file: string) => ({ file, weight: 1 });
  const tests = [heavy("a"), heavy("b"), ...["c", "d", "e", "f"].map(light)];
  const files = tests.map((test) => test.file);
  for (const lanes of [
    partitionWeighted([], 2, files.length, undefined, tests),
    partitionTargetedWeighted(
      [],
      48,
      files.length,
      "changed",
      files,
      undefined,
      tests,
    ),
  ]) {
    assert.deepEqual(
      lanes.map((lane) => lane.files),
      [102, 102],
    );
    assert.deepEqual(lanes.flatMap((lane) => lane.coreFiles).sort(), files);
  }
});

test("falls back to file count, and to the median for untimed files", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  assert.equal(loadTimings(join(tmpdir(), "no-such-timings.json")), null);
  assert.equal(warn.mock.callCount(), 1);

  assert.deepEqual(
    weighTests("pkg", ["a.test.ts", "b.test.ts"], null).map((x) => x.weight),
    [1, 1],
  );
  const timings = new Map([
    ["pkg/a.test.ts", 30],
    ["pkg/b.test.ts", 10],
    ["pkg/c.test.ts", 20],
  ]);
  assert.deepEqual(
    weighTests("pkg", ["a.test.ts", "new.test.ts"], timings).map(
      (x) => x.weight,
    ),
    [30, 20],
  );
});

test("a file named inside another's name rides with it, and zero-second files keep a weight", () => {
  const timings = new Map([
    ["packages/core/x.spec.ts", 5],
    ["packages/core/x.spec.tsx", 3],
    ["packages/core/zero.spec.ts", 0],
  ]);
  const tests = weighTests(
    "packages/core",
    ["x.spec.ts", "x.spec.tsx", "zero.spec.ts"],
    timings,
  );
  assert.deepEqual(tests.map((x) => x.file).sort(), [
    "x.spec.ts",
    "zero.spec.ts",
  ]);
  assert.equal(tests.find((x) => x.file === "x.spec.ts")?.weight, 8);
  assert.ok(tests.every((x) => x.weight > 0));
});

test("a src-level file also claims same-named files in subfolders", () => {
  const tests = weighTests(
    "packages/core",
    ["src/index.spec.ts", "src/a/index.spec.ts", "src/other.spec.ts"],
    new Map([
      ["packages/core/src/index.spec.ts", 2],
      ["packages/core/src/a/index.spec.ts", 3],
      ["packages/core/src/other.spec.ts", 1],
    ]),
  );
  assert.deepEqual(tests.map((x) => x.file).sort(), [
    "src/index.spec.ts",
    "src/other.spec.ts",
  ]);
  assert.equal(tests.find((x) => x.file === "src/index.spec.ts")?.weight, 5);
});

void test("keeps other packages off a lane occupied by one long test file", () => {
  const files = ["editor", "a", "b", "c", "d"];
  const timings = new Map<string, number>([
    [`${WALL_RATIO_PREFIX}slides`, 0.25],
  ]);
  for (const file of files)
    timings.set(`slides/${file}`, file === "editor" ? 120 : 10);
  const tests = weighTests("slides", files, timings);
  const work = [
    {
      name: "slides",
      dir: "slides",
      files: 40,
      startup: 10,
      shardable: true,
      tests,
    },
    ...pkgs(["design", 60], ["plan", 20]),
  ];
  const lanes = partitionWeighted(work, 2, null);
  assertFullCoverage(lanes, work);
  const editor = lanes.find((lane) =>
    lane.packageShards.some((shard) => shard.tests?.includes("slides/editor")),
  );
  assert.ok(editor);
  assert.equal(editor.files, 130);
  assert.deepEqual(editor.packages, []);
  assert.deepEqual(
    lanes
      .flatMap((lane) =>
        lane.packageShards.flatMap((shard) => shard.tests ?? []),
      )
      .sort(),
    files.map((file) => `slides/${file}`).sort(),
  );
});

test("packs short timed tests without paying for a runner per file", () => {
  const tests = Array.from({ length: 48 }, (_, index) => ({
    file: `file-${index}.spec.ts`,
    weight: index % 2 ? 1 : 3,
  }));
  const pkg = {
    name: "docs",
    dir: "packages/docs",
    files: 96,
    startup: 10,
    shardable: true,
    tests,
  };
  const lanes = partitionTargetedWeighted([pkg], 48, 1, "changed", [
    "core.spec.ts",
  ]);
  assertFullCoverage(lanes, [pkg], true);
  assert.deepEqual(
    lanes
      .flatMap((lane) =>
        lane.packageShards.flatMap((shard) => shard.tests ?? []),
      )
      .sort(),
    tests.map(({ file }) => `packages/docs/${file}`).sort(),
  );
  const shards = lanes.flatMap((lane) => lane.packageShards);
  assert.equal(
    lanes.reduce((sum, lane) => sum + lane.files, 0),
    1 + pkg.files + pkg.startup * shards.length,
  );
  assert.ok(lanes.length < 10);
  assert.equal(lanes.find((lane) => lane.coreShard)?.packageShards.length, 0);
});

test("records each package's wall/sum ratio next to its file timings", () => {
  const root = mkdtempSync(join(tmpdir(), "timings-"));
  try {
    const reports = join(root, ".tmp/vitest-timings");
    mkdirSync(reports, { recursive: true });
    const first = join(root, "lane-1.json");
    const second = join(root, "lane-2.json");
    writeFileSync(
      join(reports, "1.json"),
      JSON.stringify({
        "pkg/a.test.ts": 10,
        "pkg/b.test.ts": 10,
        "wall:pkg": 10,
        "sum:pkg": 20,
      }),
    );
    const collected = collectTimings(root);
    assert.equal(collected["pkg/a.test.ts"], 10);
    writeFileSync(first, JSON.stringify(collected));
    writeFileSync(second, JSON.stringify({ "wall:pkg": 30, "sum:pkg": 20 }));
    assert.equal(
      mergeTimingFiles([first, second]).get(`${WALL_RATIO_PREFIX}pkg`),
      1,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a zero or missing wall ratio falls back to the median of the others", () => {
  const timings = new Map([
    ["pkg/a.test.ts", 10],
    [`${WALL_RATIO_PREFIX}pkg`, 0],
    [`${WALL_RATIO_PREFIX}one`, 0.4],
    [`${WALL_RATIO_PREFIX}two`, 0.6],
    [`${WALL_RATIO_PREFIX}three`, 0.8],
  ]);
  assert.equal(weighTests("pkg", ["a.test.ts"], timings)[0]?.weight, 6);
});

test("browser flag follows real browser launches, not type-only imports", () => {
  const dirs = new Map([["@agent-native/core", "packages/core"]]);
  const lane = (coreFiles: string[]) => ({
    lane: "lane-x",
    packages: [],
    packageShards: [],
    coreFiles,
  });
  assert.equal(laneNeedsBrowser(lane(["src/cli/recap.spec.ts"]), dirs), true);
  assert.equal(laneNeedsBrowser(lane(["src/cli/add.spec.ts"]), dirs), false);
});

test("browser flag follows Playwright loaded through createRequire", () => {
  const editor = "templates/design/app/pages/design-editor";
  const lane = (file: string) => ({
    lane: "lane-x",
    packages: [],
    packageShards: [{ name: "design", shard: "1/1", tests: [file] }],
  });
  const needsBrowser = (file: string) =>
    laneNeedsBrowser(lane(file), new Map());
  assert.equal(needsBrowser(`${editor}/portable-style.spec.ts`), true);
  assert.equal(
    needsBrowser(
      "templates/design/app/components/design/bridge/portable-typed-om-capture.spec.ts",
    ),
    true,
  );
  assert.equal(
    needsBrowser("scripts/guard-no-cold-setup-in-tests.test.ts"),
    false,
  );
});
