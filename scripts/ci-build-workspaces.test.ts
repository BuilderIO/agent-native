import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

import {
  buildPasses,
  isPrerenderConfig,
  parseWorkspaceFilters,
} from "./ci-build-workspaces.ts";

test("routes full snapshot builds through the serialized workspace builder", () => {
  const workflow = parse(
    readFileSync(".github/workflows/auto-publish.yml", "utf8"),
  ) as {
    jobs: Record<string, { steps: Array<Record<string, unknown>> }>;
  };
  const snapshotJobs = [
    ["publish-nightly", "Publish nightly packages sequentially"],
    ["publish-dev-snapshot", "Publish dev snapshot packages sequentially"],
  ];

  for (const [jobName, publishName] of snapshotJobs) {
    const steps = workflow.jobs[jobName]?.steps ?? [];
    const build = steps.find((step) => step.name === "Build all packages");
    const publish = steps.find((step) => step.name === publishName);

    assert(build, `${jobName} build step exists`);
    assert(publish, `${jobName} publish step exists`);
    assert.equal(
      build.run,
      "node --experimental-strip-types scripts/ci-build-workspaces.ts --full",
      `${jobName} uses serialized workspace builds`,
    );
    assert(steps.indexOf(build) < steps.indexOf(publish));
  }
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

test("refuses missing or malformed workspace filters", () => {
  assert.throws(() => parseWorkspaceFilters(undefined), /--full/);
  assert.throws(() => parseWorkspaceFilters('{"a":1}'), /JSON array/);
  assert.deepEqual(parseWorkspaceFilters('["a...", "b"]'), ["a...", "b"]);
});
