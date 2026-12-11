import { afterEach, describe, expect, it, vi } from "vitest";

import { startRun } from "./run-manager.js";

const mocks = vi.hoisted(() => ({
  claimTurnExecutionLease: vi.fn(
    async (threadId: string, turnId: string, runId: string) => ({
      threadId,
      turnId,
      runId,
      generation: "1",
    }),
  ),
  renewTurnExecutionLease: vi.fn(() => Promise.resolve()),
  releaseTurnExecutionLease: vi.fn(() => Promise.resolve(true)),
}));

vi.mock("./run-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./run-store.js")>();
  return {
    ...actual,
    claimTurnExecutionLease: mocks.claimTurnExecutionLease,
    renewTurnExecutionLease: mocks.renewTurnExecutionLease,
    releaseTurnExecutionLease: mocks.releaseTurnExecutionLease,
    insertRun: vi.fn(() => Promise.resolve()),
    insertRunEvent: vi.fn(() => Promise.resolve()),
    insertRunEvents: vi.fn(() => Promise.resolve()),
    updateRunStatus: vi.fn(() => Promise.resolve()),
    updateRunStatusIfRunning: vi.fn(() => Promise.resolve(true)),
    markRunAborted: vi.fn(() => Promise.resolve(true)),
    getRunAbortState: vi.fn(() =>
      Promise.resolve({ aborted: false, status: "running" }),
    ),
    getRunStatus: vi.fn(() => Promise.resolve("running")),
    bumpRunProgress: vi.fn(() => Promise.resolve(true)),
    setRunInFlightMarker: vi.fn(() => Promise.resolve()),
    ensureTerminalRunEvent: vi.fn(() => Promise.resolve()),
    setRunTerminalReasonIfStatus: vi.fn(() => Promise.resolve(true)),
  };
});

describe("lease heartbeat retries", () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    mocks.renewTurnExecutionLease.mockReset();
    mocks.renewTurnExecutionLease.mockResolvedValue(undefined);
  });

  it("keeps renewing a long tool call after earlier lease renewals hang", async () => {
    vi.useFakeTimers();
    const runId = "run-hung-renewals-long-tool";
    let releaseTool!: () => void;
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const toolGate = new Promise<void>((resolve) => {
      releaseTool = resolve;
    });
    let calls = 0;
    let settledAfterHang = 0;
    mocks.renewTurnExecutionLease.mockImplementation(() => {
      calls += 1;
      if (calls <= 3) return new Promise<void>(() => {});
      settledAfterHang += 1;
      return Promise.resolve();
    });

    const run = startRun(
      runId,
      "thread-hung-renewals-long-tool",
      async () => {
        markStarted();
        await toolGate;
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
        runRowAlreadyInserted: true,
      },
    );

    await started;
    await vi.advanceTimersByTimeAsync(60_000);

    expect(settledAfterHang).toBeGreaterThan(10);
    expect(run.status).toBe("running");

    mocks.renewTurnExecutionLease.mockResolvedValue(undefined);
    releaseTool();
    await run.finalized;
  });

  it("bounds unsettled lease renewals when every attempt hangs", async () => {
    vi.useFakeTimers();
    const runId = "run-all-renewals-hang";
    let releaseTool!: () => void;
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    const toolGate = new Promise<void>((resolve) => {
      releaseTool = resolve;
    });
    mocks.renewTurnExecutionLease.mockImplementation(
      () => new Promise<void>(() => {}),
    );

    const run = startRun(
      runId,
      "thread-all-renewals-hang",
      async () => {
        markStarted();
        await toolGate;
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
        runRowAlreadyInserted: true,
      },
    );

    await started;
    await vi.advanceTimersByTimeAsync(120_000);

    expect(mocks.renewTurnExecutionLease).toHaveBeenCalledTimes(4);

    mocks.renewTurnExecutionLease.mockResolvedValue(undefined);
    releaseTool();
    await run.finalized;
  });
});
