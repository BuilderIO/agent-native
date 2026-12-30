import { expect, it } from "vitest";

import { buildStepFailureReport } from "./build-failure-report.js";
import { CLI_EXCEPTION_EXTRA, pickSafeFields } from "./telemetry-sanitize.js";

it("retains a compiler diagnostic class and code without the source or project name", () => {
  const report = buildStepFailureReport({
    label: "react-router-build",
    exitCode: 1,
    signal: null,
    outputDrainTimedOut: false,
    output: {
      stdout: "",
      stderr:
        "/fixtures/private-project/root.tsx(4,2): error TS2322: Type 'private-value' is not assignable to type 'number'.",
    },
  });
  expect(pickSafeFields(report.extra, CLI_EXCEPTION_EXTRA)).toEqual({
    exitCode: 1,
    outputClass: "typescript-error",
    tsCode: "TS2322",
  });
  expect(JSON.stringify(report)).not.toMatch(
    /private-project|private-value|root\.tsx/,
  );
});
