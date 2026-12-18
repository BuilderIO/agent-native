import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

import { buildPasses } from "./ci-build-workspaces.ts";

const COMMUNITY_EXCLUSION = "!./community-templates/**";

test("full builds with community templates keep them in both passes", () => {
  const input = {
    full: true,
    filters: [],
    prerenderPackages: ["community-prerender"],
    rootPackage: "agentnative",
  };
  const [defaultFirst] = buildPasses(input);
  assert.ok(defaultFirst.includes(COMMUNITY_EXCLUSION));

  const [first, second] = buildPasses({
    ...input,
    includeCommunityTemplates: true,
  });
  assert.equal(first.includes(COMMUNITY_EXCLUSION), false);
  assert.equal(first.includes("!community-prerender"), true);
  assert.equal(first.includes("!community-app"), false);
  assert.deepEqual(second, [
    "-r",
    "--workspace-concurrency=1",
    "--filter",
    "community-prerender",
    "run",
    "build",
  ]);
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
