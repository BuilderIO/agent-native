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

  it.each([
    [
      "src/a.ts(1,1): error TS2307: Cannot find module 'x'",
      { outputClass: "typescript-error", tsCode: "TS2307" },
    ],
    [
      "\u001b[31merror\u001b[0m TS2322: nope",
      { outputClass: "typescript-error", tsCode: "TS2322" },
    ],
    [
      "Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'x'",
      { outputClass: "module-not-found" },
    ],
    [
      "FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory",
      { outputClass: "out-of-memory" },
    ],
    ["Bus error (core dumped)", { outputClass: "native-crash-message" }],
    ["Error: ENOSPC: no space left on device", { outputClass: "disk-full" }],
    ["something unrecognised", {}],
    ["", {}],
  ])("classifies the output %j", (output, expected) => {
    expect(classifyBuildOutput({ stdout: output, stderr: "" })).toEqual(
      expected,
    );
  });

  it("puts a recognised diagnostic in the report", () => {
    const report = buildStepFailureReport({
      label: "react-router-build",
      exitCode: 2,
      signal: null,
      output: {
        stdout: "",
        stderr: "app/routes/a.tsx(3,1): error TS2307: Cannot find module",
      },
    });

    expect(report.extra).toEqual({
      exitCode: 2,
      signal: null,
      outputClass: "typescript-error",
      tsCode: "TS2307",
    });
    expect(report.error.message).toBe('Build step "react-router-build" failed');
    expect(report.fingerprint).toEqual([
      "build-step",
      "react-router-build",
      "failed",
    ]);
  });

  it("never carries the output's paths or secret values", () => {
    const report = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
      output: {
        stdout: "",
        stderr: [
          "error: failed reading /home/ada/acme-secret/.env",
          "https://acme.example.com/hook?token=sk_live_abc123 ada@acme.test",
          "Error: ENOSPC",
        ].join("\n"),
      },
    });

    const sent = JSON.stringify({
      ...report,
      error: {
        name: report.error.name,
        message: report.error.message,
        stack: report.error.stack,
      },
    });
    expect(report.extra).toEqual({
      exitCode: 1,
      signal: null,
      outputClass: "disk-full",
    });
    for (const leaked of ["/home/ada", "acme", "sk_live", "ada@", ".env"]) {
      expect(sent).not.toContain(leaked);
    }
  });

  it("keeps separate bounded output tails and extracts TS codes independently", () => {
    const output = {
      stdout: appendOutputTail("", `${"x".repeat(20000)} Reached heap limit`),
      stderr: appendOutputTail("", Buffer.from("error TS2307")),
    };

    expect(output.stdout.length).toBeLessThanOrEqual(8192);
    expect(output.stderr.length).toBeLessThanOrEqual(8192);
    expect(classifyBuildOutput(output)).toEqual({
      outputClass: "out-of-memory",
      tsCode: "TS2307",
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

describe("settleBuildStep", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function watch(drainMs = 1000) {
    vi.useFakeTimers();
    const child = new EventEmitter();
    const handlers = {
      onError: vi.fn(),
      onSuccess: vi.fn(),
      onFailure: vi.fn(),
    };
    settleBuildStep(child, handlers, drainMs);
    return { child, handlers };
  }

  it("resolves a successful exit without waiting for close", () => {
    const { child, handlers } = watch();

    child.emit("exit", 0, null);

    expect(handlers.onSuccess).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).not.toHaveBeenCalled();
  });

  it("reports a failure on close as soon as the output has drained", () => {
    const { child, handlers } = watch();

    child.emit("exit", 2, null);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    child.emit("close", 2, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(2, null);
  });

  it("reports a failure at the deadline when close never comes", () => {
    const { child, handlers } = watch(1000);

    child.emit("exit", null, "SIGKILL");
    vi.advanceTimersByTime(999);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    child.emit("close", null, "SIGKILL");

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, "SIGKILL");
  });

  it("reports a spawn error once and ignores the close that follows", () => {
    const { child, handlers } = watch();
    const err = Object.assign(new Error("spawn nope ENOENT"), {
      code: "ENOENT",
    });

    child.emit("error", err);
    child.emit("close", -2, null);
    child.emit("exit", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onError).toHaveBeenCalledWith(err);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    expect(handlers.onSuccess).not.toHaveBeenCalled();
  });

  it("does not report twice when an error arrives while draining", () => {
    const { child, handlers } = watch();

    child.emit("exit", 1, null);
    child.emit("error", new Error("late"));
    child.emit("close", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).not.toHaveBeenCalled();
  });
});
