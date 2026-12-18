import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

const BUILD_COMMAND =
  /^node --experimental-strip-types scripts\/ci-build-workspaces\.ts --full(?: --include-community-templates)?$/;

test("snapshot publish jobs build once through the helper before publishing", () => {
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
    assert.match(String(buildSteps[0].run).trim(), BUILD_COMMAND, jobName);
    const next = steps[steps.indexOf(buildSteps[0]) + 1];
    assert.match(
      String(next?.name),
      /^Publish .* sequentially$/,
      `${jobName} publishes immediately after the build`,
    );
  }
});
