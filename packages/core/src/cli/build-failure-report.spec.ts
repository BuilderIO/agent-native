import { EventEmitter } from "node:events";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  appendOutputTail,
  buildStepFailureReport,
  classifyBuildOutput,
  settleBuildStep,
} from "./build-failure-report.js";
import { errorHint } from "./telemetry-sanitize.js";

describe("buildStepFailureReport", () => {
  it("keeps the template out of the message so one step is one issue", () => {
    const a = buildStepFailureReport({
      label: "react-router-build",
      exitCode: 1,
      signal: null,
    });
    const b = buildStepFailureReport({
      label: "react-router-build",
      exitCode: 2,
      signal: null,
      template: "content",
    });

    expect(a.error.message).toBe('Build step "react-router-build" failed');
    expect(b.error.message).toBe(a.error.message);
    expect(a.tags).toEqual({
      source: "build-step",
      buildStep: "react-router-build",
    });
    expect(b.tags).toMatchObject({ template: "content" });
  });

  it("reports a signal-killed step separately from a failed one", () => {
    const killed = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: "SIGKILL",
    });
    const failed = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
    });

    expect(killed.error.message).toBe(
      'Build step "deploy-build" killed by SIGKILL',
    );
    expect(failed.error.message).toBe('Build step "deploy-build" failed');
    expect(killed.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "signal",
    ]);
    expect(failed.fingerprint).toEqual([
      "build-step",
      "deploy-build",
      "failed",
    ]);
  });

  it("carries the exit code and signal", () => {
    const report = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: "SIGTERM",
    });

    // oracle-change: reports no longer carry stderr, stdout, the working directory or the child command
    expect(report.extra).toEqual({ exitCode: 1, signal: "SIGTERM" });
  });

  describe("output classification", () => {
    const tsOutput =
      "app/routes/secret-acme-project.tsx(12,5): error TS2307: Cannot find module '/home/ada/acme-private/src/db' or its corresponding type declarations.\n";

    it("sends only the class and TypeScript code of a diagnostic", () => {
      const report = buildStepFailureReport({
        label: "react-router-build",
        exitCode: 1,
        signal: null,
        output: { stdout: "", stderr: tsOutput },
      });

      expect(report.extra).toEqual({
        exitCode: 1,
        signal: null,
        outputClass: "typescript-error",
        tsCode: "TS2307",
      });
      const sent = JSON.stringify(report);
      expect(sent).not.toContain("acme");
      expect(sent).not.toContain("/home/ada");
      expect(sent).not.toContain("secret-acme-project");
    });

    it("reads a diagnostic that colours split apart", () => {
      expect(
        classifyBuildOutput({
          stdout: "",
          stderr: "\u001b[91merror\u001b[0m\u001b[90m TS2322: \u001b[0mnope",
        }),
      ).toEqual({ outputClass: "typescript-error", tsCode: "TS2322" });
    });

    it.each([
      ["FATAL ERROR: Reached heap limit Allocation failed", "out-of-memory"],
      ["Error: ENOSPC: no space left on device, write", "disk-full"],
      [
        "Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'x'",
        "module-not-found",
      ],
      ["Error: EACCES: permission denied, open '/x'", "permission-denied"],
    ])("labels %j as %s without a TypeScript code", (text, outputClass) => {
      expect(classifyBuildOutput({ stdout: text, stderr: "" })).toEqual({
        outputClass,
      });
    });

    it("reports nothing for output it does not recognise", () => {
      expect(
        classifyBuildOutput({ stdout: "boom in acme.ts", stderr: "" }),
      ).toEqual({});
    });

    it("keeps only the last 8,192 characters of a stream", () => {
      const tail = appendOutputTail("a".repeat(8000), "b".repeat(1000));

      expect(tail).toHaveLength(8192);
      expect(tail.endsWith("b".repeat(1000))).toBe(true);
    });
  });

  describe("settleBuildStep", () => {
    function setup(drainMs = 1000) {
      const child = new EventEmitter();
      const calls = {
        error: vi.fn(),
        success: vi.fn(),
        failure: vi.fn(),
      };
      settleBuildStep(
        child,
        {
          onError: calls.error,
          onSuccess: calls.success,
          onFailure: calls.failure,
        },
        drainMs,
      );
      return { child, calls };
    }

    afterEach(() => {
      vi.useRealTimers();
    });

    it("waits for close so buffered output is complete", () => {
      const { child, calls } = setup();

      child.emit("exit", 2, null);
      expect(calls.failure).not.toHaveBeenCalled();
      child.emit("close", 2, null);

      expect(calls.failure).toHaveBeenCalledExactlyOnceWith(2, null, false);
    });

    it("does not hang when a descendant keeps the pipes open", () => {
      vi.useFakeTimers();
      const { child, calls } = setup(1000);

      child.emit("exit", null, "SIGKILL");
      vi.advanceTimersByTime(1000);
      child.emit("close", null, "SIGKILL");

      expect(calls.failure).toHaveBeenCalledExactlyOnceWith(1, "SIGKILL", true);
    });

    it("succeeds on exit 0 without waiting for close", () => {
      const { child, calls } = setup();

      child.emit("exit", 0, null);

      expect(calls.success).toHaveBeenCalledTimes(1);
      expect(calls.failure).not.toHaveBeenCalled();
    });

    it("reports a spawn error once and ignores a later exit", () => {
      const { child, calls } = setup();
      const err = new Error("spawn ENOENT");

      child.emit("error", err);
      child.emit("exit", 1, null);
      child.emit("close", 1, null);

      expect(calls.error).toHaveBeenCalledExactlyOnceWith(err);
      expect(calls.failure).not.toHaveBeenCalled();
    });

    it("does not let an error after exit mask the exit code", () => {
      const { child, calls } = setup();

      child.emit("exit", 3, null);
      child.emit("error", new Error("kill failed"));
      child.emit("close", 3, null);

      expect(calls.error).not.toHaveBeenCalled();
      expect(calls.failure).toHaveBeenCalledExactlyOnceWith(3, null, false);
    });
  });

  it("reports the whole message, since we wrote it", () => {
    const report = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
    });

    expect(errorHint(report.error)).toBe('Build step "deploy-build" failed');
  });
});
