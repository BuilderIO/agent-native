import { describe, expect, it } from "vitest";

import { buildStepFailureReport } from "./build-failure-report.js";
describe("build termination signals", () => {
  it("reports a signal-killed step separately from a failed one", () => {
    const killed = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: "SIGKILL",
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
    });
    const failed = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
    });

    expect(killed.error.message).toBe(
      'Build step "deploy-build" killed by SIGKILL',
    );
    expect(failed.error.message).toBe('Build step "deploy-build" failed');
    expect(killed.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
      "SIGKILL",
    ]);
    expect(failed.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "failed",
    ]);
  });

  it("groups each recognized termination signal separately and stably", () => {
    const report = (signal: string, template?: string) =>
      buildStepFailureReport({
        label: "deploy-build",
        exitCode: 1,
        signal,
        outputDrainTimedOut: false,
        output: { stdout: "", stderr: "" },
        ...(template !== undefined ? { template } : {}),
      });
    const killed = report("SIGKILL");
    const terminated = report("SIGTERM");

    expect(killed.fingerprint).not.toEqual(terminated.fingerprint);
    expect(killed.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
      "SIGKILL",
    ]);
    expect(terminated.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
      "SIGTERM",
    ]);
    expect(report("SIGKILL", "content").fingerprint).toEqual(
      killed.fingerprint,
    );
    expect(report("SIGTERM", "content").fingerprint).toEqual(
      terminated.fingerprint,
    );
    expect(report("toString").fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
    ]);
    expect(report("SIGKILL-private-value").fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
    ]);
  });
});
