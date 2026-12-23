import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { parse } from "yaml";

type Workflow = Record<string, unknown>;

const workflow = parse(
  readFileSync(".github/workflows/auto-publish.yml", "utf8"),
) as Workflow;
const jobs = workflow.jobs as Workflow;

describe("nightly npm publish workflow", () => {
  it("gives nightly publishes a 90-minute npm availability window", () => {
    const nightly = jobs["publish-nightly"] as Workflow;
    const publisher = (nightly.steps as Workflow[]).find(
      (step) => step.name === "Publish nightly packages sequentially",
    );
    assert(publisher);
    assert.equal(
      (publisher.env as Workflow).AGENT_NATIVE_NPM_AVAILABILITY_TIMEOUT_MS,
      "5400000",
    );
  });
});
