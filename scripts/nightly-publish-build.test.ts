import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { parse } from "yaml";

type Step = { name?: string; run?: string };

const workflow = parse(
  readFileSync(
    new URL("../.github/workflows/auto-publish.yml", import.meta.url),
    "utf8",
  ),
) as { jobs: Record<string, { steps: Step[] }> };

describe("publish-nightly build", () => {
  it("builds through the CI workspace helper, not a raw parallel build", () => {
    const steps = workflow.jobs["publish-nightly"].steps.filter(
      (step) => step.name === "Build all packages",
    );
    assert.equal(steps.length, 1);
    assert.equal(
      steps[0].run,
      "node --experimental-strip-types scripts/ci-build-workspaces.ts --full --include-community-templates",
    );
  });
});
