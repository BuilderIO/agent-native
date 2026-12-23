import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sweep: vi.fn(async () => ({ deleted: 0 })),
  disableInProcess: vi.fn(() => false),
  stopJob: vi.fn(async () => {}),
  startIntervalJob: vi.fn(),
  unregister: vi.fn(),
  register: vi.fn(),
}));

vi.mock("./store.js", () => ({ sweepExpiredStagedUploads: mocks.sweep }));
vi.mock("../server/sweep-runtime.js", () => ({
  shouldDisableInProcessSweeps: mocks.disableInProcess,
}));
vi.mock("../jobs/sweep-hooks.js", () => ({
  registerRecurringSweepHandler: mocks.register,
}));
vi.mock("../server/interval-job.js", () => ({
  startIntervalJob: mocks.startIntervalJob,
}));

import { STAGED_UPLOAD_SWEEP_ID, startStagedUploadSweep } from "./sweep.js";

describe("startStagedUploadSweep", () => {
  let stop: (() => void) | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    mocks.sweep.mockClear();
    mocks.stopJob.mockClear();
    mocks.disableInProcess.mockReturnValue(false);
    mocks.startIntervalJob.mockReset();
    mocks.startIntervalJob.mockReturnValue({ stop: mocks.stopJob });
    mocks.unregister.mockReset();
    mocks.register.mockReset();
    mocks.register.mockReturnValue(mocks.unregister);
  });

  afterEach(() => {
    stop?.();
    stop = undefined;
    vi.useRealTimers();
  });

  it("registers the site sweep handler and removes it on stop", () => {
    stop = startStagedUploadSweep();
    expect(mocks.register).toHaveBeenCalledWith(
      "core-staged-upload-cleanup",
      expect.any(Function),
    );
    expect(STAGED_UPLOAD_SWEEP_ID).toBe("core-staged-upload-cleanup");

    stop();
    stop = undefined;
    expect(mocks.unregister).toHaveBeenCalledTimes(1);
  });

  it("returns the same stop function while running", () => {
    stop = startStagedUploadSweep();
    expect(startStagedUploadSweep()).toBe(stop);
  });

  it("passes the site sweep context through to the store", async () => {
    stop = startStagedUploadSweep();
    const handler = mocks.register.mock.calls[0]?.[1] as (
      context: unknown,
    ) => Promise<void>;
    const context = { deadlineAt: 42, signal: new AbortController().signal };
    await handler(context);
    expect(mocks.sweep).toHaveBeenCalledWith(context);
  });

  it("starts the in-process job after the start delay", async () => {
    stop = startStagedUploadSweep();
    vi.advanceTimersByTime(29_999);
    expect(mocks.startIntervalJob).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(mocks.startIntervalJob).toHaveBeenCalledTimes(1);
    expect(mocks.startIntervalJob.mock.calls[0]?.[1]).toMatchObject({
      intervalMs: 15 * 60 * 1000,
      timeoutMs: 5 * 60 * 1000,
      leading: true,
    });

    const runOnce = mocks.startIntervalJob.mock.calls[0]?.[0] as (
      signal: AbortSignal,
    ) => Promise<void>;
    const signal = new AbortController().signal;
    await runOnce(signal);
    expect(mocks.sweep).toHaveBeenCalledWith({
      deadlineAt: Date.now() + 5 * 60 * 1000,
      signal,
    });

    stop();
    stop = undefined;
    expect(mocks.stopJob).toHaveBeenCalledTimes(1);
  });

  it("logs a failed in-process sweep", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stop = startStagedUploadSweep();
    vi.advanceTimersByTime(30_000);
    const options = mocks.startIntervalJob.mock.calls[0]?.[1] as {
      onError: (error: unknown) => void;
    };
    const error = new Error("boom");
    options.onError(error);
    expect(warn).toHaveBeenCalledWith(
      "[core-staged-upload-cleanup] sweep failed:",
      error,
    );
    warn.mockRestore();
  });

  it("never starts the in-process job before the delay when stopped early", () => {
    stop = startStagedUploadSweep();
    stop();
    stop = undefined;
    vi.advanceTimersByTime(60_000);
    expect(mocks.startIntervalJob).not.toHaveBeenCalled();
  });

  it("skips the in-process job where in-process sweeps are disabled", () => {
    mocks.disableInProcess.mockReturnValue(true);
    stop = startStagedUploadSweep();
    vi.advanceTimersByTime(60_000);
    expect(mocks.startIntervalJob).not.toHaveBeenCalled();
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });
});
