import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

test("snapshot publish jobs build with community templates", () => {
  const workflow = parse(
    readFileSync(".github/workflows/auto-publish.yml", "utf8"),
  ) as {
    jobs: Record<string, { steps: { name?: string; run?: string }[] }>;
  };

  for (const jobName of ["publish-nightly", "publish-dev-snapshot"]) {
    const buildSteps = workflow.jobs[jobName].steps.filter(
      (step) => step.name === "Build all packages",
    );
    assert.equal(buildSteps.length, 1, `${jobName} builds exactly once`);
    assert.equal(
      String(buildSteps[0].run).trim(),
      "node --experimental-strip-types scripts/ci-build-workspaces.ts --full --include-community-templates",
      jobName,
    );
  }
});
