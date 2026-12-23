import { spawn } from "node:child_process";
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
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
    });
    const b = buildStepFailureReport({
      label: "react-router-build",
      exitCode: 2,
      signal: null,
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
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
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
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
      "\u001b[1;31merror\u001b[2K TS2307: nope",
      { outputClass: "typescript-error", tsCode: "TS2307" },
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
      outputDrainTimedOut: false,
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
    const leaks = [
      "/home/fx7q-user/fx7q-project/.fx7q-env",
      "https://fx7q-host.invalid/hook?token=fx7q_token_1",
      "fx7q-person@fx7q-mail.invalid",
    ];
    const report = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
      outputDrainTimedOut: false,
      output: {
        stdout: "",
        stderr: [
          `error: failed reading ${leaks[0]}`,
          leaks[1],
          leaks[2],
          "Error: ENOSPC",
        ].join("\n"),
      },
    });

    const sent = JSON.stringify({
      error: {
        name: report.error.name,
        message: report.error.message,
        stack: report.error.stack,
      },
      fingerprint: report.fingerprint,
      tags: report.tags,
      extra: report.extra,
    });
    expect(report.extra).toEqual({
      exitCode: 1,
      signal: null,
      outputClass: "disk-full",
    });
    for (const leaked of [...leaks, "fx7q"]) {
      expect(sent).not.toContain(leaked);
    }
  });

  it("marks a drain timeout only when one happened", () => {
    const normal = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
      output: { stdout: "", stderr: "" },
      outputDrainTimedOut: false,
    });
    const timedOut = buildStepFailureReport({
      label: "deploy-build",
      exitCode: 1,
      signal: null,
      output: { stdout: "", stderr: "" },
      outputDrainTimedOut: true,
    });

    expect(normal.extra).not.toHaveProperty("outputDrainTimedOut");
    expect(timedOut.extra).toEqual({
      exitCode: 1,
      signal: null,
      outputDrainTimedOut: true,
    });
    expect(timedOut.error.message).toBe(normal.error.message);
    expect(timedOut.fingerprint).toEqual(normal.fingerprint);
  });

  it("bounds each stream's tail and classifies across both streams", () => {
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
      outputDrainTimedOut: false,
      output: { stdout: "", stderr: "" },
    });

    expect(errorHint(report.error)).toBe('Build step "deploy-build" failed');
  });
});

describe("settleBuildStep", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function watch(drainMs = 1000, waitForWrites?: (done: () => void) => void) {
    vi.useFakeTimers();
    const child = new EventEmitter();
    const handlers = {
      onError: vi.fn(),
      onSuccess: vi.fn(),
      onFailure: vi.fn(),
    };
    settleBuildStep(
      child,
      { ...handlers, ...(waitForWrites ? { waitForWrites } : {}) },
      drainMs,
    );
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

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(2, null, false);

    vi.advanceTimersByTime(5000);
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });

  it("waits for forwarded output callbacks after the child closes", () => {
    const waitForWrites = vi.fn<(done: () => void) => void>();
    const { child, handlers } = watch(1000, waitForWrites);
    child.emit("exit", 3, null);
    child.emit("close", 3, null);
    vi.advanceTimersByTime(300);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    expect(waitForWrites).toHaveBeenCalledOnce();
    waitForWrites.mock.calls[0]?.[0]();
    expect(handlers.onFailure).toHaveBeenCalledWith(3, null, false);
    vi.advanceTimersByTime(1000);
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });

  it("shares the exit deadline with blocked writes without marking complete child output partial", () => {
    const waitForWrites = vi.fn<(done: () => void) => void>();
    const { child, handlers } = watch(1000, waitForWrites);
    child.emit("exit", 4, null);
    vi.advanceTimersByTime(700);
    child.emit("close", 4, null);
    vi.advanceTimersByTime(299);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(4, null, false);
    expect(waitForWrites).toHaveBeenCalledOnce();
    waitForWrites.mock.calls[0]?.[0]();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
  });

  it("reports a failure at the deadline when close never comes", () => {
    const { child, handlers } = watch(1000);

    child.emit("exit", null, "SIGKILL");
    vi.advanceTimersByTime(999);
    expect(handlers.onFailure).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    child.emit("close", null, "SIGKILL");

    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, "SIGKILL", true);
  });

  it("treats an exit with neither a code nor a signal as a failure", () => {
    const { child, handlers } = watch();

    child.emit("exit", null, null);
    child.emit("close", null, null);

    expect(handlers.onSuccess).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, null, false);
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

  it("keeps the exit code when an error arrives after exit, on close", () => {
    const { child, handlers } = watch();

    child.emit("exit", 1, null);
    child.emit("error", new Error("late"));
    expect(handlers.onFailure).not.toHaveBeenCalled();
    child.emit("close", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(1, null, false);
  });

  it("keeps the exit code when an error arrives after exit, at the deadline", () => {
    const { child, handlers } = watch(1000);

    child.emit("exit", 3, null);
    child.emit("error", new Error("late"));
    vi.advanceTimersByTime(1000);
    child.emit("close", 3, null);

    expect(handlers.onError).not.toHaveBeenCalled();
    expect(handlers.onFailure).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).toHaveBeenCalledWith(3, null, true);
  });

  it("reports an error before exit once, not the failed exit after it", () => {
    const { child, handlers } = watch();

    child.emit("error", new Error("early"));
    child.emit("error", new Error("again"));
    child.emit("exit", 1, null);
    child.emit("close", 1, null);
    vi.advanceTimersByTime(5000);

    expect(handlers.onError).toHaveBeenCalledTimes(1);
    expect(handlers.onFailure).not.toHaveBeenCalled();
  });
});

// oracle-change: new POSIX-only test, because it relies on process groups that Windows lacks
describe.skipIf(process.platform === "win32")(
  "settleBuildStep with a real process tree",
  () => {
    const PARENT_SCRIPT = `
      const { spawn } = require("node:child_process");
      const grandchild = spawn(
        process.execPath,
        ["-e", "setTimeout(() => {}, 60000)"],
        { stdio: ["ignore", "inherit", "inherit"] },
      );
      grandchild.unref();
      process.stdout.write("grandchild-pid:" + grandchild.pid + "\\n");
      process.exitCode = 3;
    `;

    it("stops waiting for close while a grandchild holds the output pipes", async () => {
      const child = spawn(process.execPath, ["-e", PARENT_SCRIPT], {
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
      });
      let grandchildPid: number | undefined;
      let closed = false;
      let noPid: () => void = () => {};
      const pidGone = new Promise<undefined>((resolve) => {
        noPid = () => resolve(undefined);
      });
      child.once("close", () => {
        closed = true;
        noPid();
      });
      child.once("error", noPid);

      try {
        let stdout = "";
        const pidSeen = new Promise<number>((resolve) => {
          child.stdout?.on("data", (chunk: Buffer) => {
            stdout = appendOutputTail(stdout, chunk);
            const match = stdout.match(/grandchild-pid:(\d+)/);
            if (match && grandchildPid === undefined) {
              grandchildPid = Number(match[1]);
              resolve(grandchildPid);
            }
          });
        });
        child.stderr?.resume();

        const failure = new Promise<{
          exitCode: number;
          signal: string | null;
          outputDrainTimedOut: boolean;
        }>((resolve, reject) => {
          settleBuildStep(
            child,
            {
              onError: reject,
              onSuccess: () => reject(new Error("expected a failed exit")),
              onFailure: (exitCode, signal, outputDrainTimedOut) =>
                resolve({ exitCode, signal, outputDrainTimedOut }),
            },
            50,
          );
        });

        expect(await failure).toEqual({
          exitCode: 3,
          signal: null,
          outputDrainTimedOut: true,
        });
        const pid = await Promise.race([pidSeen, pidGone]);
        if (pid === undefined) {
          throw new Error("the parent never reported a grandchild pid");
        }
        expect(pid).toBeGreaterThan(0);
        expect(closed).toBe(false);
      } finally {
        if (
          child.pid !== undefined &&
          child.pid > 1 &&
          child.pid !== process.pid
        ) {
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch (error) {
            if (
              !(
                error instanceof Error &&
                "code" in error &&
                error.code === "ESRCH"
              )
            )
              throw error;
          }
        }
        if (grandchildPid !== undefined) {
          try {
            process.kill(grandchildPid, "SIGKILL");
          } catch (error) {
            if (
              !(
                error instanceof Error &&
                "code" in error &&
                error.code === "ESRCH"
              )
            )
              throw error;
          }
        }
        child.kill("SIGKILL");
        child.stdout?.destroy();
        child.stderr?.destroy();
      }
    }, 30_000);
  },
);
